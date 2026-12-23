import { getDatabase } from '../../database/index.js';
import { existingAuthAdapter } from '../../integrations/existing-auth/auth.adapter.js';
import { hashPassword, signJwt } from '../../common/utils/crypto.util.js';
import { ConflictError, UnauthorizedError } from '../../common/exceptions/app.error.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';

function sanitizeUser(user, role) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    roleId: user.roleId,
    roleCode: role?.code || 'CUSTOMER',
    roleName: role?.name || 'Customer',
    permissions: role?.permissions || [],
    branchIds: user.branchIds || [],
    warehouseIds: user.warehouseIds || [],
    status: user.status,
  };
}

export const authController = {
  async login(req, res) {
    const db = getDatabase();
    const user = await existingAuthAdapter.authenticateCredentials(req.body.email, req.body.password);
    if (!user) throw new UnauthorizedError('Invalid email or password');

    const role = await db.findById('roles', user.roleId);
    const allBranches = await db.findAll('branches');
    const isSuperAdmin = role?.code === 'SUPER_ADMIN';
    const assignedBranches = isSuperAdmin
      ? allBranches
      : allBranches.filter((b) => (user.branchIds || []).includes(b.id));
    const token = signJwt({ sub: user.id, roleCode: role?.code || 'CUSTOMER' });
    await logAudit({
      req: { ...req, user: { id: user.id, email: user.email } },
      action: 'auth.login',
      module: 'auth',
      entityId: user.id,
    });

    return sendSuccess(
      res,
      {
        token,
        user: {
          ...sanitizeUser(user, role),
          branches: assignedBranches.map((b) => ({ id: b.id, code: b.code, name: b.name })),
        },
      },
      'Login successful'
    );
  },

  async register(req, res) {
    const db = getDatabase();
    const exists = await db.findOne('users', (u) => u.email.toLowerCase() === req.body.email.toLowerCase());
    if (exists) throw new ConflictError('An account with this email already exists');

    const user = await db.insert('users', {
      name: req.body.name,
      email: req.body.email.toLowerCase(),
      phone: req.body.phone || '',
      passwordHash: hashPassword(req.body.password),
      roleId: 'role_customer',
      branchIds: [],
      warehouseIds: [],
      status: 'active',
    });

    await db.insert('customers', {
      code: `CUST-${Date.now().toString().slice(-6)}`,
      name: user.name,
      phone: user.phone,
      email: user.email,
      address: '',
      type: 'retail',
      group: 'regular',
      loyaltyPoints: 0,
      creditBalance: 0,
    });

    const role = await db.findById('roles', user.roleId);
    const token = signJwt({ sub: user.id, roleCode: role?.code || 'CUSTOMER' });
    return sendSuccess(res, { token, user: sanitizeUser(user, role) }, 'Registration successful', 201);
  },

  async logout(req, res) {
    const db = getDatabase();
    await db.insert('revokedTokens', { token: req.authToken, userId: req.user.id });
    await logAudit({ req, action: 'auth.logout', module: 'auth', entityId: req.user.id });
    return sendSuccess(res, null, 'Logged out successfully');
  },

  async me(req, res) {
    return sendSuccess(res, req.user);
  },
};
