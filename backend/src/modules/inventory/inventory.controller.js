import { getDatabase } from '../../database/index.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { applyStockChange } from './inventory.routes.js';

export const inventoryController = {
  async list(req, res) {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || '').trim().toLowerCase();
    const branchScope = resolveBranchScope(req);
    const warehouseId = String(req.query.warehouseId || '').trim();
    const stockStatus = String(req.query.stockStatus || '').trim();
    const lowStock = req.query.lowStock === 'true';

    const cacheKey = `inv:list:${JSON.stringify({
      page,
      limit,
      search,
      warehouseId,
      branchScope: branchScope.cacheKey(),
      stockStatus,
      lowStock,
    })}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('X-Cache-Mode', cacheService.mode);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached.items, 'OK', 200, cached.meta);
    }

    const db = getDatabase();
    let [rows, products, warehouses, branches] = await Promise.all([
      db.findAll('inventory'),
      db.findAll('products'),
      db.findAll('warehouses'),
      db.findAll('branches'),
    ]);

    const pMap = new Map(products.map((p) => [p.id, p]));
    const wMap = new Map(warehouses.map((w) => [w.id, w]));
    const bMap = new Map(branches.map((b) => [b.id, b]));

    if (warehouseId) rows = rows.filter((r) => r.warehouseId === warehouseId);
    rows = rows.filter((r) => branchScope.matches(r.branchId));

    let enriched = rows.map((r) => {
      const p = pMap.get(r.productId);
      const w = wMap.get(r.warehouseId);
      const b = bMap.get(r.branchId);
      const threshold = p?.lowStockThreshold ?? 5;
      const available = Math.max(0, Number(r.quantity || 0) - Number(r.reservedQuantity || 0));
      const qty = Number(r.quantity || 0);
      const costPrice = Number(p?.costPrice || 0);
      const firstImage = Array.isArray(p?.images) && p.images[0] ? p.images[0] : '';
      return {
        ...r,
        quantity: qty,
        availableQuantity: available,
        productName: p?.name || '',
        productSku: p?.sku || '',
        productImage: firstImage,
        costPrice,
        valuationUsd: qty * costPrice,
        lowStockThreshold: threshold,
        isLowStock: qty <= threshold,
        warehouseName: w?.name || '',
        branchName: b?.name || '',
      };
    });

    // Compute accurate KPI summary across the warehouse/branch scope before stockStatus/search pagination
    const summary = {
      totalRecords: enriched.length,
      totalUnits: enriched.reduce((s, r) => s + r.quantity, 0),
      totalValuation: enriched.reduce((s, r) => s + r.valuationUsd, 0),
      lowStock: enriched.filter((r) => r.quantity > 0 && r.isLowStock).length,
      outOfStock: enriched.filter((r) => r.quantity <= 0).length,
    };

    if (search) {
      enriched = enriched.filter((r) =>
        `${r.productName} ${r.productSku} ${r.warehouseName} ${r.branchName}`.toLowerCase().includes(search)
      );
    }

    if (lowStock || stockStatus === 'low_stock') {
      enriched = enriched.filter((r) => r.quantity > 0 && r.isLowStock);
    } else if (stockStatus === 'in_stock') {
      enriched = enriched.filter((r) => r.quantity > 0 && !r.isLowStock);
    } else if (stockStatus === 'out_of_stock') {
      enriched = enriched.filter((r) => r.quantity <= 0);
    }

    // Sort newest/most actionable first (stable by productName then warehouseName)
    enriched.sort((a, b) => a.productName.localeCompare(b.productName) || a.warehouseName.localeCompare(b.warehouseName));

    const { items, meta } = paginate(enriched, { page, limit });
    const enrichedMeta = {
      ...meta,
      summary,
      cacheMode: cacheService.mode,
    };

    await cacheService.set(cacheKey, { items, meta: enrichedMeta }, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, items, 'OK', 200, enrichedMeta);
  },

  async movements(req, res) {
    const db = getDatabase();
    let movements = await db.findAll('stockMovements');
    if (req.query.productId) movements = movements.filter((m) => m.productId === req.query.productId);
    movements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const { items, meta } = paginate(movements, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async adjust(req, res) {
    const db = getDatabase();
    const result = await db.withTransaction((txDb) =>
      applyStockChange({
        txDb,
        ...req.body,
        userId: req.user.id,
      })
    );
    await Promise.all([
      cacheService.invalidatePrefix('inv:'),
      cacheService.invalidatePrefix('web:'),
      cacheService.invalidatePrefix('prod:'),
    ]);
    await logAudit({ req, action: `inventory.${req.body.type}`, module: 'inventory', entityId: result.movement.id, metadata: req.body });
    return sendSuccess(res, result, 'Inventory updated', 201);
  },
};
