import { Router } from 'express';
import { asyncHandler } from '../../common/helpers/response.helper.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/permission.middleware.js';
import { validate } from '../../middleware/validation.middleware.js';
import { PRODUCT_PERMISSIONS } from './product.permission.js';
import { productController } from './product.controller.js';
import { createProductSchema, registerUnitSchema, updateProductSchema } from './product.validator.js';

const router = Router();

router.get('/', authenticate, requirePermission(PRODUCT_PERMISSIONS.VIEW), asyncHandler(productController.list));
router.get('/:id', authenticate, requirePermission(PRODUCT_PERMISSIONS.VIEW), asyncHandler(productController.getById));
router.post('/', authenticate, requirePermission(PRODUCT_PERMISSIONS.CREATE), validate(createProductSchema), asyncHandler(productController.create));
router.patch('/:id', authenticate, requirePermission(PRODUCT_PERMISSIONS.UPDATE), validate(updateProductSchema), asyncHandler(productController.update));
router.delete('/:id', authenticate, requirePermission(PRODUCT_PERMISSIONS.DELETE), asyncHandler(productController.remove));
router.post('/:id/units', authenticate, requirePermission(PRODUCT_PERMISSIONS.UPDATE), validate(registerUnitSchema), asyncHandler(productController.registerUnit));

export default router;
