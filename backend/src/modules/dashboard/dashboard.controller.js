import { getDatabase } from '../../database/index.js';
import { appConfig } from '../../config/app.config.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { convertUsdToKhr, sendSuccess } from '../../common/helpers/response.helper.js';
import { cacheService } from '../../common/cache/cache.service.js';

function buildTimeline(orders, customers, totalUnits, range) {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 30;
  const now = new Date();
  const points = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const dayOrders = orders.filter((o) => (o.createdAt || '').slice(0, 10) === dateStr);
    const dayCustomers = customers.filter((c) => (c.createdAt || '').slice(0, 10) === dateStr);

    points.push({
      date: dateStr,
      revenue: Number(dayOrders.reduce((s, o) => s + Number(o.totalUsd || 0), 0).toFixed(2)),
      orders: dayOrders.length,
      customers: dayCustomers.length,
      inventory: totalUnits,
    });
  }
  return points;
}

export const dashboardController = {
  async getOverview(req, res) {
    const start = Date.now();
    const branchScope = resolveBranchScope(req);
    const range = req.query.range || 'all';
    const cacheKey = `dashboard:${branchScope.cacheKey()}:${range}`;

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.set('X-Cache', 'HIT');
      res.set('X-Response-Time', `${Date.now() - start}ms`);
      return sendSuccess(res, cached);
    }

    const db = getDatabase();

    const [allOrders, products, customers, allInventory, branches, repairs, warranties] = await Promise.all([
      db.findAll('orders'),
      db.findAll('products'),
      db.findAll('customers'),
      db.findAll('inventory'),
      db.findAll('branches'),
      db.findAll('repairs'),
      db.findAll('warranties'),
    ]);

    const orders = allOrders.filter((o) => branchScope.matches(o.branchId));
    const inventory = allInventory.filter((i) => branchScope.matches(i.branchId));
    const pMap = Object.fromEntries(products.map((p) => [p.id, p]));

    const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
    const totalRevenueUsd = validOrders.reduce((sum, o) => sum + Number(o.totalUsd || 0), 0);
    const totalUnits = inventory.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
    const activeDays = range === '7d' ? 7 : range === '30d' ? 30 : 30;

    const lowStockAlerts = inventory
      .filter((row) => row.quantity > 0 && row.quantity <= (pMap[row.productId]?.lowStockThreshold ?? 5))
      .map((row) => ({ ...row, productName: pMap[row.productId]?.name || '', sku: pMap[row.productId]?.sku || '' }));

    const outOfStockAlerts = inventory
      .filter((row) => row.quantity <= 0)
      .map((row) => ({ ...row, productName: pMap[row.productId]?.name || '', sku: pMap[row.productId]?.sku || '' }));

    const visibleBranches = branchScope.isSuperAdmin
      ? branches
      : branches.filter((b) => (branchScope.allowedBranchIds || []).includes(b.id));

    const branchPerformance = visibleBranches.map((b) => {
      const branchOrders = allOrders.filter((o) => o.branchId === b.id);
      return {
        branchId: b.id,
        branchName: b.name,
        orders: branchOrders.length,
        revenueUsd: Number(branchOrders.reduce((s, o) => s + o.totalUsd, 0).toFixed(2)),
      };
    });

    const recentOrders = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
    const timeline = buildTimeline(validOrders, customers, totalUnits, range);

    const responsePayload = {
      dateRange: {
        start: timeline[0]?.date || '',
        end: timeline[timeline.length - 1]?.date || '',
        activeDays,
      },
      branches: visibleBranches.map((b) => ({ id: b.id, name: b.name, code: b.code })),
      kpis: {
        branchCount: branchScope.activeBranchId ? 1 : visibleBranches.length,
        totalRevenueUsd: Number(totalRevenueUsd.toFixed(2)),
        totalRevenueKhr: convertUsdToKhr(totalRevenueUsd, appConfig.khrExchangeRate),
        avgRevenuePerDayUsd: Number((totalRevenueUsd / Math.max(activeDays, 1)).toFixed(2)),
        totalOrders: orders.length,
        deliveredOrders: orders.filter((o) => o.status === 'delivered').length,
        totalCustomers: customers.length,
        totalProducts: products.length,
        totalUnits,
        lowStockCount: lowStockAlerts.length,
        outOfStockCount: outOfStockAlerts.length,
        activeWarranties: warranties.filter((w) => w.status === 'active').length,
        openRepairs: repairs.filter((r) => r.status !== 'completed').length,
      },
      timeline,
      branchPerformance,
      lowStockAlerts,
      outOfStockAlerts,
      recentOrders,
    };

    await cacheService.set(cacheKey, responsePayload, 30);
    res.set('X-Cache', 'MISS');
    res.set('X-Response-Time', `${Date.now() - start}ms`);
    return sendSuccess(res, responsePayload);
  },
};
