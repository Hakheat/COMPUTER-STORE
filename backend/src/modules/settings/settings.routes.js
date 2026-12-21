import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { settingsController } from './settings.controller.js';

export const settingsRouter = Router();
settingsRouter.get('/', authenticate, asyncHandler(settingsController.get));
settingsRouter.patch('/', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), asyncHandler(settingsController.update));

export const auditLogsRouter = Router();
auditLogsRouter.get('/', authenticate, requirePermission(PERMISSIONS.AUDIT_VIEW), asyncHandler(settingsController.listAuditLogs));
