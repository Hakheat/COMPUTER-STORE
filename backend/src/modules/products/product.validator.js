import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z.string().min(2).max(60),
  barcode: z.string().max(60).optional().nullable(),
  name: z.string().min(2).max(200),
  nameKm: z.string().max(200).optional().default(''),
  description: z.string().max(2000).optional().default(''),
  categoryId: z.string().min(1),
  subCategory: z.string().max(120).optional().default(''),
  brandId: z.string().min(1),
  branchId: z.string().trim().max(120).optional().nullable(),
  model: z.string().max(100).optional().default(''),
  costPrice: z.number().nonnegative(),
  sellingPrice: z.number().nonnegative(),
  wholesalePrice: z.number().nonnegative().optional().nullable(),
  discountPrice: z.number().nonnegative().optional().nullable(),
  khrExchangeRate: z.number().positive().optional().default(4100),
  costPriceKhr: z.number().nonnegative().optional().nullable(),
  sellingPriceKhr: z.number().nonnegative().optional().nullable(),
  wholesalePriceKhr: z.number().nonnegative().optional().nullable(),
  discountPriceKhr: z.number().nonnegative().optional().nullable(),
  color: z.string().max(60).optional().nullable(),
  storage: z.string().max(60).optional().nullable(),
  ram: z.string().max(60).optional().nullable(),
  condition: z.enum(['new', 'used', 'refurbished']).optional().default('new'),
  warrantyMonths: z.number().int().min(0).max(120).optional().default(12),
  trackSerial: z.boolean().optional().default(false),
  featured: z.boolean().optional().default(false),
  status: z.enum(['active', 'inactive']).optional().default('active'),
  lowStockThreshold: z.number().int().min(0).optional().default(5),
  images: z
    .array(z.string().trim().min(1).max(2048))
    .max(30)
    .optional()
    .default([]),
  specs: z.record(z.string()).optional().default({}),
  tags: z.array(z.string()).optional().default([]),
});

export const updateProductSchema = createProductSchema.partial();

export const registerUnitSchema = z.object({
  warehouseId: z.string().min(1),
  imei: z.string().min(5).max(30).optional().nullable(),
  serialNumber: z.string().min(3).max(80).optional().nullable(),
  batchNumber: z.string().max(60).optional().default(''),
});
