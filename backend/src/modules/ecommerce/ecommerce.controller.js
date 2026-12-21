import { getDatabase } from '../../database/index.js';
import { NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { existingWebsiteAdapter } from '../../integrations/existing-website/website.adapter.js';
import { createOrderTransaction } from '../orders/order.routes.js';

export const ecommerceController = {
  async getCatalog(req, res) {
    const db = getDatabase();
    let products = await db.findAll('products', (p) => p.status === 'active');
    const inventory = await db.findAll('inventory');
    const search = String(req.query.search || '').trim().toLowerCase();
    if (search) {
      products = products.filter(
        (p) => p.name.toLowerCase().includes(search) || (p.nameKm || '').toLowerCase().includes(search) || p.sku.toLowerCase().includes(search)
      );
    }
    if (req.query.categoryId) products = products.filter((p) => p.categoryId === req.query.categoryId);
    if (req.query.brandId) products = products.filter((p) => p.brandId === req.query.brandId);
    if (req.query.featured === 'true') products = products.filter((p) => p.featured);

    const mapped = products.map((p) => {
      const available = inventory
        .filter((i) => i.productId === p.id)
        .reduce((s, row) => s + Math.max(0, row.quantity - row.reservedQuantity), 0);
      return {
        ...existingWebsiteAdapter.mapProductForStorefront(p),
        categoryId: p.categoryId,
        brandId: p.brandId,
        description: p.description,
        availableStock: available,
        inStock: available > 0,
      };
    });

    const { items, meta } = paginate(mapped, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async getProductById(req, res) {
    const db = getDatabase();
    const product = await db.findById('products', req.params.id);
    if (!product || product.status !== 'active') throw new NotFoundError('Product not found');
    const inventory = await db.findAll('inventory', (i) => i.productId === product.id);
    const availableStock = inventory.reduce((s, row) => s + Math.max(0, row.quantity - row.reservedQuantity), 0);
    return sendSuccess(res, { ...product, effectivePrice: product.discountPrice ?? product.sellingPrice, availableStock });
  },

  async getCategories(_req, res) {
    return sendSuccess(res, await getDatabase().findAll('categories'));
  },

  async getBrands(_req, res) {
    return sendSuccess(res, await getDatabase().findAll('brands'));
  },

  async checkout(req, res) {
    const db = getDatabase();
    const customer = await db.insert('customers', {
      code: `WEB-${Date.now().toString().slice(-6)}`,
      name: req.body.customerName,
      phone: req.body.phone,
      email: '',
      address: req.body.shippingAddress,
      type: 'retail',
      group: 'regular',
      loyaltyPoints: 0,
      creditBalance: 0,
    });
    const order = await createOrderTransaction({
      payload: {
        channel: 'ecommerce',
        customerId: customer.id,
        branchId: 'br_pp_hq',
        warehouseId: 'wh_pp_main',
        items: req.body.items,
        paymentMethod: req.body.paymentMethod,
        couponCode: req.body.couponCode,
        shippingAddress: req.body.shippingAddress,
      },
      userId: 'web_guest',
    });
    return sendSuccess(res, order, 'Order placed successfully', 201);
  },
};
