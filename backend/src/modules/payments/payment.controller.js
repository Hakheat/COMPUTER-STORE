import { getDatabase } from '../../database/index.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { resolveBranchScope } from '../../common/helpers/branch-scope.helper.js';
import { appConfig } from '../../config/app.config.js';
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from '../../common/constants/index.js';
import { ConflictError, NotFoundError } from '../../common/exceptions/app.error.js';
import { convertUsdToKhr, nowIso, paginate, sendSuccess } from '../../common/helpers/response.helper.js';
import { logAudit } from '../../middleware/audit.middleware.js';
import { bakongAdapter } from '../../integrations/bakong/bakong.adapter.js';
import { telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';

export const paymentController = {
  async getSettings(_req, res) {
    const cacheKey = 'payments:settings';
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached);
    }
    const db = getDatabase();
    const doc = await db.findById('paymentSettings', 'default');
    const baseToken = process.env.BAKONG_MERCHANT_TOKEN || '';
    const data = doc || {
      id: 'default',
      khqrEnabled: true,
      khqrAccountId: process.env.BAKONG_ACCOUNT_ID || '',
      khqrMerchantId: process.env.BAKONG_MERCHANT_ID || '',
      khqrMerchantName: process.env.BAKONG_MERCHANT_NAME || 'Electronics Store KH',
      khqrMerchantCity: process.env.BAKONG_MERCHANT_CITY || 'Phnom Penh',
      khqrApiUrl: process.env.BAKONG_API_URL || 'https://api-bakong.nbc.gov.kh',
      khqrMerchantToken: baseToken,
      khqrApiKeys: baseToken ? [{ id: 'key_1', label: 'API Key 1', key: baseToken }] : [],
      khqrWebhookSecret: process.env.BAKONG_WEBHOOK_SECRET || '',
      abaEnabled: false,
      abaMode: 'sandbox',
      abaMerchantId: '',
      abaApiKey: '',
      abaSecretKey: '',
      abaApiUrl: 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase',
      codEnabled: true,
      bankTransferEnabled: true,
    };
    if (!Array.isArray(data.khqrApiKeys)) {
      data.khqrApiKeys = data.khqrMerchantToken
        ? [{ id: 'key_1', label: 'API Key 1', key: data.khqrMerchantToken }]
        : [];
    }
    await cacheService.set(cacheKey, data, 60);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, data);
  },

  async updateSettings(req, res) {
    const db = getDatabase();
    const existing = await db.findById('paymentSettings', 'default');
    const incomingKeys = Array.isArray(req.body.khqrApiKeys)
      ? req.body.khqrApiKeys
          .map((item, idx) => ({
            id: String(item.id || `key_${idx + 1}`),
            label: String(item.label || `API Key ${idx + 1}`).trim(),
            key: String(item.key || '').trim(),
          }))
          .filter((item) => item.key.length > 0)
      : existing?.khqrApiKeys;
    const primaryKey = Array.isArray(incomingKeys)
      ? incomingKeys[0]?.key || ''
      : String(req.body.khqrMerchantToken ?? existing?.khqrMerchantToken ?? '').trim();

    const payload = {
      khqrEnabled: req.body.khqrEnabled ?? existing?.khqrEnabled ?? true,
      khqrAccountId: String(req.body.khqrAccountId ?? existing?.khqrAccountId ?? '').trim(),
      khqrMerchantId: String(req.body.khqrMerchantId ?? existing?.khqrMerchantId ?? '').trim(),
      khqrMerchantName: String(req.body.khqrMerchantName ?? existing?.khqrMerchantName ?? '').trim(),
      khqrMerchantCity: String(req.body.khqrMerchantCity ?? existing?.khqrMerchantCity ?? 'Phnom Penh').trim(),
      khqrApiUrl: String(req.body.khqrApiUrl ?? existing?.khqrApiUrl ?? 'https://api-bakong.nbc.gov.kh').trim(),
      khqrMerchantToken: primaryKey,
      khqrApiKeys: Array.isArray(incomingKeys) ? incomingKeys : [],
      khqrWebhookSecret: String(req.body.khqrWebhookSecret ?? existing?.khqrWebhookSecret ?? '').trim(),
      abaEnabled: req.body.abaEnabled ?? existing?.abaEnabled ?? false,
      abaMode: req.body.abaMode ?? existing?.abaMode ?? 'sandbox',
      abaMerchantId: String(req.body.abaMerchantId ?? existing?.abaMerchantId ?? '').trim(),
      abaApiKey: String(req.body.abaApiKey ?? existing?.abaApiKey ?? '').trim(),
      abaSecretKey: String(req.body.abaSecretKey ?? existing?.abaSecretKey ?? '').trim(),
      abaApiUrl: String(req.body.abaApiUrl ?? existing?.abaApiUrl ?? '').trim(),
      codEnabled: req.body.codEnabled ?? existing?.codEnabled ?? true,
      bankTransferEnabled: req.body.bankTransferEnabled ?? existing?.bankTransferEnabled ?? true,
    };
    const saved = existing
      ? await db.update('paymentSettings', 'default', payload)
      : await db.insert('paymentSettings', { id: 'default', ...payload });
    await cacheService.invalidatePrefix('payments:');
    await logAudit({
      userId: req.user?.id,
      action: 'PAYMENT_SETTINGS_UPDATED',
      module: 'payments',
      entityId: 'default',
    });
    return sendSuccess(res, saved, 'Payment settings saved');
  },

  async list(req, res) {
    const branchScope = resolveBranchScope(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = String(req.query.search || '').trim().toLowerCase();
    const method = String(req.query.method || '').trim();
    const status = String(req.query.status || '').trim();
    const orderId = String(req.query.orderId || '').trim();

    const cacheKey = `payments:list:${JSON.stringify({
      page,
      limit,
      search,
      method,
      status,
      orderId,
      branchScope: branchScope.cacheKey(),
    })}`;
    const cached = await cacheService.get(cacheKey);
    res.setHeader('X-Cache-Mode', cacheService.mode);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return sendSuccess(res, cached.items, 'OK', 200, cached.meta);
    }

    const db = getDatabase();
    const [allPayments, allOrders, allBranches] = await Promise.all([
      db.findAll('payments'),
      db.findAll('orders'),
      db.findAll('branches'),
    ]);
    const activeBranchObj = branchScope.activeBranchId
      ? allBranches.find((b) => b.id === branchScope.activeBranchId)
      : null;
    const isSharedRevenue =
      !branchScope.isSuperAdmin &&
      activeBranchObj?.revenueMode === 'shared';
    const orderBranchMap = new Map(allOrders.map((o) => [o.id, o.branchId]));

    let payments = allPayments.filter((p) => {
      if (isSharedRevenue) return true;
      const bId = orderBranchMap.get(p.orderId);
      if (!bId) return branchScope.isSuperAdmin;
      return branchScope.matches(bId);
    });

    const summary = {
      total: payments.length,
      verifiedVolume: Number(
        payments
          .filter((p) => p.status === 'verified')
          .reduce((s, p) => s + Number(p.amountUsd || 0), 0)
          .toFixed(2)
      ),
      pending: payments.filter((p) => p.status === 'pending').length,
      refunded: payments.filter((p) => p.status === 'refunded').length,
    };

    if (search) {
      payments = payments.filter((p) =>
        `${p.reference} ${p.orderId} ${p.method} ${p.mode || ''}`.toLowerCase().includes(search)
      );
    }
    if (method) payments = payments.filter((p) => p.method === method);
    if (status) payments = payments.filter((p) => p.status === status);
    if (orderId) payments = payments.filter((p) => p.orderId === orderId);
    payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const { items, meta } = paginate(payments, { page, limit });
    const enrichedMeta = { ...meta, summary };
    await cacheService.set(cacheKey, { items, meta: enrichedMeta }, 30);
    res.setHeader('X-Cache', 'MISS');
    return sendSuccess(res, items, 'OK', 200, enrichedMeta);
  },

  async create(req, res) {
    const db = getDatabase();
    const order = await db.findById('orders', req.body.orderId);
    if (!order) throw new NotFoundError('Order not found');

    let khqr = null;
    if (req.body.method === PAYMENT_METHODS.KHQR) {
      const settings = await db.findById('paymentSettings', 'default');
      khqr = await bakongAdapter.generateKhqrPayment({
        orderNumber: order.orderNumber,
        amountUsd: order.totalUsd,
        settings,
      });
    }

    const payment = await db.insert('payments', {
      orderId: order.id,
      method: req.body.method,
      amountUsd: order.totalUsd,
      amountKhr: convertUsdToKhr(order.totalUsd, appConfig.khrExchangeRate),
      reference: khqr?.reference || `PAY-${Date.now().toString().slice(-6)}`,
      md5: khqr?.md5 || null,
      qrPayload: khqr?.qrPayload || null,
      mode: khqr?.mode || 'manual',
      status: PAYMENT_STATUS.PENDING,
    });

    await cacheService.invalidatePrefix('payments:list:');
    return sendSuccess(res, payment, 'Payment initiated', 201);
  },

  async generateKhqr(req, res) {
    const db = getDatabase();
    const settings = await db.findById('paymentSettings', 'default');
    const amountUsd = Number(req.body.amountUsd || 0);
    const orderNumber = String(req.body.orderNumber || `POS-${Date.now().toString().slice(-6)}`);
    const khqr = await bakongAdapter.generateKhqrPayment({
      orderNumber,
      amountUsd,
      settings,
    });
    return sendSuccess(res, {
      ...khqr,
      amountKhr: convertUsdToKhr(amountUsd, appConfig.khrExchangeRate),
      orderNumber,
    });
  },

  async checkKhqr(req, res) {
    const db = getDatabase();
    const settings = await db.findById('paymentSettings', 'default');
    const verification = await bakongAdapter.verifyTransaction({
      reference: String(req.body.md5 || '').trim(),
      settings,
      strict: true,
    });
    return sendSuccess(res, verification);
  },

  async verify(req, res) {
    const db = getDatabase();
    const result = await db.withTransaction(async (txDb) => {
      const payment = await txDb.findById('payments', req.params.id);
      if (!payment) throw new NotFoundError('Payment not found');
      if (payment.status === PAYMENT_STATUS.VERIFIED) {
        throw new ConflictError('Payment has already been verified (duplicate confirmation blocked)');
      }

      const verification =
        payment.method === PAYMENT_METHODS.KHQR
          ? await bakongAdapter.verifyTransaction({ reference: payment.reference })
          : { verified: true, mode: 'manual-staff', verifiedAt: nowIso() };

      if (!verification.verified) return { payment, verified: false, verification };

      const updated = await txDb.update('payments', payment.id, {
        status: PAYMENT_STATUS.VERIFIED,
        verifiedBy: req.user.id,
        verifiedAt: verification.verifiedAt || nowIso(),
        mode: verification.mode,
      });

      const order = await txDb.findById('orders', payment.orderId);
      if (order) {
        await txDb.update('orders', order.id, {
          paymentStatus: PAYMENT_STATUS.VERIFIED,
          status: order.status === ORDER_STATUS.PENDING ? ORDER_STATUS.CONFIRMED : order.status,
        });
      }

      telegramAdapter
        .sendMessage({
          eventType: 'payment_confirmed',
          text: `[Payment Verified] Ref: ${payment.reference} - $${payment.amountUsd.toFixed(2)}`,
        })
        .catch(() => null);

      return { payment: updated, verified: true, verification };
    });

    await Promise.all([
      cacheService.invalidatePrefix('payments:list:'),
      cacheService.invalidatePrefix('orders:'),
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
    ]);
    await logAudit({ req, action: 'payments.verify', module: 'payments', entityId: req.params.id });
    return sendSuccess(res, result, result.verified ? 'Payment verified' : 'Payment not yet confirmed');
  },

  async refund(req, res) {
    const db = getDatabase();
    const updated = await db.withTransaction(async (txDb) => {
      const payment = await txDb.findById('payments', req.params.id);
      if (!payment) throw new NotFoundError('Payment not found');
      if (payment.status !== PAYMENT_STATUS.VERIFIED) {
        throw new ConflictError('Only verified payments can be refunded');
      }
      const refunded = await txDb.update('payments', payment.id, {
        status: PAYMENT_STATUS.REFUNDED,
        refundedBy: req.user.id,
        refundedAt: nowIso(),
      });
      await txDb.update('orders', payment.orderId, {
        paymentStatus: PAYMENT_STATUS.REFUNDED,
        status: ORDER_STATUS.REFUNDED,
      });
      return refunded;
    });
    await Promise.all([
      cacheService.invalidatePrefix('payments:list:'),
      cacheService.invalidatePrefix('orders:'),
      cacheService.invalidatePrefix('dashboard:'),
      cacheService.invalidatePrefix('reports:'),
    ]);
    await logAudit({ req, action: 'payments.refund', module: 'payments', entityId: updated.id });
    return sendSuccess(res, updated, 'Payment refunded');
  },
};
