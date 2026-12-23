import { z } from 'zod';
import { Router } from 'express';
import { PAYMENT_METHODS, PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { telegramController } from './telegram.controller.js';

const shopOrderSchema = z.object({
  customerName: z.string().min(2).default('Telegram Customer'),
  phone: z.string().min(6).default('+85512000000'),
  shippingAddress: z.string().min(3).default('Phnom Penh (via Telegram Bot)'),
  paymentMethod: z.enum([PAYMENT_METHODS.KHQR, PAYMENT_METHODS.COD]).default(PAYMENT_METHODS.KHQR),
  branchId: z.string().max(120).optional(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
});

const router = Router();

// Bot 1: Group / Channel Notification Bot
router.get('/config', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.getNotifyConfig));
router.patch('/config', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.updateNotifyConfig));
router.post('/verify-token', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.verifyNotifyToken));
router.get('/logs', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.listLogs));
router.post('/test-message', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.sendTestMessage));
router.get('/schedules', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.listSchedules));
router.post('/schedules', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.createSchedule));
router.delete('/schedules/:id', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.deleteSchedule));

// Bot 2: Customer Shop & Order Bot
router.get('/shop/config', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.getShopConfig));
router.patch('/shop/config', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.updateShopConfig));
router.post('/shop/verify-token', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.verifyShopToken));
router.get('/shop/products', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), asyncHandler(telegramController.listShopProducts));
router.post('/shop/simulate-order', authenticate, requirePermission(PERMISSIONS.TELEGRAM_MANAGE), validate(shopOrderSchema), asyncHandler(telegramController.simulateShopOrder));

export default router;
