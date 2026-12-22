import { createRequire } from 'node:module';
import { paymentConfig } from '../../config/payment.config.js';
import { generateId } from '../../common/utils/crypto.util.js';

const require = createRequire(import.meta.url);
const { BakongKHQR, khqrData, MerchantInfo, IndividualInfo } = require('bakong-khqr');

const EXPIRY_MS = 5 * 60 * 1000; // 5 minutes (matches POS countdown timer)

function sanitizeAscii(str, maxLen, fallback) {
  const cleaned = String(str || '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

/**
 * Generate a 100% NBC-spec compliant dynamic KHQR payload using the official `bakong-khqr` SDK.
 * Includes mandatory Tag 99 creation/expiration timestamps for Dynamic QR (01=12).
 */
export function buildOfficialKhqr({
  accountId = '',
  merchantId = '',
  acquiringBank = '',
  merchantName = 'COMPUTER STORE',
  merchantCity = 'PHNOM PENH',
  mcc = '5999',
  amountUsd = 0,
  billNumber = '',
}) {
  const cleanAccount = String(accountId || '').trim() || 'abaakhppxxx@abaa';
  const cleanName = sanitizeAscii(merchantName, 25, 'COMPUTER STORE');
  const cleanCity = sanitizeAscii(merchantCity, 15, 'PHNOM PENH');
  const cleanMcc = sanitizeAscii(mcc, 4, '5999');
  const cleanMerchantId = String(merchantId || '').trim();
  const cleanBank = sanitizeAscii(acquiringBank, 32, '');
  const cleanBill = sanitizeAscii(billNumber, 25, '');
  const numericAmount = Number(Number(amountUsd || 0).toFixed(2));
  const expirationTimestamp = Date.now() + EXPIRY_MS;

  const khqr = new BakongKHQR();
  const optionalData = {
    currency: khqrData.currency.usd,
    amount: numericAmount > 0 ? numericAmount : undefined,
    billNumber: cleanBill || undefined,
    storeLabel: 'COMPUTER STORE',
    terminalLabel: 'POS-1',
    merchantCategoryCode: cleanMcc,
    expirationTimestamp: numericAmount > 0 ? expirationTimestamp : undefined,
  };

  const info =
    cleanMerchantId && cleanBank
      ? new MerchantInfo(cleanAccount, cleanName, cleanCity, cleanMerchantId, cleanBank, optionalData)
      : new IndividualInfo(cleanAccount, cleanName, cleanCity, {
          ...optionalData,
          acquiringBank: cleanBank || undefined,
        });

  const result =
    cleanMerchantId && cleanBank
      ? khqr.generateMerchant(info)
      : khqr.generateIndividual(info);

  if (result?.status?.code !== 0 || !result?.data?.qr) {
    throw new Error(result?.status?.message || 'Failed to generate valid KHQR payload');
  }

  const verified = BakongKHQR.verify(result.data.qr);
  if (!verified?.isValid) {
    throw new Error('Generated KHQR failed official Bakong verification');
  }

  return {
    qrPayload: result.data.qr,
    md5: result.data.md5,
    expiresAt: new Date(expirationTimestamp).toISOString(),
  };
}

/**
 * Bakong / KHQR Integration Adapter.
 * Uses the official NBC `bakong-khqr` SDK for QR generation + live settings from Supabase.
 */
export const bakongAdapter = {
  isConfigured(settings = null) {
    const tokens = Array.isArray(settings?.khqrApiKeys)
      ? settings.khqrApiKeys.map((k) => k?.key).filter(Boolean)
      : [];
    const token = tokens[0] || settings?.khqrMerchantToken || paymentConfig.bakong.merchantToken;
    const account = settings?.khqrAccountId || settings?.khqrMerchantId || paymentConfig.bakong.accountId;
    return Boolean(token && account);
  },

  verifyPayload(qrPayload) {
    try {
      return Boolean(BakongKHQR.verify(String(qrPayload || ''))?.isValid);
    } catch {
      return false;
    }
  },

  async generateKhqrPayment({ orderNumber, amountUsd, settings = null }) {
    const reference = `KHQR-${orderNumber}-${generateId('tx').slice(-6).toUpperCase()}`;
    const merchantName = settings?.khqrMerchantName || paymentConfig.bakong.merchantName || 'COMPUTER STORE';
    const merchantId = settings?.khqrMerchantId || '';
    const accountId = settings?.khqrAccountId || paymentConfig.bakong.accountId || '';
    const acquiringBank = settings?.khqrAcquiringBank || '';
    const merchantCity = settings?.khqrMerchantCity || paymentConfig.bakong.merchantCity || 'PHNOM PENH';
    const mcc = settings?.khqrMcc || '5999';

    const { qrPayload, md5, expiresAt } = buildOfficialKhqr({
      accountId,
      merchantId,
      acquiringBank,
      merchantName,
      merchantCity,
      mcc,
      amountUsd: Number(amountUsd || 0),
      billNumber: orderNumber || reference,
    });

    const tokens = Array.isArray(settings?.khqrApiKeys)
      ? settings.khqrApiKeys.map((k) => String(k?.key || '').trim()).filter(Boolean)
      : [];
    const hasToken = Boolean(tokens.length > 0 || settings?.khqrMerchantToken || paymentConfig.bakong.merchantToken);

    return {
      mode: hasToken ? 'live' : 'mock-sandbox',
      hasToken,
      hasAccountId: Boolean(accountId),
      isValidKhqr: true,
      reference,
      md5,
      qrPayload,
      expiresAt,
      amountUsd: Number(Number(amountUsd || 0).toFixed(2)),
      merchantName,
      merchantId,
      accountId,
      merchantCity,
    };
  },

  async verifyTransaction({ reference, settings = null, strict = false }) {
    const tokens = Array.isArray(settings?.khqrApiKeys)
      ? settings.khqrApiKeys.map((k) => String(k?.key || '').trim()).filter(Boolean)
      : [];
    if (!tokens.length && (settings?.khqrMerchantToken || paymentConfig.bakong.merchantToken)) {
      tokens.push(String(settings?.khqrMerchantToken || paymentConfig.bakong.merchantToken).trim());
    }
    const apiUrl = (settings?.khqrApiUrl || paymentConfig.bakong.apiUrl || 'https://api-bakong.nbc.gov.kh').replace(/\/$/, '');

    if (!tokens.length) {
      if (strict) {
        return {
          verified: false,
          mode: 'no-token',
          reference,
          message: 'No Bakong API key configured. Confirm payment manually after checking your bank app.',
        };
      }
      return {
        verified: true,
        mode: 'mock-sandbox',
        reference,
        verifiedAt: new Date().toISOString(),
        note: 'Simulated backend verification (non-production sandbox mode).',
      };
    }

    let lastError = null;
    for (const token of tokens) {
      try {
        const response = await fetch(`${apiUrl}/v1/check_transaction_by_md5`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ md5: reference }),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) {
          lastError = `HTTP ${response.status}`;
          continue;
        }
        const body = await response.json();
        return {
          verified: body?.responseCode === 0,
          mode: 'live',
          reference,
          raw: body,
          verifiedAt: new Date().toISOString(),
        };
      } catch (err) {
        lastError = err.message;
      }
    }

    return {
      verified: false,
      mode: 'live-error',
      reference,
      message: lastError || 'Unable to verify with Bakong Open API',
    };
  },
};
