import { getDatabase } from '../../database/index.js';
import { appConfig } from '../../config/app.config.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from '../../common/constants/index.js';
import { NotFoundError } from '../../common/exceptions/app.error.js';
import { convertUsdToKhr, nowIso, paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { bakongAdapter } from '../../integrations/bakong/bakong.adapter.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';
import { existingWebsiteAdapter } from '../../integrations/existing-website/website.adapter.js';
import { createOrderTransaction } from '../orders/order.routes.js';

export const ecommerceController = {
  async getCatalog(req, res) {
    const queryKey = JSON.stringify({
      search: String(req.query.search || '').trim().toLowerCase(),
      categoryId: req.query.categoryId || '',
      brandId: req.query.brandId || '',
      featured: req.query.featured || '',
      page: req.query.page || '',
      limit: req.query.limit || '',
    });
    const cacheKey = `web:catalog:${queryKey}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached.items, 'OK', 200, cached.meta);
    }

    const db = getDatabase();
    let [products, inventory] = await Promise.all([
      db.findAll('products', (p) => p.status === 'active'),
      db.findAll('inventory'),
    ]);

    const search = String(req.query.search || '').trim().toLowerCase();
    if (search) {
      products = products.filter(
        (p) => p.name.toLowerCase().includes(search) || (p.nameKm || '').toLowerCase().includes(search) || p.sku.toLowerCase().includes(search)
      );
    }
    if (req.query.categoryId) products = products.filter((p) => p.categoryId === req.query.categoryId);
    if (req.query.brandId) products = products.filter((p) => p.brandId === req.query.brandId);
    if (req.query.featured === 'true') products = products.filter((p) => p.featured);

    // O(n) stock lookup map instead of O(n^2) nested filter
    const stockByProduct = new Map();
    for (const row of inventory) {
      const avail = Math.max(0, Number(row.quantity || 0) - Number(row.reservedQuantity || 0));
      stockByProduct.set(row.productId, (stockByProduct.get(row.productId) || 0) + avail);
    }

    const mapped = products.map((p) => {
      const available = stockByProduct.get(p.id) || 0;
      const cleanImages = Array.isArray(p.images) ? p.images.map((u) => String(u || '').trim()).filter(Boolean) : [];
      return {
        ...existingWebsiteAdapter.mapProductForStorefront({ ...p, images: cleanImages }),
        categoryId: p.categoryId,
        subCategory: p.subCategory || '',
        brandId: p.brandId,
        model: p.model || '',
        ram: p.ram || '',
        storage: p.storage || '',
        color: p.color || '',
        specs: p.specs || {},
        tags: p.tags || [],
        description: p.description,
        availableStock: available,
        inStock: available > 0,
      };
    });

    const { items, meta } = paginate(mapped, req.query);
    await cacheService.set(cacheKey, { items, meta }, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, items, 'OK', 200, meta);
  },

  async getProductById(req, res) {
    const cacheKey = `web:product:${req.params.id}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const product = await db.findById('products', req.params.id);
    if (!product || product.status !== 'active') throw new NotFoundError('Product not found');
    const inventory = await db.findAll('inventory', (i) => i.productId === product.id);
    const availableStock = inventory.reduce((s, row) => s + Math.max(0, row.quantity - row.reservedQuantity), 0);
    const cleanImages = Array.isArray(product.images) ? product.images.map((u) => String(u || '').trim()).filter(Boolean) : [];
    const result = {
      ...product,
      images: cleanImages,
      effectivePrice: Number(product.discountPrice) > 0 ? Number(product.discountPrice) : Number(product.sellingPrice),
      availableStock,
      inStock: availableStock > 0,
    };
    await cacheService.set(cacheKey, result, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, result);
  },

  async getRelatedProducts(req, res) {
    const productId = req.params.id;
    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
    const cacheKey = `web:related:${productId}:${limit}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }

    const db = getDatabase();
    const [target, products, inventory] = await Promise.all([
      db.findById('products', productId),
      db.findAll('products', (p) => p.status === 'active'),
      db.findAll('inventory'),
    ]);
    if (!target || target.status !== 'active') throw new NotFoundError('Product not found');

    const stockByProduct = new Map();
    for (const row of inventory) {
      const avail = Math.max(0, Number(row.quantity || 0) - Number(row.reservedQuantity || 0));
      stockByProduct.set(row.productId, (stockByProduct.get(row.productId) || 0) + avail);
    }

    const targetPrice = Number(target.discountPrice) > 0 ? Number(target.discountPrice) : Number(target.sellingPrice || 0);
    const targetSub = String(target.subCategory || '').toLowerCase();
    const targetTags = new Set(Array.isArray(target.tags) ? target.tags.map((t) => String(t).toLowerCase()) : []);

    const scored = products
      .filter((p) => p.id !== target.id)
      .map((p) => {
        let score = 0;
        if (target.brandId && p.brandId === target.brandId) score += 5;
        if (targetSub && String(p.subCategory || '').toLowerCase() === targetSub) score += 4;
        if (target.categoryId && p.categoryId === target.categoryId) score += 3;
        if (targetTags.size > 0 && Array.isArray(p.tags)) {
          if (p.tags.some((t) => targetTags.has(String(t).toLowerCase()))) score += 2;
        }
        const pPrice = Number(p.discountPrice) > 0 ? Number(p.discountPrice) : Number(p.sellingPrice || 0);
        const diff = Math.abs(pPrice - targetPrice);
        if (diff <= 300) score += 2;
        else if (diff <= 600) score += 1;
        return { product: p, score };
      });

    scored.sort((a, b) => b.score - a.score);

    const related = scored.slice(0, limit).map(({ product: p }) => {
      const available = stockByProduct.get(p.id) || 0;
      const cleanImages = Array.isArray(p.images) ? p.images.map((u) => String(u || '').trim()).filter(Boolean) : [];
      return {
        ...existingWebsiteAdapter.mapProductForStorefront({ ...p, images: cleanImages }),
        categoryId: p.categoryId,
        subCategory: p.subCategory || '',
        brandId: p.brandId,
        model: p.model || '',
        ram: p.ram || '',
        storage: p.storage || '',
        color: p.color || '',
        specs: p.specs || {},
        tags: p.tags || [],
        description: p.description,
        availableStock: available,
        inStock: available > 0,
      };
    });

    await cacheService.set(cacheKey, related, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, related);
  },

  async getCategories(_req, res) {
    const cacheKey = 'web:categories';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const rows = await getDatabase().findAll('categories', (c) => c.status !== 'inactive');
    await cacheService.set(cacheKey, rows, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, rows);
  },

  async getBrands(_req, res) {
    const cacheKey = 'web:brands';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const rows = await getDatabase().findAll('brands', (b) => b.status !== 'inactive');
    await cacheService.set(cacheKey, rows, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, rows);
  },

  async getHeroSlides(_req, res) {
    const cacheKey = 'web:hero_slides';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const rows = await db.findAll('heroSlides', (s) => s.active !== false);
    rows.sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    await cacheService.set(cacheKey, rows, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, rows);
  },

  async getAllHeroSlides(_req, res) {
    const db = getDatabase();
    const rows = await db.findAll('heroSlides');
    rows.sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    return sendSuccess(res, rows);
  },

  async createHeroSlide(req, res) {
    const db = getDatabase();
    const existing = await db.findAll('heroSlides');
    const created = await db.insert('heroSlides', {
      title: String(req.body.title || '').trim() || `Banner ${existing.length + 1}`,
      imageUrl: String(req.body.imageUrl || '').trim(),
      linkUrl: String(req.body.linkUrl || '').trim(),
      sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : existing.length,
      active: req.body.active !== false,
    });
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, created, 'Hero slide created', 201);
  },

  async updateHeroSlide(req, res) {
    const db = getDatabase();
    const existing = await db.findById('heroSlides', req.params.id);
    if (!existing) throw new NotFoundError('Hero slide not found');
    const patch = {};
    if (req.body.title !== undefined) patch.title = String(req.body.title || '').trim();
    if (req.body.imageUrl !== undefined) patch.imageUrl = String(req.body.imageUrl || '').trim();
    if (req.body.linkUrl !== undefined) patch.linkUrl = String(req.body.linkUrl || '').trim();
    if (req.body.sortOrder !== undefined) patch.sortOrder = Number(req.body.sortOrder) || 0;
    if (req.body.active !== undefined) patch.active = Boolean(req.body.active);
    const updated = await db.update('heroSlides', req.params.id, patch);
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, updated, 'Hero slide updated');
  },

  async deleteHeroSlide(req, res) {
    const db = getDatabase();
    const existing = await db.findById('heroSlides', req.params.id);
    if (!existing) throw new NotFoundError('Hero slide not found');
    await db.delete('heroSlides', req.params.id);
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, { id: req.params.id }, 'Hero slide deleted');
  },

  async getSocialLinks(_req, res) {
    const cacheKey = 'web:social_links';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const rows = await db.findAll('socialLinks', (s) => s.active !== false);
    rows.sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    await cacheService.set(cacheKey, rows, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, rows);
  },

  async getAllSocialLinks(_req, res) {
    const db = getDatabase();
    const rows = await db.findAll('socialLinks');
    rows.sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    return sendSuccess(res, rows);
  },

  async createSocialLink(req, res) {
    const db = getDatabase();
    const existing = await db.findAll('socialLinks');
    const created = await db.insert('socialLinks', {
      platform: String(req.body.platform || 'website').toLowerCase(),
      label: String(req.body.label || '').trim() || 'Link',
      url: String(req.body.url || '').trim(),
      sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : existing.length,
      active: req.body.active !== false,
    });
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, created, 'Social link created', 201);
  },

  async updateSocialLink(req, res) {
    const db = getDatabase();
    const existing = await db.findById('socialLinks', req.params.id);
    if (!existing) throw new NotFoundError('Social link not found');
    const patch = {};
    if (req.body.platform !== undefined) patch.platform = String(req.body.platform || 'website').toLowerCase();
    if (req.body.label !== undefined) patch.label = String(req.body.label || '').trim();
    if (req.body.url !== undefined) patch.url = String(req.body.url || '').trim();
    if (req.body.sortOrder !== undefined) patch.sortOrder = Number(req.body.sortOrder) || 0;
    if (req.body.active !== undefined) patch.active = Boolean(req.body.active);
    const updated = await db.update('socialLinks', req.params.id, patch);
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, updated, 'Social link updated');
  },

  async deleteSocialLink(req, res) {
    const db = getDatabase();
    const existing = await db.findById('socialLinks', req.params.id);
    if (!existing) throw new NotFoundError('Social link not found');
    await db.delete('socialLinks', req.params.id);
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, { id: req.params.id }, 'Social link deleted');
  },

  async getBranding(_req, res) {
    const cacheKey = 'web:branding';
    const cached = await cacheService.get(cacheKey);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const doc = await db.findById('siteBranding', 'default');
    const data = doc || {
      id: 'default',
      siteName: 'COMPUTER STORE',
      subtitle: 'Laptop & PC Store, Phnom Penh',
      logoUrl: '',
      footerText: 'COMPUTER STORE · Phnom Penh, Cambodia (Asia/Phnom_Penh) · USD & KHR',
    };
    await cacheService.set(cacheKey, data, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, data);
  },

  async updateBranding(req, res) {
    const db = getDatabase();
    const existing = await db.findById('siteBranding', 'default');
    const payload = {
      siteName: String(req.body.siteName ?? existing?.siteName ?? 'COMPUTER STORE').trim() || 'COMPUTER STORE',
      subtitle: String(req.body.subtitle ?? existing?.subtitle ?? '').trim(),
      logoUrl: String(req.body.logoUrl ?? existing?.logoUrl ?? '').trim(),
      footerText: String(req.body.footerText ?? existing?.footerText ?? '').trim(),
    };
    const saved = existing
      ? await db.update('siteBranding', 'default', payload)
      : await db.insert('siteBranding', { id: 'default', ...payload });
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, saved, 'Website branding updated');
  },

  async getContact(_req, res) {
    const cacheKey = 'web:contact';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const doc = await db.findById('siteContact', 'default');
    const data = doc || {
      id: 'default',
      phone: '+855 23 888 999',
      email: 'support@computerstore.kh',
      addressEn: 'Phnom Penh, Cambodia',
      addressKm: 'រាជធានីភ្នំពេញ, កម្ពុជា',
      hoursEn: 'Mon – Sun · 8:00 AM – 8:00 PM',
      hoursKm: 'ច័ន្ទ – អាទិត្យ · 8:00 – 20:00',
      mapQuery: 'Phnom Penh, Cambodia',
      mapEmbedUrl: '',
    };
    await cacheService.set(cacheKey, data, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, data);
  },

  async updateContact(req, res) {
    const db = getDatabase();
    const existing = await db.findById('siteContact', 'default');
    const payload = {
      phone: String(req.body.phone ?? existing?.phone ?? '+855 23 888 999').trim(),
      email: String(req.body.email ?? existing?.email ?? '').trim(),
      addressEn: String(req.body.addressEn ?? existing?.addressEn ?? '').trim(),
      addressKm: String(req.body.addressKm ?? existing?.addressKm ?? '').trim(),
      hoursEn: String(req.body.hoursEn ?? existing?.hoursEn ?? '').trim(),
      hoursKm: String(req.body.hoursKm ?? existing?.hoursKm ?? '').trim(),
      mapQuery: String(req.body.mapQuery ?? existing?.mapQuery ?? 'Phnom Penh, Cambodia').trim() || 'Phnom Penh, Cambodia',
      mapEmbedUrl: String(req.body.mapEmbedUrl ?? existing?.mapEmbedUrl ?? '').trim(),
    };
    const saved = existing
      ? await db.update('siteContact', 'default', payload)
      : await db.insert('siteContact', { id: 'default', ...payload });
    await cacheService.invalidatePrefix('web:');
    return sendSuccess(res, saved, 'Contact settings updated');
  },

  async getBranches(_req, res) {
    const cacheKey = 'web:branches';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const branches = (await db.findAll('branches'))
      .filter((b) => b.status !== 'inactive')
      .map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code || '',
        city: b.city || '',
        address: b.address || '',
      }));
    await cacheService.set(cacheKey, branches, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, branches);
  },

  async checkout(req, res) {
    const db = getDatabase();
    const [allBranches, allWarehouses] = await Promise.all([
      db.findAll('branches'),
      db.findAll('warehouses'),
    ]);
    const requestedBranchId = String(req.body.branchId || '').trim();
    const selectedBranch =
      (requestedBranchId && allBranches.find((b) => b.id === requestedBranchId && b.status !== 'inactive')) ||
      allBranches.find((b) => b.id === 'br_pp_hq') ||
      allBranches[0];
    const resolvedBranchId = selectedBranch?.id || 'br_pp_hq';
    const selectedWarehouse =
      allWarehouses.find((w) => w.branchId === resolvedBranchId) ||
      allWarehouses.find((w) => w.id === 'wh_pp_main') ||
      allWarehouses[0];
    const resolvedWarehouseId = selectedWarehouse?.id || 'wh_pp_main';

    const customer = await db.insert('customers', {
      code: `WEB-${Date.now().toString().slice(-6)}`,
      name: req.body.customerName,
      phone: req.body.phone,
      email: '',
      address: req.body.shippingAddress,
      type: 'retail',
      group: 'regular',
      loyaltyPoints: 0,
      creditBalance: 0,
    });
    const order = await createOrderTransaction({
      payload: {
        channel: 'ecommerce',
        customerId: customer.id,
        branchId: resolvedBranchId,
        warehouseId: resolvedWarehouseId,
        items: req.body.items,
        paymentMethod: req.body.paymentMethod,
        couponCode: req.body.couponCode,
        shippingAddress: req.body.shippingAddress,
      },
      userId: 'web_guest',
    });

    if (req.body.paymentMethod === PAYMENT_METHODS.KHQR && Number(order.totalUsd) > 0) {
      const paySettings = await db.findById('paymentSettings', 'default');
      const khqr = await bakongAdapter.generateKhqrPayment({
        orderNumber: order.orderNumber,
        amountUsd: order.totalUsd,
        settings: paySettings,
      });
      const amountKhr = convertUsdToKhr(order.totalUsd, appConfig.khrExchangeRate);
      const payment = await db.insert('payments', {
        orderId: order.id,
        method: PAYMENT_METHODS.KHQR,
        amountUsd: order.totalUsd,
        amountKhr,
        reference: khqr.reference,
        md5: khqr.md5,
        qrPayload: khqr.qrPayload,
        mode: khqr.mode,
        status: PAYMENT_STATUS.PENDING,
      });
      return sendSuccess(
        res,
        {
          ...order,
          khqr: {
            ...khqr,
            paymentId: payment.id,
            amountKhr,
            orderNumber: order.orderNumber,
          },
        },
        'Order placed — scan KHQR to pay',
        201
      );
    }

    return sendSuccess(res, order, 'Order placed successfully', 201);
  },

  async checkPublicKhqr(req, res) {
    const db = getDatabase();
    const md5 = String(req.body.md5 || '').trim();
    const paySettings = await db.findById('paymentSettings', 'default');
    const verification = await bakongAdapter.verifyTransaction({
      reference: md5,
      settings: paySettings,
      strict: true,
    });

    if (verification.verified) {
      const payment = req.body.paymentId
        ? await db.findById('payments', req.body.paymentId)
        : await db.findOne('payments', (p) => p.md5 === md5);
      if (payment && payment.status !== PAYMENT_STATUS.VERIFIED) {
        await db.update('payments', payment.id, {
          status: PAYMENT_STATUS.VERIFIED,
          verifiedAt: verification.verifiedAt || nowIso(),
          verifiedBy: 'bakong_open_api',
          mode: verification.mode,
        });
        const order = await db.findById('orders', payment.orderId);
        if (order) {
          await db.update('orders', order.id, {
            paymentStatus: PAYMENT_STATUS.VERIFIED,
            status: order.status === ORDER_STATUS.PENDING ? ORDER_STATUS.CONFIRMED : order.status,
          });
          await telegramAdapter.sendMessage({
            event: 'payment_confirmed',
            text: `✅ *Website KHQR Paid!*\nOrder: \`${order.orderNumber}\`\nAmount: *$${Number(order.totalUsd).toFixed(2)}*\nRef: \`${payment.reference}\``,
          }).catch(() => null);
        }
      }
    }

    return sendSuccess(res, verification);
  },

  async trackView(req, res) {
    const ua = String(req.headers['user-agent'] || '');
    // Skip automated crawlers/bots for accurate human visitor counts
    if (/bot|crawl|spider|slurp|lighthouse|headless|facebookexternalhit|preview/i.test(ua)) {
      return sendSuccess(res, { recorded: false, reason: 'bot' });
    }

    const db = getDatabase();
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Phnom_Penh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const rawVisitorId = String(req.body?.visitorId || '').trim();
    const fallbackIp = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
    const visitorKey = (rawVisitorId || `${fallbackIp}:${ua}`).slice(0, 128);
    const path = String(req.body?.path || '/').slice(0, 200);

    const existing = await db.findById('siteVisits', today);
    if (!existing) {
      const created = await db.insert('siteVisits', {
        id: today,
        date: today,
        views: 1,
        uniqueVisitors: [visitorKey],
        uniqueCount: 1,
        lastPath: path,
      });
      return sendSuccess(res, {
        recorded: true,
        date: today,
        views: created.views,
        uniqueVisitors: created.uniqueCount,
      });
    }

    const visitors = Array.isArray(existing.uniqueVisitors) ? existing.uniqueVisitors : [];
    const isNewVisitor = !visitors.includes(visitorKey);
    const nextVisitors = isNewVisitor && visitors.length < 50000 ? [...visitors, visitorKey] : visitors;
    const nextUniqueCount = isNewVisitor ? Number(existing.uniqueCount || visitors.length) + 1 : Number(existing.uniqueCount || visitors.length);
    const nextViews = Number(existing.views || 0) + 1;

    await db.update('siteVisits', today, {
      views: nextViews,
      uniqueVisitors: nextVisitors,
      uniqueCount: nextUniqueCount,
      lastPath: path,
    });

    return sendSuccess(res, {
      recorded: true,
      date: today,
      views: nextViews,
      uniqueVisitors: nextUniqueCount,
    });
  },
};
