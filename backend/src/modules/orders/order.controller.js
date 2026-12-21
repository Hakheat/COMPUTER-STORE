import { getDatabase } from '../../database/index.js';
import { ORDER_TRANSITIONS } from '../../common/constants/index.js';
import { BadRequestError, NotFoundError } from '../../common/exceptions/app.error.js';
import { nowIso, paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { createOrderTransaction } from './order.routes.js';

export const orderController = {
  async list(req, res) {
    const db = getDatabase();
    let orders = await db.findAll('orders');
    const search = String(req.query.search || '').trim().toLowerCase();
    if (search) {
      orders = orders.filter((o) => {
        const itemsText = (o.items || []).map((i) => i.name).join(' ');
        return `${o.orderNumber} ${o.channel} ${o.paymentMethod || ''} ${itemsText}`
          .toLowerCase()
          .includes(search);
      });
    }
    if (req.query.status) orders = orders.filter((o) => o.status === req.query.status);
    if (req.query.channel) orders = orders.filter((o) => o.channel === req.query.channel);
    if (req.query.paymentStatus) orders = orders.filter((o) => o.paymentStatus === req.query.paymentStatus);
    if (req.query.branchId) orders = orders.filter((o) => o.branchId === req.query.branchId);
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const { items, meta } = paginate(orders, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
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
    await logAudit({ req, action: 'orders.status', module: 'orders', entityId: updated.id, metadata: req.body });
    return sendSuccess(res, updated, 'Order status updated');
  },

  async remove(req, res) {
    const db = getDatabase();
    const deleted = await db.delete('orders', req.params.id);
    if (!deleted) throw new NotFoundError('Order not found');
    await logAudit({ req, action: 'orders.delete', module: 'orders', entityId: req.params.id });
    return sendSuccess(res, { id: req.params.id }, 'Order deleted');
  },
};
