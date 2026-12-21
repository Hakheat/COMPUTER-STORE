import { Router } from 'express';
import { appConfig } from '../config/app.config.js';
import { getDatabase } from '../database/index.js';
import { cacheService } from '../common/cache/cache.service.js';
import { PERMISSIONS } from '../common/constants/index.js';
import { asyncHandler, sendSuccess } from '../common/helpers/response.helper.js';
import { createCrudRouter } from '../common/helpers/crud-module.factory.js';
import { hashPassword } from '../common/utils/crypto.util.js';
import authRoutes from '../modules/auth/auth.routes.js';
import { productRoutes } from '../modules/products/index.js';
import inventoryRoutes from '../modules/inventory/inventory.routes.js';
import stockTransferRoutes from '../modules/stock-transfers/stock-transfer.routes.js';
import orderRoutes from '../modules/orders/order.routes.js';
import paymentRoutes from '../modules/payments/payment.routes.js';
import posRoutes from '../modules/pos/pos.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';
import ecommerceRoutes from '../modules/ecommerce/ecommerce.routes.js';
import warrantyRoutes from '../modules/warranties/warranty.routes.js';
import repairRoutes from '../modules/repairs/repair.routes.js';
import telegramRoutes from '../modules/telegram/telegram.routes.js';
import reportRoutes from '../modules/reports/report.routes.js';
import uploadRoutes from '../modules/uploads/upload.routes.js';
import { auditLogsRouter, settingsRouter } from '../modules/settings/settings.routes.js';

const api = Router();

api.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const dbHealth = await getDatabase().healthCheck();
    return sendSuccess(res, {
      service: appConfig.name,
      status: 'ok',
      timezone: appConfig.timezone,
      currency: appConfig.defaultCurrency,
      database: dbHealth,
      cache: cacheService.getStats(),
      timestamp: new Date().toISOString(),
    });
  })
);

api.use('/auth', authRoutes);
api.use('/dashboard', dashboardRoutes);
api.use('/products', productRoutes);
api.use('/inventory', inventoryRoutes);
api.use('/stock-transfers', stockTransferRoutes);
api.use('/orders', orderRoutes);
api.use('/payments', paymentRoutes);
api.use('/pos', posRoutes);
api.use('/ecommerce', ecommerceRoutes);
api.use('/warranties', warrantyRoutes);
api.use('/repairs', repairRoutes);
api.use('/telegram', telegramRoutes);
api.use('/reports', reportRoutes);
api.use('/uploads', uploadRoutes);
api.use('/settings', settingsRouter);
api.use('/audit-logs', auditLogsRouter);

api.use('/categories', createCrudRouter({
  collection: 'categories',
  moduleName: 'categories',
  searchFields: ['name', 'nameKm', 'slug', 'description'],
  publicRead: true,
  beforeCreate: async (body) => {
    await cacheService.invalidatePrefix('web:');
    return {
      ...body,
      slug: (body.slug || body.name || '').trim().toLowerCase().replace(/\s+/g, '-'),
      subCategories: Array.isArray(body.subCategories)
        ? body.subCategories.map((s) => String(s).trim()).filter(Boolean)
        : [],
      status: body.status || 'active',
    };
  },
  beforeUpdate: async (body) => {
    await cacheService.invalidatePrefix('web:');
    if (body.subCategories !== undefined) {
      return {
        ...body,
        subCategories: Array.isArray(body.subCategories)
          ? body.subCategories.map((s) => String(s).trim()).filter(Boolean)
          : [],
      };
    }
    return body;
  },
  permissions: { create: PERMISSIONS.PRODUCTS_CREATE, update: PERMISSIONS.PRODUCTS_UPDATE, delete: PERMISSIONS.PRODUCTS_DELETE },
}));

api.use('/brands', createCrudRouter({
  collection: 'brands',
  moduleName: 'brands',
  searchFields: ['name', 'slug', 'country'],
  publicRead: true,
  beforeCreate: async (body) => {
    await cacheService.invalidatePrefix('web:');
    return {
      ...body,
      slug: (body.slug || body.name || '').trim().toLowerCase().replace(/\s+/g, '-'),
      series: Array.isArray(body.series)
        ? body.series.map((s) => String(s).trim()).filter(Boolean)
        : [],
      status: body.status || 'active',
    };
  },
  beforeUpdate: async (body) => {
    await cacheService.invalidatePrefix('web:');
    if (body.series !== undefined) {
      return {
        ...body,
        series: Array.isArray(body.series)
          ? body.series.map((s) => String(s).trim()).filter(Boolean)
          : [],
      };
    }
    return body;
  },
  permissions: { create: PERMISSIONS.PRODUCTS_CREATE, update: PERMISSIONS.PRODUCTS_UPDATE, delete: PERMISSIONS.PRODUCTS_DELETE },
}));

