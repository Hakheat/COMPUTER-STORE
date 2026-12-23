import { telegramConfig } from '../../config/telegram.config.js';
import { getDatabase } from '../../database/index.js';

/**
 * Telegram Bot Integration Adapter.
 * Supports two separate bot tokens (Notify Bot & Shop Bot), kept strictly on the backend.
 * Never exposes full tokens in API responses or logs.
 */
export function maskToken(token) {
  if (!token || typeof token !== 'string' || token.length < 10) return null;
  return `${token.slice(0, 6)}...${token.slice(-4)}`;
}

export async function resolveToken(botType = 'notify') {
  const db = getDatabase();
  const docId = botType === 'shop' ? 'shop_bot' : 'default';
  const cfg = await db.findById('telegramConfig', docId);
  if (cfg?.botToken) return cfg.botToken;
  return botType === 'shop' ? telegramConfig.shopBotToken : telegramConfig.notifyBotToken;
}

export const telegramAdapter = {
  isConfigured() {
    return Boolean(telegramConfig.notifyBotToken);
  },

  async isBotConfigured(botType = 'notify') {
    return Boolean(await resolveToken(botType));
  },

  async callApi(botType, method, payload = {}) {
    const token = await resolveToken(botType);
    if (!token) return { ok: false, description: 'Bot token not configured' };
    const url = `https://api.telegram.org/bot${token}/${method}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    return res.json();
  },

  async getTokenStatus(botType = 'notify') {
    const token = await resolveToken(botType);
    return {
      tokenConfigured: Boolean(token),
      tokenPreview: maskToken(token),
      mode: token ? 'live' : 'mock-non-production',
    };
  },

  async verifyToken(botType = 'notify', overrideToken = null) {
    const token = (overrideToken && String(overrideToken).trim()) || (await resolveToken(botType));
    if (!token) {
      return {
        ok: false,
        mode: 'mock-non-production',
        message: 'No API token configured for this bot yet.',
      };
    }
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
        signal: AbortSignal.timeout(4000),
      });
      const data = await res.json();
      if (!data.ok) {
        return { ok: false, mode: 'live', message: data.description || 'Invalid Telegram Bot Token' };
      }
      return {
        ok: true,
        mode: 'live',
        bot: {
          id: data.result.id,
          username: data.result.username,
          firstName: data.result.first_name,
        },
      };
    } catch (err) {
      return { ok: false, mode: 'live', message: err.message };
    }
  },

  async sendMessage({ chatId, text, eventType = 'general', botType = 'notify' }) {
    const db = getDatabase();
    const token = await resolveToken(botType);
    const cfg = await db.findById('telegramConfig', botType === 'shop' ? 'shop_bot' : 'default');
    const targetChatId =
      chatId ||
      cfg?.groupChatId ||
      telegramConfig.groupChatId ||
      telegramConfig.adminChatIds[0] ||
      'mock-admin-chat';

    if (!token) {
      const log = await db.insert('telegramLogs', {
        botType,
        eventType,
        chatId: targetChatId,
        text,
        status: 'logged-mock',
        mode: 'mock-non-production',
      });
      return { sent: true, mode: 'mock-non-production', log };
    }

    try {
      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: targetChatId, text }),
        signal: AbortSignal.timeout(4000),
      });
      const data = await res.json();
      const log = await db.insert('telegramLogs', {
        botType,
        eventType,
        chatId: targetChatId,
        text,
        status: data.ok ? 'sent' : 'failed',
        error: data.ok ? undefined : data.description,
        mode: 'live',
      });
      return { sent: Boolean(data.ok), mode: 'live', log };
    } catch (err) {
      const log = await db.insert('telegramLogs', {
        botType,
        eventType,
        chatId: targetChatId,
        text,
        status: 'failed',
        error: err.message,
        mode: 'live',
      });
      return { sent: false, mode: 'live', log };
    }
  },

  async sendPhoto({ chatId, photoUrl, caption = '', eventType = 'general', botType = 'notify' }) {
    const db = getDatabase();
    const token = await resolveToken(botType);
    const cfg = await db.findById('telegramConfig', botType === 'shop' ? 'shop_bot' : 'default');
    const targetChatId =
      chatId ||
      cfg?.groupChatId ||
      telegramConfig.groupChatId ||
      telegramConfig.adminChatIds[0] ||
      'mock-admin-chat';

    if (!photoUrl || !String(photoUrl).startsWith('http')) {
      return this.sendMessage({ chatId: targetChatId, text: caption, eventType, botType });
    }

    if (!token) {
      const log = await db.insert('telegramLogs', {
        botType,
        eventType,
        chatId: targetChatId,
        text: caption,
        photoUrl,
        status: 'logged-mock',
        mode: 'mock-non-production',
      });
      return { sent: true, mode: 'mock-non-production', log };
    }

    try {
      const url = `https://api.telegram.org/bot${token}/sendPhoto`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          photo: photoUrl,
          caption: String(caption).slice(0, 1024),
        }),
        signal: AbortSignal.timeout(5000),
      });
      const data = await res.json();
      if (!data.ok) {
        return this.sendMessage({ chatId: targetChatId, text: caption, eventType, botType });
      }
      const log = await db.insert('telegramLogs', {
        botType,
        eventType,
        chatId: targetChatId,
        text: caption,
        photoUrl,
        status: 'sent',
        mode: 'live',
      });
      return { sent: true, mode: 'live', log };
    } catch {
      return this.sendMessage({ chatId: targetChatId, text: caption, eventType, botType });
    }
  },
};
