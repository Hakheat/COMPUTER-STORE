import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { dashboardController } from './dashboard.controller.js';

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.DASHBOARD_VIEW), asyncHandler(dashboardController.getOverview));

export default router;
