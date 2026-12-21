import { z } from 'zod';
import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { warrantyController } from './warranty.controller.js';

const warrantySchema = z.object({
  customerId: z.string().min(1),
  productId: z.string().min(1),
  imeiOrSerial: z.string().min(3),
  purchaseDate: z.string().min(8),
  months: z.number().int().min(1).max(60).optional().default(12),
});

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.WARRANTIES_MANAGE), asyncHandler(warrantyController.list));
router.post('/', authenticate, requirePermission(PERMISSIONS.WARRANTIES_MANAGE), validate(warrantySchema), asyncHandler(warrantyController.create));
router.post('/:id/claims', authenticate, requirePermission(PERMISSIONS.WARRANTIES_MANAGE), asyncHandler(warrantyController.addClaim));

export default router;
