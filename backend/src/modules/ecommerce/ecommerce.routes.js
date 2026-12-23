import { z } from 'zod';
import { Router } from 'express';
import { PAYMENT_METHODS, PERMISSIONS } from '../../common/constants/index.js';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { ecommerceController } from './ecommerce.controller.js';

const heroSlideCreateSchema = z.object({
  title: z.string().max(120).optional().default(''),
  imageUrl: z.string().min(5, 'Image URL is required'),
  linkUrl: z.string().max(500).optional().default(''),
  sortOrder: z.coerce.number().int().min(0).optional(),
  active: z.boolean().optional().default(true),
});

const heroSlideUpdateSchema = heroSlideCreateSchema.partial();

const socialLinkCreateSchema = z.object({
  platform: z.string().min(2).max(40),
  label: z.string().min(1).max(80),
  url: z.string().min(3).max(500),
  sortOrder: z.coerce.number().int().min(0).optional(),
  active: z.boolean().optional().default(true),
});

const socialLinkUpdateSchema = socialLinkCreateSchema.partial();

const brandingSchema = z.object({
  siteName: z.string().min(1).max(100).optional(),
  subtitle: z.string().max(160).optional(),
  logoUrl: z.string().max(2048).optional(),
  footerText: z.string().max(300).optional(),
});

const contactSchema = z.object({
  phone: z.string().max(80).optional(),
  email: z.string().max(120).optional(),
  addressEn: z.string().max(250).optional(),
  addressKm: z.string().max(250).optional(),
  hoursEn: z.string().max(120).optional(),
  hoursKm: z.string().max(120).optional(),
  mapQuery: z.string().max(300).optional(),
  mapEmbedUrl: z.string().max(1000).optional(),
});

const checkoutSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(6),
  shippingAddress: z.string().min(4),
  paymentMethod: z.enum([PAYMENT_METHODS.KHQR, PAYMENT_METHODS.COD]).default(PAYMENT_METHODS.KHQR),
  branchId: z.string().max(120).optional(),
  couponCode: z.string().optional().nullable(),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().int().positive() })).min(1),
});

const publicCheckKhqrSchema = z.object({
  md5: z.string().min(4).max(128),
  paymentId: z.string().max(120).optional(),
});

const trackViewSchema = z.object({
  visitorId: z.string().max(128).optional().default(''),
  path: z.string().max(200).optional().default('/'),
});

const router = Router();

router.get('/catalog', asyncHandler(ecommerceController.getCatalog));
router.get('/products/:id/related', asyncHandler(ecommerceController.getRelatedProducts));
router.get('/products/:id', asyncHandler(ecommerceController.getProductById));
router.get('/categories', asyncHandler(ecommerceController.getCategories));
router.get('/brands', asyncHandler(ecommerceController.getBrands));
router.get('/branches', asyncHandler(ecommerceController.getBranches));
router.get('/hero-slides', asyncHandler(ecommerceController.getHeroSlides));
router.get('/hero-slides/all', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), asyncHandler(ecommerceController.getAllHeroSlides));
router.post('/hero-slides', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(heroSlideCreateSchema), asyncHandler(ecommerceController.createHeroSlide));
router.put('/hero-slides/:id', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(heroSlideUpdateSchema), asyncHandler(ecommerceController.updateHeroSlide));
router.delete('/hero-slides/:id', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), asyncHandler(ecommerceController.deleteHeroSlide));
router.get('/social-links', asyncHandler(ecommerceController.getSocialLinks));
router.get('/social-links/all', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), asyncHandler(ecommerceController.getAllSocialLinks));
router.post('/social-links', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(socialLinkCreateSchema), asyncHandler(ecommerceController.createSocialLink));
router.put('/social-links/:id', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(socialLinkUpdateSchema), asyncHandler(ecommerceController.updateSocialLink));
router.delete('/social-links/:id', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), asyncHandler(ecommerceController.deleteSocialLink));
router.get('/branding', asyncHandler(ecommerceController.getBranding));
router.put('/branding', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(brandingSchema), asyncHandler(ecommerceController.updateBranding));
router.get('/contact', asyncHandler(ecommerceController.getContact));
router.put('/contact', authenticate, requirePermission(PERMISSIONS.SETTINGS_MANAGE), validate(contactSchema), asyncHandler(ecommerceController.updateContact));
router.post('/checkout', validate(checkoutSchema), asyncHandler(ecommerceController.checkout));
router.post('/khqr/check', validate(publicCheckKhqrSchema), asyncHandler(ecommerceController.checkPublicKhqr));
router.post('/track-view', validate(trackViewSchema), asyncHandler(ecommerceController.trackView));

export default router;
