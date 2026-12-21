import { z } from 'zod';
import { Router } from 'express';
import { PAYMENT_METHODS, PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { paymentController } from './payment.controller.js';

const createPaymentSchema = z.object({
  orderId: z.string().min(1),
  method: z.enum([PAYMENT_METHODS.KHQR, PAYMENT_METHODS.COD, PAYMENT_METHODS.GATEWAY, PAYMENT_METHODS.CASH]),
});

const router = Router();

router.get('/', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VIEW), asyncHandler(paymentController.list));
router.post('/', authenticate, validate(createPaymentSchema), asyncHandler(paymentController.create));
router.post('/:id/verify', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VERIFY), asyncHandler(paymentController.verify));
router.post('/:id/refund', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VERIFY), asyncHandler(paymentController.refund));

export default router;
