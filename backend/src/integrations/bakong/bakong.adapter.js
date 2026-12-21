import { paymentConfig } from '../../config/payment.config.js';
import { generateId } from '../../common/utils/crypto.util.js';

/**
 * Bakong / KHQR Integration Adapter.
 * Follows strict rule: NEVER trust frontend payment success messages.
 * When BAKONG_MERCHANT_TOKEN is absent, runs in clearly labeled NON-PRODUCTION mock-sandbox mode.
 */
export const bakongAdapter = {
  isConfigured() {
    return Boolean(paymentConfig.bakong.merchantToken && paymentConfig.bakong.accountId);
  },

  async generateKhqrPayment({ orderNumber, amountUsd }) {
    const reference = `KHQR-${orderNumber}-${generateId('tx').slice(-6).toUpperCase()}`;
    if (!this.isConfigured()) {
      return {
        mode: 'mock-sandbox',
        reference,
        qrPayload: `00020101021229mock_bakong_${reference}540${Number(amountUsd).toFixed(2)}`,
        merchantName: paymentConfig.bakong.merchantName,
        note: 'NON-PRODUCTION sandbox KHQR payload. Configure BAKONG_MERCHANT_TOKEN for live KHQR.',
      };
    }
    return {
      mode: 'live-pending-client',
      reference,
      qrPayload: null,
      merchantName: paymentConfig.bakong.merchantName,
    };
  },

  async verifyTransaction({ reference }) {
    if (!this.isConfigured()) {
      return {
        verified: true,
        mode: 'mock-sandbox',
        reference,
        verifiedAt: new Date().toISOString(),
        note: 'Simulated backend verification (non-production sandbox mode).',
      };
    }
    const response = await fetch(`${paymentConfig.bakong.apiUrl}/v1/check_transaction_by_md5`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${paymentConfig.bakong.merchantToken}`,
      },
      body: JSON.stringify({ md5: reference }),
    });
    if (!response.ok) {
      return { verified: false, mode: 'live', reference, statusCode: response.status };
    }
    const body = await response.json();
    return {
      verified: body?.responseCode === 0,
      mode: 'live',
      reference,
      raw: body,
      verifiedAt: new Date().toISOString(),
    };
  },
};
