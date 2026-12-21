import { getDatabase } from '../database/index.js';

export async function logAudit({ req, action, module, entityId = null, metadata = {} }) {
  try {
    const db = getDatabase();
    await db.insert('auditLogs', {
      action,
      module,
      entityId,
      userId: req?.user?.id || 'system',
      userEmail: req?.user?.email || 'system',
      ip: req?.ip || null,
      metadata,
    });
  } catch {
    // Audit logging must not crash primary requests
  }
}
