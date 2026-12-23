import { z } from 'zod';
import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { BadRequestError, NotFoundError } from '../../common/exceptions/app.error.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';
import { inventoryController } from './inventory.controller.js';

const adjustSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  type: z.enum(['stock_in', 'stock_out', 'adjustment']),
  quantity: z.number().int().positive(),
  reason: z.string().min(2).max(300),
});

export async function applyStockChange({ txDb, productId, warehouseId, branchId, type, quantity, reason, userId, referenceId = null }) {
  const product = await txDb.findById('products', productId);
  if (!product) throw new NotFoundError('Product not found');
  const warehouse = await txDb.findById('warehouses', warehouseId);
  if (!warehouse) throw new NotFoundError('Warehouse not found');

  let stock = await txDb.findOne('inventory', (i) => i.productId === productId && i.warehouseId === warehouseId);
  if (!stock) {
    stock = await txDb.insert('inventory', {
      productId,
      warehouseId,
      branchId: branchId || warehouse.branchId,
      quantity: 0,
      reservedQuantity: 0,
    });
  }

  let newQty = stock.quantity;
  if (type === 'stock_in') newQty += quantity;
  else if (type === 'stock_out') {
    if (stock.quantity - stock.reservedQuantity < quantity) {
      throw new BadRequestError(`Insufficient available stock for ${product.name}`);
    }
    newQty -= quantity;
  } else if (type === 'adjustment') {
    newQty = quantity;
  }

  const updated = await txDb.update('inventory', stock.id, { quantity: newQty });
  const movement = await txDb.insert('stockMovements', {
    productId,
    warehouseId,
    type,
    quantity,
    previousQuantity: stock.quantity,
    newQuantity: newQty,
    reason,
    referenceId,
    userId: userId || 'system',
  });

  if (newQty <= (product.lowStockThreshold ?? 5)) {
    telegramAdapter
      .sendMessage({
        eventType: newQty === 0 ? 'out_of_stock' : 'low_stock',
        text: `[Inventory Alert] ${product.name} (${product.sku}) at ${warehouse.name}: ${newQty} remaining.`,
      })
      .catch(() => null);
  }

  return { stock: updated, movement };
}

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.INVENTORY_VIEW), asyncHandler(inventoryController.list));
router.get('/movements', authenticate, requirePermission(PERMISSIONS.INVENTORY_VIEW), asyncHandler(inventoryController.movements));
router.post('/adjust', authenticate, requirePermission(PERMISSIONS.INVENTORY_ADJUST), validate(adjustSchema), asyncHandler(inventoryController.adjust));

export default router;
