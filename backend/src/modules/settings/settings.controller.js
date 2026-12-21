import { getDatabase } from '../../database/index.js';
import { paginate, sendSuccess } from '../../common/helpers/response.helper.js';

export const settingsController = {
  async get(_req, res) {
    return sendSuccess(res, await getDatabase().findById('settings', 'default'));
  },

  async update(req, res) {
    return sendSuccess(res, await getDatabase().update('settings', 'default', req.body), 'Settings updated');
  },

  async listAuditLogs(req, res) {
    const logs = await getDatabase().findAll('auditLogs');
    logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const { items, meta } = paginate(logs, req.query);
    return sendSuccess(res, items, 'OK', 200, meta);
  },
};
