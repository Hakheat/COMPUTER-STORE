import { verifyJwt } from '../common/utils/crypto.util.js';
import { UnauthorizedError } from '../common/exceptions/app.error.js';
import { getDatabase } from '../database/index.js';

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) throw new UnauthorizedError('Missing bearer token');

    const payload = verifyJwt(token);
    if (!payload) throw new UnauthorizedError('Invalid or expired token');

    const db = getDatabase();
    const revoked = await db.findOne('revokedTokens', (t) => t.token === token);
    if (revoked) throw new UnauthorizedError('Token has been logged out');

    const user = await db.findById('users', payload.sub);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedError('User account inactive or not found');
    }

    const role = await db.findById('roles', user.roleId);
    req.authToken = token;
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      roleId: user.roleId,
      roleCode: role?.code || 'UNKNOWN',
      roleName: role?.name || 'Unknown',
      permissions: role?.permissions || [],
      branchIds: user.branchIds || [],
      warehouseIds: user.warehouseIds || [],
    };
    next();
  } catch (err) {
    next(err);
  }
}
