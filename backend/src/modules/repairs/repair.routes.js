import { z } from 'zod';
import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { repairController } from './repair.controller.js';

const repairSchema = z.object({
  customerId: z.string().min(1),
  productId: z.string().min(1),
  imeiOrSerial: z.string().optional().default(''),
  problemDescription: z.string().min(3),
  estimatedCost: z.number().nonnegative().optional().default(0),
});

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.REPAIRS_MANAGE), asyncHandler(repairController.list));
router.post('/', authenticate, requirePermission(PERMISSIONS.REPAIRS_MANAGE), validate(repairSchema), asyncHandler(repairController.create));
router.patch('/:id', authenticate, requirePermission(PERMISSIONS.REPAIRS_MANAGE), asyncHandler(repairController.update));

export default router;
