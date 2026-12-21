import { ForbiddenError } from '../common/exceptions/app.error.js';

export function requirePermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.user) return next(new ForbiddenError('Authentication required'));
    const userPerms = new Set(req.user.permissions || []);
    const hasAll = requiredPermissions.every((perm) => userPerms.has(perm));
    if (!hasAll) {
      return next(
        new ForbiddenError(`Missing required permission: ${requiredPermissions.join(', ')}`)
      );
    }
    return next();
  };
}
