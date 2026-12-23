import { z } from 'zod';
import { Router } from 'express';
import { getDatabase } from '../../database/index.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { PERMISSIONS } from '../../common/constants/index.js';
import { ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { asyncHandler, sendSuccess } from '../../common/helpers/response.helper.js';
import { hashPassword } from '../../common/utils/crypto.util.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { logAudit } from '../../middleware/audit.middleware.js';

const createBranchSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  catalogMode: z.enum(['shared', 'separate']).optional().default('shared'),
  revenueMode: z.enum(['separate', 'shared']).optional().default('separate'),
  managerName: z.string().trim().max(120).optional().default(''),
  managerEmail: z.string().trim().email().optional().or(z.literal('')),
  managerPassword: z.string().min(6).max(100).optional().or(z.literal('')),
});

const updateBranchSchema = z.object({
  code: z.string().trim().min(2).max(20).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(250).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  catalogMode: z.enum(['shared', 'separate']).optional(),
  revenueMode: z.enum(['separate', 'shared']).optional(),
});

const assignManagerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100).optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional().default(''),
});

const router = Router();

// List branches (Super Admin sees all; Branch Manager / staff see only assigned branches)
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  asyncHandler(async (req, res) => {
    const db = getDatabase();
    const isSuperAdmin = req.user.roleCode === 'SUPER_ADMIN';
    const [allBranches, allWarehouses, allUsers] = await Promise.all([
      db.findAll('branches'),
      db.findAll('warehouses'),
      db.findAll('users'),
    ]);

    const visibleBranches = isSuperAdmin
      ? allBranches
      : allBranches.filter((b) => (req.user.branchIds || []).includes(b.id));

    const enriched = visibleBranches.map((b) => {
      const branchWarehouses = allWarehouses.filter((w) => w.branchId === b.id);
      const managers = allUsers
        .filter((u) => Array.isArray(u.branchIds) && u.branchIds.includes(b.id))
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone || '',
          roleId: u.roleId,
          status: u.status,
        }));

      return {
        ...b,
        warehouseCount: branchWarehouses.length,
        defaultWarehouseId: branchWarehouses[0]?.id || null,
        warehouses: branchWarehouses,
        managers,
      };
    });

    return sendSuccess(res, enriched);
  })
);

// Create branch (+ auto warehouse + optional Branch Manager login account)
router.post(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate(createBranchSchema),
  asyncHandler(async (req, res) => {
    const db = getDatabase();
    const code = req.body.code.toUpperCase();
    const dupCode = await db.findOne('branches', (b) => String(b.code || '').toUpperCase() === code);
    if (dupCode) throw new ConflictError(`Branch code "${code}" already exists`);

    if (req.body.managerEmail) {
      const dupEmail = await db.findOne(
        'users',
        (u) => String(u.email || '').toLowerCase() === req.body.managerEmail.toLowerCase()
      );
      if (dupEmail) throw new ConflictError(`Email "${req.body.managerEmail}" is already registered`);
    }

    const branch = await db.insert('branches', {
      code,
      name: req.body.name,
      phone: req.body.phone || '',
      address: req.body.address || '',
      status: req.body.status || 'active',
      catalogMode: req.body.catalogMode || 'shared',
      revenueMode: req.body.revenueMode || 'separate',
    });

    const warehouse = await db.insert('warehouses', {
      code: `WH-${code}`,
      name: `${req.body.name} Warehouse`,
      branchId: branch.id,
      address: req.body.address || '',
      status: 'active',
    });

    let manager = null;
    if (req.body.managerEmail && req.body.managerPassword) {
      const createdUser = await db.insert('users', {
        name: req.body.managerName || `${req.body.name} Manager`,
        email: req.body.managerEmail.toLowerCase(),
        phone: req.body.phone || '',
        passwordHash: hashPassword(req.body.managerPassword),
        roleId: 'role_branch_manager',
        branchIds: [branch.id],
        warehouseIds: [warehouse.id],
        status: 'active',
      });
      manager = {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        roleId: createdUser.roleId,
        branchIds: createdUser.branchIds,
        warehouseIds: createdUser.warehouseIds,
      };
    }

    await Promise.all([
      cacheService.invalidatePrefix('inv:'),
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
    ]);

    await logAudit({
      req,
      action: 'branches.create',
      module: 'branches',
      entityId: branch.id,
      metadata: { code: branch.code, hasManager: Boolean(manager) },
    });

    return sendSuccess(
      res,
      {
        ...branch,
        warehouseCount: 1,
        defaultWarehouseId: warehouse.id,
        warehouses: [warehouse],
        managers: manager ? [manager] : [],
      },
      'Branch created successfully',
      201
    );
  })
);

