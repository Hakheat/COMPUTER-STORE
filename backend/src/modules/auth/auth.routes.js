import { z } from 'zod';
import { Router } from 'express';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { authRateLimiter } from '../../middleware/rate-limit.middleware.js';
import { authController } from './auth.controller.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(6).max(30).optional(),
  password: z.string().min(6).max(100),
});

const router = Router();

router.post('/login', authRateLimiter, validate(loginSchema), asyncHandler(authController.login));
router.post('/register', authRateLimiter, validate(registerSchema), asyncHandler(authController.register));
router.post('/logout', authenticate, asyncHandler(authController.logout));
router.get('/me', authenticate, asyncHandler(authController.me));

export default router;
