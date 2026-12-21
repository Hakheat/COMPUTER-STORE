import { getDatabase } from '../../database/index.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { existingPosAdapter } from '../../integrations/existing-pos/pos.adapter.js';
import { createOrderTransaction } from '../orders/order.routes.js';

export const posController = {
  async status(_req, res) {
    return sendSuccess(res, { adapter: existingPosAdapter.name, mode: existingPosAdapter.mode });
  },

  async syncSale(req, res) {
    const normalized = existingPosAdapter.normalizePosPayload(req.body);
    const order = await createOrderTransaction({
      payload: { ...normalized, channel: 'pos' },
      userId: req.user.id,
    });
    return sendSuccess(res, order, 'POS sale synchronized', 201);
  },

  async dailyClosing(_req, res) {
    const db = getDatabase();
    const orders = await db.findAll('orders', (o) => o.channel === 'pos');
    const totalSalesUsd = orders.reduce((s, o) => s + o.totalUsd, 0);
    return sendSuccess(res, {
      date: new Date().toISOString().slice(0, 10),
      posTransactions: orders.length,
      totalSalesUsd: Number(totalSalesUsd.toFixed(2)),
    });
  },
};
