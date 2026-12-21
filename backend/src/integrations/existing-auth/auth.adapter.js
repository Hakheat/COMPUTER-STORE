import { verifyPassword } from '../../common/utils/crypto.util.js';
import { getDatabase } from '../../database/index.js';

/**
 * Existing Auth integration interface.
 * Uses local scrypt-verified mock user store until Progress OpenEdge / existing auth API is connected.
 */
export const existingAuthAdapter = {
  name: 'existing-auth-adapter',

  async authenticateCredentials(email, password) {
    const db = getDatabase();
    const user = await db.findOne('users', (u) => u.email.toLowerCase() === String(email).toLowerCase());
    if (!user || user.status !== 'active') return null;
    if (!verifyPassword(password, user.passwordHash)) return null;
    return user;
  },
};
