import { getDatabase } from '../../database/index.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { cacheService } from '../../common/cache/cache.service.js';

export const reportController = {
  async getSummary(req, res) {
    const start = Date.now();
    const branchScope = resolveBranchScope(req);
    const cacheKey = `reports:summary:${branchScope.cacheKey()}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.set('X-Cache', 'HIT');
      res.set('X-Response-Time', `${Date.now() - start}ms`);
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const [allOrders, allPayments, allInventory, products, allBranches, repairs, warranties] = await Promise.all([
      db.findAll('orders'),
      db.findAll('payments'),
      db.findAll('inventory'),
      db.findAll('products'),
      db.findAll('branches'),
      db.findAll('repairs'),
      db.findAll('warranties'),
    ]);

    const activeBranchObj = branchScope.activeBranchId
      ? allBranches.find((b) => b.id === branchScope.activeBranchId)
      : null;
    const isSharedRevenue =
      !branchScope.isSuperAdmin &&
      activeBranchObj?.revenueMode === 'shared';

    const matchBranch = (branchId) => (isSharedRevenue ? true : branchScope.matches(branchId));
    const orderBranchMap = new Map(allOrders.map((o) => [o.id, o.branchId]));

    const orders = allOrders.filter((o) => matchBranch(o.branchId));
    const payments = allPayments.filter((p) => {
      const bId = orderBranchMap.get(p.orderId);
      if (!bId) return branchScope.isSuperAdmin || isSharedRevenue;
      return matchBranch(bId);
    });
    const inventory = allInventory.filter((i) => matchBranch(i.branchId));
    const branches = branchScope.isSuperAdmin || isSharedRevenue
      ? allBranches
      : allBranches.filter((b) => branchScope.matches(b.id));
    const pMap = Object.fromEntries(products.map((p) => [p.id, p]));
    const activeOrders = orders.filter((o) => !['cancelled', 'refunded'].includes(o.status));
    const revenueUsd = activeOrders.reduce((s, o) => s + Number(o.totalUsd || 0), 0);
    const inventoryValuationUsd = inventory.reduce((s, row) => s + row.quantity * (pMap[row.productId]?.costPrice || 0), 0);
    const estimatedCogsUsd = activeOrders.reduce(
      (s, o) => s + (o.items || []).reduce((itemSum, item) => itemSum + item.quantity * (pMap[item.productId]?.costPrice || 0), 0),
      0
    );

    const paymentMethods = ['khqr_bakong', 'cash_at_store', 'cod', 'payment_gateway'];
    const paymentBreakdown = paymentMethods.map((method) => {
      const rows = payments.filter((p) => p.method === method);
      return {
        method,
        count: rows.length,
        verifiedUsd: Number(rows.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amountUsd || 0), 0).toFixed(2)),
        pendingCount: rows.filter((p) => p.status === 'pending').length,
      };
    });

    const branchBreakdown = branches.map((b) => {
      const bOrders = activeOrders.filter((o) => o.branchId === b.id);
      const bInv = inventory.filter((i) => i.branchId === b.id);
      return {
        id: b.id,
        name: b.name,
        code: b.code,
        orders: bOrders.length,
        revenueUsd: Number(bOrders.reduce((s, o) => s + Number(o.totalUsd || 0), 0).toFixed(2)),
        stockUnits: bInv.reduce((s, i) => s + Number(i.quantity || 0), 0),
        stockValueUsd: Number(bInv.reduce((s, i) => s + i.quantity * (pMap[i.productId]?.costPrice || 0), 0).toFixed(2)),
      };
    });

    const inventoryDetails = products.map((p) => {
      const qty = inventory.filter((i) => i.productId === p.id).reduce((s, r) => s + Number(r.quantity || 0), 0);
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        qty,
        costPrice: Number(p.costPrice || 0),
        sellingPrice: Number(p.discountPrice ?? p.sellingPrice ?? 0),
        valuationUsd: Number((qty * Number(p.costPrice || 0)).toFixed(2)),
      };
    });

    const recentOrders = [...orders]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 20)
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        channel: o.channel,
        totalUsd: Number(o.totalUsd || 0),
        status: o.status,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt,
      }));

    const summaryPayload = {
      generatedAt: new Date().toISOString(),
      sales: {
        orderCount: activeOrders.length,
        ecommerceOrders: activeOrders.filter((o) => o.channel === 'ecommerce').length,
        posOrders: activeOrders.filter((o) => o.channel === 'pos').length,
        telegramOrders: activeOrders.filter((o) => o.channel === 'telegram').length,
        revenueUsd: Number(revenueUsd.toFixed(2)),
        estimatedCogsUsd: Number(estimatedCogsUsd.toFixed(2)),
        estimatedProfitUsd: Number((revenueUsd - estimatedCogsUsd).toFixed(2)),
        profitMarginPct: revenueUsd > 0 ? Number((((revenueUsd - estimatedCogsUsd) / revenueUsd) * 100).toFixed(1)) : 0,
      },
      payments: {
        totalCount: payments.length,
        totalVerifiedUsd: Number(payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amountUsd || 0), 0).toFixed(2)),
        pendingCount: payments.filter((p) => p.status === 'pending').length,
        refundedCount: payments.filter((p) => p.status === 'refunded').length,
      },
      inventory: {
        skuCount: products.length,
        totalUnits: inventory.reduce((s, r) => s + Number(r.quantity || 0), 0),
        lowStockCount: inventory.filter((r) => r.quantity > 0 && r.quantity <= (pMap[r.productId]?.lowStockThreshold ?? 5)).length,
        outOfStockCount: inventory.filter((r) => r.quantity <= 0).length,
        valuationUsd: Number(inventoryValuationUsd.toFixed(2)),
      },
      afterSales: {
        warrantiesCount: warranties.length,
        activeWarranties: warranties.filter((w) => w.status === 'active').length,
        repairsCount: repairs.length,
        openRepairs: repairs.filter((r) => r.status !== 'completed').length,
      },
      paymentBreakdown,
      branchBreakdown,
      inventoryDetails,
      recentOrders,
    };

    await cacheService.set(cacheKey, summaryPayload, 30);
    res.set('X-Cache', 'MISS');
    res.set('X-Response-Time', `${Date.now() - start}ms`);
    return sendSuccess(res, summaryPayload);
  },

  async getAnalytics(req, res) {
    const start = Date.now();
    const branchScope = resolveBranchScope(req);
    const days = Math.min(365, Math.max(7, Number(req.query.days) || 30));
    const cacheKey = `reports:analytics:${branchScope.cacheKey()}:${days}`;
    const db = getDatabase();
    const todayDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Phnom_Penh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const todayVisitDoc = await db.findById('siteVisits', todayDate);
    const websiteViewsToday = Number(todayVisitDoc?.views || 0);
    const uniqueVisitorsToday = Number(
      todayVisitDoc?.uniqueCount ?? (Array.isArray(todayVisitDoc?.uniqueVisitors) ? todayVisitDoc.uniqueVisitors.length : 0)
    );

    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.set('X-Cache', 'HIT');
      res.set('X-Response-Time', `${Date.now() - start}ms`);
      return sendSuccess(res, {
        ...cached,
        kpis: {
          ...cached.kpis,
          websiteViewsToday,
          uniqueVisitorsToday,
        },
        trend: (cached.trend || []).map((pt) =>
          pt.date === todayDate ? { ...pt, viewers: websiteViewsToday } : pt
        ),
      });
    }

    const [allOrders, allPayments, products, categories, customers, allInventory, branches, repairs, siteVisits] = await Promise.all([
      db.findAll('orders'),
      db.findAll('payments'),
      db.findAll('products'),
      db.findAll('categories'),
      db.findAll('customers'),
      db.findAll('inventory'),
      db.findAll('branches'),
      db.findAll('repairs'),
      db.findAll('siteVisits'),
    ]);
    const visitMap = new Map(siteVisits.map((v) => [v.date || v.id, Number(v.views || 0)]));

    const activeBranchObj = branchScope.activeBranchId
      ? branches.find((b) => b.id === branchScope.activeBranchId)
      : null;
    const isSharedRevenue =
      !branchScope.isSuperAdmin &&
      activeBranchObj?.revenueMode === 'shared';

    const matchBranch = (branchId) => (isSharedRevenue ? true : branchScope.matches(branchId));
    const orderBranchMap = new Map(allOrders.map((o) => [o.id, o.branchId]));

    const orders = allOrders
      .filter((o) => matchBranch(o.branchId))
      .filter((o) => !['cancelled', 'refunded'].includes(o.status));
    const payments = allPayments.filter((p) => {
      const bId = orderBranchMap.get(p.orderId);
      if (!bId) return branchScope.isSuperAdmin || isSharedRevenue;
      return matchBranch(bId);
    });
    const inventory = allInventory.filter((i) => matchBranch(i.branchId));
    const pMap = Object.fromEntries(products.map((p) => [p.id, p]));
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

    const revenueUsd = orders.reduce((s, o) => s + Number(o.totalUsd || 0), 0);
    const cogsUsd = orders.reduce(
      (s, o) => s + (o.items || []).reduce((sum, item) => sum + item.quantity * (pMap[item.productId]?.costPrice || 0), 0),
      0
    );
    const avgOrderValueUsd = orders.length ? revenueUsd / orders.length : 0;
    const profitMarginPct = revenueUsd > 0 ? ((revenueUsd - cogsUsd) / revenueUsd) * 100 : 0;
    const totalUnits = inventory.reduce((s, r) => s + Number(r.quantity || 0), 0);
    const inStockSkus = inventory.filter((r) => r.quantity > 0).length;
    const stockHealthPct = inventory.length ? (inStockSkus / inventory.length) * 100 : 100;

    // 100% real database timeline (no synthetic noise)
    const bucketCount = Math.min(30, days);
    const now = new Date();
    const trend = [];
    const breakdown = [];
    for (let i = bucketCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const date = d.toISOString().slice(0, 10);
      const dayOrders = orders.filter((o) => (o.createdAt || '').slice(0, 10) === date);
      const dayPayments = payments.filter((p) => (p.createdAt || '').slice(0, 10) === date);
      const dayRepairs = repairs.filter((r) => (r.createdAt || '').slice(0, 10) === date);
      trend.push({
        date,
        revenue: Number(dayOrders.reduce((s, o) => s + Number(o.totalUsd || 0), 0).toFixed(2)),
        orders: dayOrders.length,
        viewers: date === todayDate ? websiteViewsToday : Number(visitMap.get(date) || 0),
      });
      breakdown.push({
        date,
        orders: dayOrders.length,
        payments: dayPayments.length,
        repairs: dayRepairs.length,
      });
    }

    const sourceCounts = [
      { label: 'Website', value: orders.filter((o) => o.channel === 'ecommerce').reduce((s, o) => s + Number(o.totalUsd || 0), 0), color: '#ef4444' },
      { label: 'POS Store', value: orders.filter((o) => o.channel === 'pos').reduce((s, o) => s + Number(o.totalUsd || 0), 0), color: '#3b82f6' },
      { label: 'Telegram Bot', value: orders.filter((o) => o.channel === 'telegram').reduce((s, o) => s + Number(o.totalUsd || 0), 0), color: '#0ea5e9' },
      { label: 'KHQR / Bakong', value: payments.filter((p) => p.method === 'khqr_bakong').reduce((s, p) => s + Number(p.amountUsd || 0), 0), color: '#10b981' },
      { label: 'Cash at Store', value: payments.filter((p) => p.method === 'cash_at_store').reduce((s, p) => s + Number(p.amountUsd || 0), 0), color: '#f59e0b' },
    ];
    const sourceTotal = sourceCounts.reduce((s, x) => s + x.value, 0);
    const sources = sourceCounts.map((s) => ({
      ...s,
      percent: sourceTotal > 0 ? Number(((s.value / sourceTotal) * 100).toFixed(1)) : 0,
    }));

    const catTotals = {};
    for (const inv of inventory) {
      const p = pMap[inv.productId];
      if (!p) continue;
      const name = catMap[p.categoryId] || 'Other';
      catTotals[name] = (catTotals[name] || 0) + inv.quantity;
    }
    const catSum = Object.values(catTotals).reduce((a, b) => a + b, 0) || 1;
    const categoryStats = Object.entries(catTotals)
      .map(([name, units]) => ({ name, units, percent: Number(((units / catSum) * 100).toFixed(1)) }))
      .sort((a, b) => b.units - a.units);

    const topProducts = products
      .map((p) => {
        const units = inventory.filter((i) => i.productId === p.id).reduce((s, r) => s + r.quantity, 0);
        return { id: p.id, name: p.name, sku: p.sku, units, valueUsd: Number((units * (p.discountPrice ?? p.sellingPrice)).toFixed(2)) };
      })
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .slice(0, 6);

    const analyticsPayload = {
      branches: branches.map((b) => ({ id: b.id, name: b.name })),
      kpis: {
        revenueUsd: Number(revenueUsd.toFixed(2)),
        avgRevenuePerDayUsd: Number((revenueUsd / days).toFixed(2)),
        orders: orders.length,
        deliveredOrders: orders.filter((o) => o.status === 'delivered').length,
        customers: customers.length,
        avgOrderValueUsd: Number(avgOrderValueUsd.toFixed(2)),
        profitMarginPct: Number(profitMarginPct.toFixed(1)),
        estimatedProfitUsd: Number((revenueUsd - cogsUsd).toFixed(2)),
        stockHealthPct: Number(stockHealthPct.toFixed(1)),
        totalUnits,
        websiteViewsToday,
        uniqueVisitorsToday,
      },
      trend,
      breakdown,
      sources,
      categoryStats,
      topProducts,
    };

    await cacheService.set(cacheKey, analyticsPayload, 30);
    res.set('X-Cache', 'MISS');
    res.set('X-Response-Time', `${Date.now() - start}ms`);
    return sendSuccess(res, analyticsPayload);
  },
};
