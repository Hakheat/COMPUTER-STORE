import { z } from 'zod';
import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { posController } from './pos.controller.js';

const posSyncSchema = z.object({
  externalTransactionId: z.string().min(2),
  branchId: z.string().min(1),
  warehouseId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
  paymentMethod: z.string().optional().default('cash_at_store'),
  notes: z.string().optional().default(''),
});

const router = Router();

router.get('/status', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), asyncHandler(posController.status));
router.post('/sync-sale', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), validate(posSyncSchema), asyncHandler(posController.syncSale));
router.get('/daily-closing', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), asyncHandler(posController.dailyClosing));

export default router;
