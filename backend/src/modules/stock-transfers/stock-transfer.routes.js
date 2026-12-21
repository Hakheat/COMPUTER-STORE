import { z } from 'zod';
import { Router } from 'express';
import { PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { stockTransferController } from './stock-transfer.controller.js';

const createTransferSchema = z.object({
  sourceWarehouseId: z.string().min(1),
  destinationWarehouseId: z.string().min(1),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
  notes: z.string().max(500).optional().default(''),
});

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.INVENTORY_VIEW), asyncHandler(stockTransferController.list));
router.post('/', authenticate, requirePermission(PERMISSIONS.INVENTORY_TRANSFER), validate(createTransferSchema), asyncHandler(stockTransferController.create));
router.post('/:id/approve', authenticate, requirePermission(PERMISSIONS.INVENTORY_TRANSFER), asyncHandler(stockTransferController.approve));
router.post('/:id/reject', authenticate, requirePermission(PERMISSIONS.INVENTORY_TRANSFER), asyncHandler(stockTransferController.reject));
router.post('/:id/dispatch', authenticate, requirePermission(PERMISSIONS.INVENTORY_TRANSFER), asyncHandler(stockTransferController.dispatch));
router.post('/:id/receive', authenticate, requirePermission(PERMISSIONS.INVENTORY_TRANSFER), asyncHandler(stockTransferController.receive));

export default router;
