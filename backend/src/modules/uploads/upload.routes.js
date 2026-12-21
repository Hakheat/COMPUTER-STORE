import { Router } from 'express';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { uploadController } from './upload.controller.js';

const router = Router();

router.get('/status', authenticate, asyncHandler(uploadController.status));
router.post('/image', authenticate, asyncHandler(uploadController.uploadImage));

export default router;
