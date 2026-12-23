import { getDatabase } from '../../database/index.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { ORDER_TRANSITIONS } from '../../common/constants/index.js';
import { BadRequestError, NotFoundError } from '../../common/exceptions/app.error.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { nowIso, paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { createOrderTransaction } from './order.routes.js';

export const orderController = {
  async list(req, res) {
    const branchScope = resolveBranchScope(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim();
    const channel = String(req.query.channel || '').trim();
    const paymentStatus = String(req.query.paymentStatus || '').trim();

    const cacheKey = `orders:list:${JSON.stringify({
      page,
      limit,
      search,
      status,
      channel,
      paymentStatus,
      branchScope: branchScope.cacheKey(),
    })}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('X-Cache-Mode', cacheService.mode);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached.items, 'OK', 200, cached.meta);
    }

    const db = getDatabase();
    let orders = (await db.findAll('orders')).filter((o) => branchScope.matches(o.branchId));

    // Accurate KPI summary across full branch scope before pagination/filters
    const summary = {
      total: orders.length,
      onlineCount: orders.filter((o) => o.channel === 'ecommerce').length,
      posCount: orders.filter((o) => o.channel === 'pos').length,
      revenue: Number(
        orders
          .filter((o) => !['cancelled', 'refunded'].includes(o.status))
          .reduce((s, o) => s + Number(o.totalUsd || 0), 0)
          .toFixed(2)
      ),
      inProgress: orders.filter((o) =>
        ['pending', 'confirmed', 'processing', 'packed', 'shipped'].includes(o.status)
      ).length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
    };

    if (search) {
      orders = orders.filter((o) => {
        const itemsText = (o.items || []).map((i) => i.name).join(' ');
        return `${o.orderNumber} ${o.channel} ${o.paymentMethod || ''} ${itemsText}`
          .toLowerCase()
          .includes(search);
      });
    }
    if (status) orders = orders.filter((o) => o.status === status);
    if (channel) orders = orders.filter((o) => o.channel === channel);
    if (paymentStatus) orders = orders.filter((o) => o.paymentStatus === paymentStatus);
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const { items, meta } = paginate(orders, { page, limit });
    const enrichedMeta = { ...meta, summary };
    await cacheService.set(cacheKey, { items, meta: enrichedMeta }, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, items, 'OK', 200, enrichedMeta);
  },

  async track(req, res) {
    const db = getDatabase();
    const order = await db.findOne('orders', (o) => o.orderNumber.toLowerCase() === req.params.orderNumber.toLowerCase());
    if (!order) throw new NotFoundError('Order not found');
    return sendSuccess(res, {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      totalUsd: order.totalUsd,
      timeline: order.timeline,
      createdAt: order.createdAt,
    });
  },

  async getById(req, res) {
    const order = await getDatabase().findById('orders', req.params.id);
    if (!order) throw new NotFoundError('Order not found');
    return sendSuccess(res, order);
  },

  async create(req, res) {
    const order = await createOrderTransaction({ payload: req.body, userId: req.user.id });
    await Promise.all([
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
      cacheService.invalidatePrefix('inv:'),
      cacheService.invalidatePrefix('orders:'),
    ]);
    await logAudit({ req, action: 'orders.create', module: 'orders', entityId: order.id });
    return sendSuccess(res, order, 'Order created', 201);
  },

  async updateStatus(req, res) {
    const db = getDatabase();
    const order = await db.findById('orders', req.params.id);
    if (!order) throw new NotFoundError('Order not found');
    const allowed = ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(req.body.status)) {
      throw new BadRequestError(`Invalid order transition from "${order.status}" to "${req.body.status}"`);
    }
    const timeline = [
      ...(order.timeline || []),
      { status: req.body.status, note: req.body.note || `Updated to ${req.body.status}`, at: nowIso(), by: req.user.id },
    ];
    const updated = await db.update('orders', order.id, { status: req.body.status, timeline });
    await Promise.all([
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
      cacheService.invalidatePrefix('orders:'),
    ]);
    await logAudit({ req, action: 'orders.status', module: 'orders', entityId: updated.id, metadata: req.body });
    return sendSuccess(res, updated, 'Order status updated');
  },

  async remove(req, res) {
    const db = getDatabase();
    const deleted = await db.delete('orders', req.params.id);
    if (!deleted) throw new NotFoundError('Order not found');
    await Promise.all([
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
      cacheService.invalidatePrefix('orders:'),
    ]);
    await logAudit({ req, action: 'orders.delete', module: 'orders', entityId: req.params.id });
    return sendSuccess(res, { id: req.params.id }, 'Order deleted');
  },
};
