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

const generateKhqrSchema = z.object({
  amountUsd: z.coerce.number().positive(),
  orderNumber: z.string().max(80).optional(),
});

const checkKhqrSchema = z.object({
  md5: z.string().min(4).max(128),
});

const paymentSettingsSchema = z.object({
  khqrEnabled: z.boolean().optional(),
  khqrAccountId: z.string().max(120).optional(),
  khqrMerchantId: z.string().max(120).optional(),
  khqrMerchantName: z.string().max(120).optional(),
  khqrMerchantCity: z.string().max(80).optional(),
  khqrApiUrl: z.string().max(300).optional(),
  khqrMerchantToken: z.string().max(1000).optional(),
  khqrApiKeys: z
    .array(
      z.object({
        id: z.string().max(80).optional(),
        label: z.string().max(80).optional(),
        key: z.string().max(1000).optional(),
      })
    )
    .max(20)
    .optional(),
  khqrWebhookSecret: z.string().max(250).optional(),
  abaEnabled: z.boolean().optional(),
  abaMode: z.enum(['sandbox', 'production']).optional(),
  abaMerchantId: z.string().max(120).optional(),
  abaApiKey: z.string().max(500).optional(),
  abaSecretKey: z.string().max(500).optional(),
  abaApiUrl: z.string().max(300).optional(),
  codEnabled: z.boolean().optional(),
  bankTransferEnabled: z.boolean().optional(),
});

const router = Router();

router.get('/settings', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VIEW), asyncHandler(paymentController.getSettings));
router.put('/settings', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(paymentSettingsSchema), asyncHandler(paymentController.updateSettings));
router.get('/', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VIEW), asyncHandler(paymentController.list));
router.post('/khqr/generate', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), validate(generateKhqrSchema), asyncHandler(paymentController.generateKhqr));
router.post('/khqr/check', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), validate(checkKhqrSchema), asyncHandler(paymentController.checkKhqr));
router.post('/', authenticate, requirePermission(PERMISSIONS.POS_OPERATE), validate(createPaymentSchema), asyncHandler(paymentController.create));
router.post('/:id/verify', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VERIFY), asyncHandler(paymentController.verify));
router.post('/:id/refund', authenticate, requirePermission(PERMISSIONS.PAYMENTS_VERIFY), asyncHandler(paymentController.refund));

export default router;
