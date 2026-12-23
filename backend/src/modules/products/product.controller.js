import { cacheService } from '../../common/cache/cache.service.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { productService } from './product.service.js';

export const productController = {
  async list(req, res) {
    const branchScope = resolveBranchScope(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const cacheKey = `prod:list:${JSON.stringify({
      page,
      limit,
      search: String(req.query.search || '').trim().toLowerCase(),
      categoryId: req.query.categoryId || '',
      brandId: req.query.brandId || '',
      status: req.query.status || '',
      featured: req.query.featured || '',
      branchScope: branchScope.cacheKey(),
    })}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('X-Cache-Mode', cacheService.mode);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached.items, 'OK', 200, cached.meta);
    }

    const { items, meta } = await productService.list({ ...req.query, page, limit }, branchScope);
    await cacheService.set(cacheKey, { items, meta }, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, items, 'OK', 200, meta);
  },
  async getById(req, res) {
    const item = await productService.getById(req.params.id);
    return sendSuccess(res, item);
  },
  async create(req, res) {
    const branchScope = resolveBranchScope(req);
    const payload = { ...req.body };
    if (payload.branchId === undefined) {
      payload.branchId = branchScope.isSuperAdmin
        ? branchScope.activeBranchId || null
        : branchScope.activeBranchId || branchScope.allowedBranchIds?.[0] || null;
    }
    const created = await productService.create(payload);
    await Promise.all([
      cacheService.invalidatePrefix('web:'),
      cacheService.invalidatePrefix('prod:'),
    ]);
    await logAudit({ req, action: 'products.create', module: 'products', entityId: created.id });
    return sendSuccess(res, created, 'Product created', 201);
  },
  async update(req, res) {
    const updated = await productService.update(req.params.id, req.body);
    await Promise.all([
      cacheService.invalidatePrefix('web:'),
      cacheService.invalidatePrefix('prod:'),
    ]);
    await logAudit({ req, action: 'products.update', module: 'products', entityId: updated.id });
    return sendSuccess(res, updated, 'Product updated');
  },
  async remove(req, res) {
    const result = await productService.remove(req.params.id);
    await Promise.all([
      cacheService.invalidatePrefix('web:'),
      cacheService.invalidatePrefix('prod:'),
    ]);
    await logAudit({ req, action: 'products.delete', module: 'products', entityId: req.params.id });
    return sendSuccess(res, result, 'Product deleted');
  },
  async registerUnit(req, res) {
    const unit = await productService.registerSerializedUnit(req.params.id, req.body);
    await logAudit({ req, action: 'products.unit.register', module: 'products', entityId: unit.id });
    return sendSuccess(res, unit, 'Serialized unit registered', 201);
  },
};
