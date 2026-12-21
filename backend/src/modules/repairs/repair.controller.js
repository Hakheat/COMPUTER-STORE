import { getDatabase } from '../../database/index.js';
import { NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';

export const repairController = {
  async list(req, res) {
    const list = await getDatabase().findAll('repairs');
    const { items, meta } = paginate(list, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async create(req, res) {
    const db = getDatabase();
    const created = await db.insert('repairs', {
      ticketNumber: `REP-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`,
      ...req.body,
      diagnosis: '',
      technicianId: null,
      status: 'received',
      finalCost: 0,
      spareParts: [],
      history: [{ status: 'received', note: 'Repair ticket created', at: new Date().toISOString() }],
    });
    await telegramAdapter.sendMessage({
      eventType: 'repair_request',
      text: `[Repair Ticket] ${created.ticketNumber}: ${created.problemDescription}`,
    });
    return sendSuccess(res, created, 'Repair ticket created', 201);
  },

  async update(req, res) {
    const db = getDatabase();
    const repair = await db.findById('repairs', req.params.id);
    if (!repair) throw new NotFoundError('Repair ticket not found');
    const updated = await db.update('repairs', repair.id, req.body);
    return sendSuccess(res, updated, 'Repair ticket updated');
  },
};
