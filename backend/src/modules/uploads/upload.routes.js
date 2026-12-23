import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { uploadController } from './upload.controller.js';

const router = Router();

router.get('/status', authenticate, requirePermission(PERMISSIONS.PRODUCTS_UPDATE), asyncHandler(uploadController.status));
router.post('/image', authenticate, requirePermission(PERMISSIONS.PRODUCTS_UPDATE), asyncHandler(uploadController.uploadImage));

export default router;
