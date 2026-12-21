import { ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate } from '../../common/helpers/response.helper.js';
import { getDatabase } from '../../database/index.js';
import { formatProduct } from './product.model.js';
import { productRepository } from './product.repository.js';

export const productService = {
  async list(query = {}) {
    const db = getDatabase();
    let products = await productRepository.findAll();
    const inventory = await db.findAll('inventory');
    const categories = await db.findAll('categories');
    const brands = await db.findAll('brands');
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const brandMap = Object.fromEntries(brands.map((b) => [b.id, b]));

    const search = String(query.search || '').trim().toLowerCase();
    if (search) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.nameKm || '').toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search) ||
          (p.barcode || '').toLowerCase().includes(search)
      );
    }
    if (query.categoryId) products = products.filter((p) => p.categoryId === query.categoryId);
    if (query.brandId) products = products.filter((p) => p.brandId === query.brandId);
    if (query.status) products = products.filter((p) => p.status === query.status);
    if (query.featured === 'true') products = products.filter((p) => p.featured);

    const enriched = products.map((p) => {
      const stockRows = inventory.filter((i) => i.productId === p.id);
      const totalStock = stockRows.reduce((sum, row) => sum + (row.quantity - row.reservedQuantity), 0);
      return formatProduct(p, {
        categoryName: catMap[p.categoryId]?.name || '',
        brandName: brandMap[p.brandId]?.name || '',
        availableStock: totalStock,
      });
    });

    return paginate(enriched, query);
  },

  async getById(id) {
    const product = await productRepository.findById(id);
    if (!product) throw new NotFoundError('Product not found');
    const db = getDatabase();
    const inventory = await db.findAll('inventory', (i) => i.productId === id);
    const units = await productRepository.findUnitsByProduct(id);
    return formatProduct(product, { inventory, serializedUnits: units });
  },

  async create(payload) {
    const existing = await productRepository.findBySku(payload.sku);
    if (existing) throw new ConflictError(`SKU "${payload.sku}" already exists`);
    return productRepository.create(payload);
  },

  async update(id, payload) {
    if (payload.sku) {
      const existing = await productRepository.findBySku(payload.sku);
      if (existing && existing.id !== id) {
        throw new ConflictError(`SKU "${payload.sku}" already exists`);
      }
    }
    const updated = await productRepository.update(id, payload);
    if (!updated) throw new NotFoundError('Product not found');
    return updated;
  },

  async remove(id) {
    const ok = await productRepository.remove(id);
    if (!ok) throw new NotFoundError('Product not found');
    return { id };
  },

  async registerSerializedUnit(productId, payload) {
    const product = await productRepository.findById(productId);
    if (!product) throw new NotFoundError('Product not found');
    const duplicate = await productRepository.findUnitByImeiOrSerial(payload.imei, payload.serialNumber);
    if (duplicate) {
      throw new ConflictError('Duplicate IMEI or serial number detected');
    }
    return productRepository.createUnit({
      productId,
      warehouseId: payload.warehouseId,
      imei: payload.imei || null,
      serialNumber: payload.serialNumber || null,
      batchNumber: payload.batchNumber || '',
      status: 'in_stock',
    });
  },
};
