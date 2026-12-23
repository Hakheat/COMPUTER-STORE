import { ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate } from '../../common/helpers/response.helper.js';
import { getDatabase } from '../../database/index.js';
import { formatProduct } from './product.model.js';
import { productRepository } from './product.repository.js';

export const productService = {
  async list(query = {}, branchScope = null) {
    const db = getDatabase();
    const [allProducts, inventory, categories, brands, branches] = await Promise.all([
      productRepository.findAll(),
      db.findAll('inventory'),
      db.findAll('categories'),
      db.findAll('brands'),
      db.findAll('branches'),
    ]);
    let products = allProducts;
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const brandMap = new Map(brands.map((b) => [b.id, b]));
    const branchMap = new Map(branches.map((b) => [b.id, b]));

    // Apply branch catalog mode scoping (shared vs separate products per branch)
    if (branchScope) {
      if (branchScope.activeBranchId) {
        const activeBranch = branchMap.get(branchScope.activeBranchId);
        const isSeparate = activeBranch?.catalogMode === 'separate';
        products = products.filter((p) => {
          const pBranchId = p.branchId || null;
          if (isSeparate) return pBranchId === branchScope.activeBranchId;
          return !pBranchId || pBranchId === branchScope.activeBranchId;
        });
      } else if (!branchScope.isSuperAdmin) {
        const allowed = new Set(branchScope.allowedBranchIds || []);
        const hasSharedBranch = branches.some(
          (b) => allowed.has(b.id) && b.catalogMode !== 'separate'
        );
        products = products.filter((p) => {
          const pBranchId = p.branchId || null;
          if (!pBranchId) return hasSharedBranch;
          return allowed.has(pBranchId);
        });
      }
    }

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

    // O(n) stock lookup map scoped to active branch (instead of O(n*m) nested filter)
    const stockByProduct = new Map();
    for (const row of inventory) {
      if (branchScope && !branchScope.matches(row.branchId)) continue;
      const avail = Math.max(0, Number(row.quantity || 0) - Number(row.reservedQuantity || 0));
      stockByProduct.set(row.productId, (stockByProduct.get(row.productId) || 0) + avail);
    }

    const enrichedAll = products.map((p) => {
      const totalStock = stockByProduct.get(p.id) || 0;
      return formatProduct(p, {
        categoryName: catMap.get(p.categoryId)?.name || '',
        brandName: brandMap.get(p.brandId)?.name || '',
        branchName: p.branchId ? branchMap.get(p.branchId)?.name || '' : 'Shared',
        availableStock: totalStock,
      });
    });

    const summary = {
      total: enrichedAll.length,
      active: enrichedAll.filter((p) => p.status === 'active').length,
      lowStock: enrichedAll.filter((p) => p.availableStock > 0 && p.availableStock <= (p.lowStockThreshold ?? 5)).length,
      outOfStock: enrichedAll.filter((p) => p.availableStock <= 0).length,
    };

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const { items, meta } = paginate(enrichedAll, { page, limit });
    return { items, meta: { ...meta, summary } };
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
