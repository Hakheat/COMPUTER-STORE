import { sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { productService } from './product.service.js';

export const productController = {
  async list(req, res) {
    const { items, meta } = await productService.list(req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },
  async getById(req, res) {
    const item = await productService.getById(req.params.id);
    return sendSuccess(res, item);
  },
  async create(req, res) {
    const created = await productService.create(req.body);
    await logAudit({ req, action: 'products.create', module: 'products', entityId: created.id });
    return sendSuccess(res, created, 'Product created', 201);
  },
  async update(req, res) {
    const updated = await productService.update(req.params.id, req.body);
    await logAudit({ req, action: 'products.update', module: 'products', entityId: updated.id });
    return sendSuccess(res, updated, 'Product updated');
  },
  async remove(req, res) {
    const result = await productService.remove(req.params.id);
    await logAudit({ req, action: 'products.delete', module: 'products', entityId: req.params.id });
    return sendSuccess(res, result, 'Product deleted');
  },
  async registerUnit(req, res) {
    const unit = await productService.registerSerializedUnit(req.params.id, req.body);
    await logAudit({ req, action: 'products.unit.register', module: 'products', entityId: unit.id });
    return sendSuccess(res, unit, 'Serialized unit registered', 201);
  },
};