// Update branch
router.patch(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate(updateBranchSchema),
  asyncHandler(async (req, res) => {
    const db = getDatabase();
    const existing = await db.findById('branches', req.params.id);
    if (!existing) throw new NotFoundError('Branch not found');

    const patch = { ...req.body };
    if (patch.code) {
      patch.code = patch.code.toUpperCase();
      const dup = await db.findOne(
        'branches',
        (b) => b.id !== req.params.id && String(b.code || '').toUpperCase() === patch.code
      );
      if (dup) throw new ConflictError(`Branch code "${patch.code}" already exists`);
    }

    const updated = await db.update('branches', req.params.id, patch);
    await Promise.all([
      cacheService.invalidatePrefix('inv:'),
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
    ]);
    await logAudit({ req, action: 'branches.update', module: 'branches', entityId: updated.id });
    return sendSuccess(res, updated, 'Branch updated');
  })
);

// Create or assign a Manager account to a branch
router.post(
  '/:id/managers',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validate(assignManagerSchema),
  asyncHandler(async (req, res) => {
    const db = getDatabase();
    const branch = await db.findById('branches', req.params.id);
    if (!branch) throw new NotFoundError('Branch not found');

    const branchWarehouses = await db.findAll('warehouses', (w) => w.branchId === branch.id);
    const whIds = branchWarehouses.map((w) => w.id);
    const emailLower = req.body.email.toLowerCase();
    const existingUser = await db.findOne('users', (u) => String(u.email || '').toLowerCase() === emailLower);

    let savedUser;
    if (existingUser) {
      const nextBranchIds = Array.from(new Set([...(existingUser.branchIds || []), branch.id]));
      const nextWhIds = Array.from(new Set([...(existingUser.warehouseIds || []), ...whIds]));
      const patch = {
        branchIds: nextBranchIds,
        warehouseIds: nextWhIds,
      };
      if (req.body.password) patch.passwordHash = hashPassword(req.body.password);
      savedUser = await db.update('users', existingUser.id, patch);
    } else {
      if (!req.body.password) {
        throw new ConflictError('Password is required when creating a new manager account');
      }
      savedUser = await db.insert('users', {
        name: req.body.name,
        email: emailLower,
        phone: req.body.phone || '',
        passwordHash: hashPassword(req.body.password),
        roleId: 'role_branch_manager',
        branchIds: [branch.id],
        warehouseIds: whIds,
        status: 'active',
      });
    }

    await logAudit({
      req,
      action: 'branches.manager.assign',
      module: 'branches',
      entityId: branch.id,
      metadata: { managerEmail: emailLower },
    });

    return sendSuccess(
      res,
      {
        id: savedUser.id,
        name: savedUser.name,
        email: savedUser.email,
        phone: savedUser.phone || '',
        roleId: savedUser.roleId,
        branchIds: savedUser.branchIds,
        warehouseIds: savedUser.warehouseIds,
        status: savedUser.status,
      },
      existingUser ? 'Manager assigned to branch' : 'Branch manager created',
      existingUser ? 200 : 201
    );
  })
);

// Delete branch (and clean up its warehouses & stale user branch references)
router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  asyncHandler(async (req, res) => {
    const db = getDatabase();
    const branchId = req.params.id;
    const deleted = await db.delete('branches', branchId);
    if (!deleted) throw new NotFoundError('Branch not found');

    const [branchWarehouses, users] = await Promise.all([
      db.findAll('warehouses', (w) => w.branchId === branchId),
      db.findAll('users'),
    ]);
    const deletedWhIds = new Set(branchWarehouses.map((w) => w.id));

    await Promise.all([
      ...branchWarehouses.map((w) => db.delete('warehouses', w.id)),
      ...users
        .filter(
          (u) =>
            (Array.isArray(u.branchIds) && u.branchIds.includes(branchId)) ||
            (Array.isArray(u.warehouseIds) && u.warehouseIds.some((id) => deletedWhIds.has(id)))
        )
        .map((u) =>
          db.update('users', u.id, {
            branchIds: (u.branchIds || []).filter((id) => id !== branchId),
            warehouseIds: (u.warehouseIds || []).filter((id) => !deletedWhIds.has(id)),
          })
        ),
      cacheService.invalidatePrefix('inv:'),
      cacheService.invalidatePrefix('dashboard:'),
    ]);

    await logAudit({ req, action: 'branches.delete', module: 'branches', entityId: branchId });
    return sendSuccess(res, { id: branchId }, 'Branch deleted');
  })
);

export default router;