api.use('/branches', createCrudRouter({
  collection: 'branches',
  moduleName: 'branches',
  permissions: { view: PERMISSIONS.DASHBOARD_VIEW, create: PERMISSIONS.SETTINGS_MANAGE, update: PERMISSIONS.SETTINGS_MANAGE, delete: PERMISSIONS.SETTINGS_MANAGE },
}));

api.use('/warehouses', createCrudRouter({
  collection: 'warehouses',
  moduleName: 'warehouses',
  permissions: { view: PERMISSIONS.INVENTORY_VIEW, create: PERMISSIONS.SETTINGS_MANAGE, update: PERMISSIONS.SETTINGS_MANAGE, delete: PERMISSIONS.SETTINGS_MANAGE },
}));

api.use('/suppliers', createCrudRouter({
  collection: 'suppliers',
  moduleName: 'suppliers',
  permissions: { view: PERMISSIONS.PURCHASING_VIEW, create: PERMISSIONS.PURCHASING_MANAGE, update: PERMISSIONS.PURCHASING_MANAGE, delete: PERMISSIONS.PURCHASING_MANAGE },
}));

api.use('/purchases', createCrudRouter({
  collection: 'purchases',
  moduleName: 'purchases',
  searchFields: ['poNumber', 'status'],
  permissions: { view: PERMISSIONS.PURCHASING_VIEW, create: PERMISSIONS.PURCHASING_MANAGE, update: PERMISSIONS.PURCHASING_MANAGE },
}));

api.use('/customers', createCrudRouter({
  collection: 'customers',
  moduleName: 'customers',
  searchFields: ['name', 'phone', 'email', 'code'],
  permissions: { view: PERMISSIONS.CUSTOMERS_VIEW, create: PERMISSIONS.CUSTOMERS_MANAGE, update: PERMISSIONS.CUSTOMERS_MANAGE, delete: PERMISSIONS.CUSTOMERS_MANAGE },
}));

api.use('/promotions', createCrudRouter({
  collection: 'promotions',
  moduleName: 'promotions',
  searchFields: ['code', 'name'],
  permissions: { view: PERMISSIONS.DASHBOARD_VIEW, create: PERMISSIONS.PROMOTIONS_MANAGE, update: PERMISSIONS.PROMOTIONS_MANAGE, delete: PERMISSIONS.PROMOTIONS_MANAGE },
}));

api.use('/returns', createCrudRouter({
  collection: 'returns',
  moduleName: 'returns',
  permissions: { view: PERMISSIONS.ORDERS_VIEW, create: PERMISSIONS.ORDERS_UPDATE, update: PERMISSIONS.ORDERS_UPDATE },
}));

api.use('/roles', createCrudRouter({
  collection: 'roles',
  moduleName: 'roles',
  permissions: { view: PERMISSIONS.ROLES_MANAGE, create: PERMISSIONS.ROLES_MANAGE, update: PERMISSIONS.ROLES_MANAGE, delete: PERMISSIONS.ROLES_MANAGE },
}));

api.use('/permissions', createCrudRouter({
  collection: 'permissions',
  moduleName: 'permissions',
  searchFields: ['key', 'module'],
  permissions: { view: PERMISSIONS.ROLES_MANAGE },
}));

api.use('/users', createCrudRouter({
  collection: 'users',
  moduleName: 'users',
  searchFields: ['name', 'email'],
  permissions: { view: PERMISSIONS.USERS_MANAGE, create: PERMISSIONS.USERS_MANAGE, update: PERMISSIONS.USERS_MANAGE, delete: PERMISSIONS.USERS_MANAGE },
  sanitize: ({ passwordHash, ...rest }) => rest,
  beforeCreate: async (body) => ({
    ...body,
    passwordHash: hashPassword(body.password || 'ChangeMe@123'),
    status: body.status || 'active',
  }),
}));

export default api;
