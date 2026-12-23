import { z } from 'zod';
import { Router } from 'express';
import { getDatabase } from '../../database/index.js';
import { appConfig } from '../../config/app.config.js';
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS, PERMISSIONS } from '../../common/constants/index.js';
import { ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { asyncHandler, convertUsdToKhr, nowIso } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { applyStockChange } from '../inventory/inventory.routes.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';
import { orderController } from './order.controller.js';

const createOrderSchema = z.object({
  channel: z.enum(['ecommerce', 'pos', 'telegram']).optional().default('ecommerce'),
  customerId: z.string().optional().nullable(),
  branchId: z.string().optional().default('br_pp_hq'),
  warehouseId: z.string().optional().default('wh_pp_main'),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
  paymentMethod: z.enum([PAYMENT_METHODS.KHQR, PAYMENT_METHODS.COD, PAYMENT_METHODS.GATEWAY, PAYMENT_METHODS.CASH]).optional().default(PAYMENT_METHODS.KHQR),
  couponCode: z.string().optional().nullable(),
  shippingAddress: z.string().max(500).optional().default(''),
  notes: z.string().max(500).optional().default(''),
  externalTransactionId: z.string().optional().nullable(),
});

const statusSchema = z.object({
  status: z.enum(Object.values(ORDER_STATUS)),
  note: z.string().max(300).optional().default(''),
});

export async function createOrderTransaction({ payload, userId }) {
  const db = getDatabase();
  return db.withTransaction(async (txDb) => {
    if (payload.externalTransactionId) {
      const duplicate = await txDb.findOne('orders', (o) => o.externalTransactionId === payload.externalTransactionId);
      if (duplicate) {
        throw new ConflictError(`Duplicate externalTransactionId "${payload.externalTransactionId}"`);
      }
    }

    const lineItems = [];
    const notifyProducts = [];
    let subtotal = 0;
    for (const reqItem of payload.items) {
      const product = await txDb.findById('products', reqItem.productId);
      if (!product) throw new NotFoundError(`Product ${reqItem.productId} not found`);
      const category = product.categoryId ? await txDb.findById('categories', product.categoryId) : null;
      const unitPrice = Number(product.discountPrice) > 0 ? Number(product.discountPrice) : Number(product.sellingPrice);
      const lineTotal = unitPrice * reqItem.quantity;
      subtotal += lineTotal;
      lineItems.push({ productId: product.id, sku: product.sku, name: product.name, quantity: reqItem.quantity, unitPrice, lineTotal });
      notifyProducts.push({
        name: product.name,
        sku: product.sku,
        category: category ? (category.nameKm ? `${category.name} (${category.nameKm})` : category.name) : '',
        description: String(product.description || '').trim(),
        image: product.images?.[0] || '',
        quantity: reqItem.quantity,
        unitPrice,
        lineTotal,
      });

      await applyStockChange({
        txDb,
        productId: product.id,
        warehouseId: payload.warehouseId,
        branchId: payload.branchId,
        type: 'stock_out',
        quantity: reqItem.quantity,
        reason: `Order reservation (${payload.channel})`,
        userId,
      });
    }

    let discount = 0;
    if (payload.couponCode) {
      const promo = await txDb.findOne(
        'promotions',
        (p) => p.code.toUpperCase() === payload.couponCode.toUpperCase() && p.status === 'active'
      );
      if (promo && subtotal >= (promo.minOrderUsd || 0)) {
        discount = promo.type === 'percentage' ? (subtotal * promo.value) / 100 : promo.value;
        await txDb.update('promotions', promo.id, { usedCount: (promo.usedCount || 0) + 1 });
      }
    }

    const shippingFee = payload.channel === 'ecommerce' && subtotal < 100 ? 5 : 0;
    const totalUsd = Math.max(0, Number((subtotal - discount + shippingFee).toFixed(2)));
    const totalKhr = convertUsdToKhr(totalUsd, appConfig.khrExchangeRate);
    const prefix = payload.channel === 'pos' ? 'POS' : payload.channel === 'telegram' ? 'TG' : 'ORD';
    const orderNumber = `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
    const initialStatus = payload.channel === 'pos' ? ORDER_STATUS.DELIVERED : ORDER_STATUS.PENDING;

    const order = await txDb.insert('orders', {
      orderNumber,
      channel: payload.channel,
      customerId: payload.customerId || null,
      branchId: payload.branchId,
      warehouseId: payload.warehouseId,
      items: lineItems,
      subtotal,
      discount: Number(discount.toFixed(2)),
      shippingFee,
      totalUsd,
      totalKhr,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.channel === 'pos' ? PAYMENT_STATUS.VERIFIED : PAYMENT_STATUS.PENDING,
      status: initialStatus,
      shippingAddress: payload.shippingAddress,
      notes: payload.notes,
      externalTransactionId: payload.externalTransactionId || null,
      timeline: [{ status: initialStatus, note: 'Order created', at: nowIso(), by: userId }],
    });

    const [customer, branch] = await Promise.all([
      payload.customerId ? txDb.findById('customers', payload.customerId) : Promise.resolve(null),
      order.branchId ? txDb.findById('branches', order.branchId) : Promise.resolve(null),
    ]);
    const branchLabel = branch
      ? `${branch.name}${branch.city ? ` (${branch.city})` : ''}`
      : order.branchId || '';
    const channelLabel =
      order.channel === 'pos'
        ? 'POS Terminal'
        : order.channel === 'telegram'
        ? 'Telegram Shop Bot'
        : 'Website Store';
    const paymentLabel =
      order.paymentMethod === 'khqr_bakong'
        ? 'KHQR / Bakong'
        : order.paymentMethod === 'cash_at_store'
        ? 'Cash'
        : order.paymentMethod === 'cod'
        ? 'Cash on Delivery'
        : order.paymentMethod;

    const itemLines = notifyProducts.flatMap((p, idx) => {
      const desc = p.description ? (p.description.length > 140 ? `${p.description.slice(0, 140)}...` : p.description) : '';
      return [
        `${idx + 1}. ${p.name} (${p.sku})`,
        p.category ? `   • ប្រភេទ: ${p.category}` : null,
        desc ? `   • ពណ៌នា: ${desc}` : null,
        `   • ចំនួន: ${p.quantity} × $${p.unitPrice.toFixed(2)} = $${p.lineTotal.toFixed(2)}`,
      ].filter(Boolean);
    });

    const detailMessage = [
      `🛒 New Order: ${order.orderNumber}`,
      `Channel: ${channelLabel}`,
      branchLabel ? `Branch: ${branchLabel}` : null,
      customer ? `Customer: ${customer.name}${customer.phone ? ` (${customer.phone})` : ''}` : null,
      order.shippingAddress ? `Address: ${order.shippingAddress}` : null,
      `Payment: ${paymentLabel} (${order.paymentStatus})`,
      '',
      'Products:',
      ...itemLines,
      '',
      `Total: $${order.totalUsd.toFixed(2)} (~${order.totalKhr.toLocaleString()} ៛)`,
    ]
      .filter((line) => line !== null)
      .join('\n');

    const firstPhoto = notifyProducts.find((p) => p.image && p.image.startsWith('http'))?.image || '';
    const notifyPromise = firstPhoto
      ? telegramAdapter.sendPhoto({
          eventType: 'new_order',
          photoUrl: firstPhoto,
          caption: detailMessage,
        })
      : telegramAdapter.sendMessage({
          eventType: 'new_order',
          text: detailMessage,
        });
    notifyPromise.catch(() => null);

    return order;
  });
}

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.ORDERS_VIEW), asyncHandler(orderController.list));
router.get('/track/:orderNumber', asyncHandler(orderController.track));
router.get('/:id', authenticate, requirePermission(PERMISSIONS.ORDERS_VIEW), asyncHandler(orderController.getById));
router.post('/', authenticate, requirePermission(PERMISSIONS.ORDERS_CREATE), validate(createOrderSchema), asyncHandler(orderController.create));
router.patch('/:id/status', authenticate, requirePermission(PERMISSIONS.ORDERS_UPDATE), validate(statusSchema), asyncHandler(orderController.updateStatus));
router.delete('/:id', authenticate, requirePermission(PERMISSIONS.ORDERS_UPDATE), asyncHandler(orderController.remove));

export default router;
