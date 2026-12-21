import { getDatabase } from '../../database/index.js';
import { NotFoundError } from '../../common/exceptions/app.error.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';

export const warrantyController = {
  async list(req, res) {
    const list = await getDatabase().findAll('warranties');
    const { items, meta } = paginate(list, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async create(req, res) {
    const db = getDatabase();
    const start = new Date(req.body.purchaseDate);
    const exp = new Date(start);
    exp.setMonth(exp.getMonth() + req.body.months);
    const created = await db.insert('warranties', {
      warrantyNumber: `WAR-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`,
      customerId: req.body.customerId,
      productId: req.body.productId,
      imeiOrSerial: req.body.imeiOrSerial,
      purchaseDate: req.body.purchaseDate,
      startDate: req.body.purchaseDate,
      expirationDate: exp.toISOString().slice(0, 10),
      status: 'active',
      claims: [],
    });
    return sendSuccess(res, created, 'Warranty registered', 201);
  },

  async addClaim(req, res) {
    const db = getDatabase();
    const w = await db.findById('warranties', req.params.id);
    if (!w) throw new NotFoundError('Warranty not found');
    const claims = [
      ...(w.claims || []),
      { id: `clm_${Date.now()}`, issue: req.body.issue || 'Warranty claim', status: 'pending', at: new Date().toISOString() },
    ];
    const updated = await db.update('warranties', w.id, { claims, status: 'claimed' });
    return sendSuccess(res, updated, 'Warranty claim logged');
  },
};
