import { Router } from 'express';
import { getDatabase } from '../../database/index.js';
import { NotFoundError } from '../exceptions/app.error.js';
import { asyncHandler, paginate, sendSuccess } from './response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { logAudit } from '../../middleware/audit.middleware.js';

export function createCrudRouter({
  collection,
  moduleName,
  permissions = {},
  createSchema = null,
  updateSchema = null,
  searchFields = ['name', 'code'],
  sanitize = (item) => item,
  beforeCreate = null,
  beforeUpdate = null,
  afterDelete = null,
  publicRead = false,
}) {
  const router = Router();

  const readAuth = publicRead ? [] : [authenticate, ...(permissions.view ? [requirePermission(permissions.view)] : [])];
  const createAuth = [authenticate, ...(permissions.create ? [requirePermission(permissions.create)] : [])];
  const updateAuth = [authenticate, ...(permissions.update ? [requirePermission(permissions.update)] : [])];
  const deleteAuth = [authenticate, ...(permissions.delete ? [requirePermission(permissions.delete)] : [])];

  router.get(
    '/',
    ...readAuth,
    asyncHandler(async (req, res) => {
      const db = getDatabase();
      const search = String(req.query.search || '').trim().toLowerCase();
      let items = await db.findAll(collection);
      if (search) {
        items = items.filter((item) =>
          searchFields.some((f) => String(item[f] || '').toLowerCase().includes(search))
        );
      }
      const { items: paged, meta } = paginate(items.map(sanitize), req.query);
      return sendSuccess(res, paged, 'OK', 200, meta);
    })
  );

  router.get(
    '/:id',
    ...readAuth,
    asyncHandler(async (req, res) => {
      const db = getDatabase();
      const item = await db.findById(collection, req.params.id);
      if (!item) throw new NotFoundError(`${moduleName} not found`);
      return sendSuccess(res, sanitize(item));
    })
  );

  router.post(
    '/',
    ...createAuth,
    ...(createSchema ? [validate(createSchema)] : []),
    asyncHandler(async (req, res) => {
      const db = getDatabase();
      const payload = beforeCreate ? await beforeCreate(req.body, db) : req.body;
      const created = await db.insert(collection, payload);
      await logAudit({ req, action: `${moduleName}.create`, module: moduleName, entityId: created.id });
      return sendSuccess(res, sanitize(created), `${moduleName} created`, 201);
    })
  );

  router.patch(
    '/:id',
    ...updateAuth,
    ...(updateSchema ? [validate(updateSchema)] : []),
    asyncHandler(async (req, res) => {
      const db = getDatabase();
      const payload = beforeUpdate ? await beforeUpdate(req.body, req.params.id, db) : req.body;
      const updated = await db.update(collection, req.params.id, payload);
      if (!updated) throw new NotFoundError(`${moduleName} not found`);
      await logAudit({ req, action: `${moduleName}.update`, module: moduleName, entityId: updated.id });
      return sendSuccess(res, sanitize(updated), `${moduleName} updated`);
    })
  );

  router.delete(
    '/:id',
    ...deleteAuth,
    asyncHandler(async (req, res) => {
      const db = getDatabase();
      const deleted = await db.delete(collection, req.params.id);
      if (!deleted) throw new NotFoundError(`${moduleName} not found`);
      if (afterDelete) await afterDelete(req.params.id, db);
      await logAudit({ req, action: `${moduleName}.delete`, module: moduleName, entityId: req.params.id });
      return sendSuccess(res, { id: req.params.id }, `${moduleName} deleted`);
    })
  );

  return router;
}
