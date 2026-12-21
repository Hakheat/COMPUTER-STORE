import 'dotenv/config';

export const paymentConfig = {
  bakong: {
    apiUrl: process.env.BAKONG_API_URL || 'https://api-bakong.nbc.gov.kh',
    merchantToken: process.env.BAKONG_MERCHANT_TOKEN || '',
    accountId: process.env.BAKONG_ACCOUNT_ID || '',
    merchantName: process.env.BAKONG_MERCHANT_NAME || 'Electronics Store KH',
    merchantCity: process.env.BAKONG_MERCHANT_CITY || 'Phnom Penh',
    webhookSecret: process.env.BAKONG_WEBHOOK_SECRET || '',
  },
};
