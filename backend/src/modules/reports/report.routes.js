import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { reportController } from './report.controller.js';

const router = Router();

router.get('/summary', authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW), asyncHandler(reportController.getSummary));
router.get('/analytics', authenticate, requirePermission(PERMISSIONS.REPORTS_VIEW), asyncHandler(reportController.getAnalytics));

export default router;
