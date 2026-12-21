import 'dotenv/config';

export const telegramConfig = {
  // Bot 1: Group / Channel Notification Bot
  notifyBotToken: process.env.TELEGRAM_NOTIFY_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '',
  botToken: process.env.TELEGRAM_NOTIFY_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '',
  botName: process.env.TELEGRAM_BOT_NAME || 'ElectronicsStoreBot',
  webhookUrl: process.env.TELEGRAM_WEBHOOK_URL || '',
  adminChatIds: (process.env.TELEGRAM_ADMIN_CHAT_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean),
  groupChatId: process.env.TELEGRAM_GROUP_CHAT_ID || '',

  // Bot 2: Customer Shop & Order Bot
  shopBotToken: process.env.TELEGRAM_SHOP_BOT_TOKEN || '',
  shopBotName: process.env.TELEGRAM_SHOP_BOT_NAME || 'ElectroShopOrderBot',
  shopWebhookUrl: process.env.TELEGRAM_SHOP_WEBHOOK_URL || '',
};
