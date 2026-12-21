import { getDatabase } from '../../database/index.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { applyStockChange } from './inventory.routes.js';

export const inventoryController = {
  async list(req, res) {
    const db = getDatabase();
    let rows = await db.findAll('inventory');
    const products = await db.findAll('products');
    const warehouses = await db.findAll('warehouses');
    const branches = await db.findAll('branches');
    const pMap = Object.fromEntries(products.map((p) => [p.id, p]));
    const wMap = Object.fromEntries(warehouses.map((w) => [w.id, w]));
    const bMap = Object.fromEntries(branches.map((b) => [b.id, b]));

    if (req.query.warehouseId) rows = rows.filter((r) => r.warehouseId === req.query.warehouseId);
    if (req.query.branchId) rows = rows.filter((r) => r.branchId === req.query.branchId);
    if (req.query.lowStock === 'true') {
      rows = rows.filter((r) => {
        const p = pMap[r.productId];
        return r.quantity <= (p?.lowStockThreshold ?? 5);
      });
    }

    const enriched = rows.map((r) => {
      const p = pMap[r.productId];
      const available = r.quantity - r.reservedQuantity;
      return {
        ...r,
        availableQuantity: available,
        productName: p?.name || '',
        productSku: p?.sku || '',
        costPrice: p?.costPrice || 0,
        valuationUsd: r.quantity * (p?.costPrice || 0),
        lowStockThreshold: p?.lowStockThreshold ?? 5,
        isLowStock: r.quantity <= (p?.lowStockThreshold ?? 5),
        warehouseName: wMap[r.warehouseId]?.name || '',
        branchName: bMap[r.branchId]?.name || '',
      };
    });

    const { items, meta } = paginate(enriched, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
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
    await logAudit({ req, action: `inventory.${req.body.type}`, module: 'inventory', entityId: result.movement.id, metadata: req.body });
    return sendSuccess(res, result, 'Inventory updated', 201);
  },
};
