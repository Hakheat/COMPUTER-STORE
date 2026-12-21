import { z } from 'zod';
import { Router } from 'express';
import { PAYMENT_METHODS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { validate } from '../../middleware/validation.middleware.js';
import { ecommerceController } from './ecommerce.controller.js';

const checkoutSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(6),
  shippingAddress: z.string().min(4),
  paymentMethod: z.enum([PAYMENT_METHODS.KHQR, PAYMENT_METHODS.COD]).default(PAYMENT_METHODS.KHQR),
  couponCode: z.string().optional().nullable(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
});

const router = Router();

router.get('/catalog', asyncHandler(ecommerceController.getCatalog));
router.get('/products/:id', asyncHandler(ecommerceController.getProductById));
router.get('/categories', asyncHandler(ecommerceController.getCategories));
router.get('/brands', asyncHandler(ecommerceController.getBrands));
router.post('/checkout', validate(checkoutSchema), asyncHandler(ecommerceController.checkout));

export default router;
