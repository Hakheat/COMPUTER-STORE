import { getDatabase } from '../../database/index.js';
import { ConflictError } from '../../common/exceptions/app.error.js';
import { sendSuccess } from '../../common/helpers/response.helper.js';
import { resolveToken, telegramAdapter } from '../../integrations/telegram/telegram.adapter.js';
import { getShopBotPollingStatus } from '../../integrations/telegram/telegram-shop.bot.js';
import { createOrderTransaction } from '../orders/order.routes.js';

function sanitizeConfig(cfg) {
  if (!cfg) return {};
  const { botToken: _secret, ...safe } = cfg;
  return safe;
}

async function getOrCreateShopConfig(db) {
  let cfg = await db.findById('telegramConfig', 'shop_bot');
  if (!cfg) {
    cfg = await db.insert('telegramConfig', {
      id: 'shop_bot',
      botName: 'ElectroShopOrderBot',
      webhookUrl: '',
      welcomeMessage: 'Welcome! Browse our electronics catalog and place your order right here.',
      allowCod: true,
      allowKhqr: true,
      enabled: true,
    });
  }
  return cfg;
}

export const telegramController = {
  // --- Bot 1: Notify Bot ---
  async getNotifyConfig(_req, res) {
    const cfg = await getDatabase().findById('telegramConfig', 'default');
    const tokenStatus = await telegramAdapter.getTokenStatus('notify');
    return sendSuccess(res, { ...sanitizeConfig(cfg), ...tokenStatus });
  },

  async updateNotifyConfig(req, res) {
    const db = getDatabase();
    const patch = { ...req.body };
    if (patch.botToken === '') delete patch.botToken;
    if (patch.botToken) {
      const otherToken = await resolveToken('shop');
      if (otherToken && otherToken === patch.botToken.trim()) {
        throw new ConflictError('Notify Bot and Shop Bot must use separate API tokens from @BotFather.');
      }
      patch.botToken = patch.botToken.trim();
    }
    const updated = await db.update('telegramConfig', 'default', patch);
    const tokenStatus = await telegramAdapter.getTokenStatus('notify');
    return sendSuccess(res, { ...sanitizeConfig(updated), ...tokenStatus }, 'Notification bot settings updated');
  },

  async verifyNotifyToken(req, res) {
    const result = await telegramAdapter.verifyToken('notify', req.body?.botToken || null);
    return sendSuccess(res, result, result.ok ? 'Notify Bot token verified' : result.message);
  },

  async listLogs(_req, res) {
    const logs = await getDatabase().findAll('telegramLogs');
    logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return sendSuccess(res, logs);
  },

  async sendTestMessage(req, res) {
    const title = String(req.body.title || '').trim();
    const messageText = String(req.body.text || 'Test notification from Electronics Platform API').trim();
    const fullText = title ? `*${title}*\n\n${messageText}` : messageText;
    const mediaUrl = req.body.mediaUrl || null;
    const chatId = req.body.chatId || undefined;

    if (mediaUrl && String(mediaUrl).startsWith('http')) {
      const db = getDatabase();
      const cfg = await db.findById('telegramConfig', 'default');
      const targetChatId = chatId || cfg?.groupChatId || 'mock-admin-chat';
      const photoRes = await telegramAdapter.callApi('notify', 'sendPhoto', {
        chat_id: targetChatId,
        photo: mediaUrl,
        caption: fullText,
        parse_mode: 'Markdown',
      });
      if (photoRes?.ok) {
        const log = await db.insert('telegramLogs', {
          botType: 'notify',
          eventType: 'broadcast_photo',
          chatId: targetChatId,
          text: fullText,
          mediaUrl,
          status: 'sent',
          mode: 'live',
        });
        return sendSuccess(res, { sent: true, mode: 'live', log }, 'Broadcast photo sent');
      }
    }

    const result = await telegramAdapter.sendMessage({
      botType: 'notify',
      chatId,
      eventType: title ? 'broadcast' : 'test',
      text: title ? `${title}\n\n${messageText}` : messageText,
    });
    return sendSuccess(res, result, 'Broadcast sent');
  },

  async listSchedules(_req, res) {
    const items = await getDatabase().findAll('telegramSchedules');
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return sendSuccess(res, items);
  },

  async createSchedule(req, res) {
    const created = await getDatabase().insert('telegramSchedules', {
      title: String(req.body.title || '').trim(),
      text: String(req.body.text || '').trim(),
      scheduledAt: req.body.scheduledAt || null,
      intervalDelay: Number(req.body.intervalDelay || 3),
      mediaUrl: req.body.mediaUrl || null,
      mediaName: req.body.mediaName || null,
      status: 'scheduled',
      createdBy: req.user?.id || 'system',
    });
    return sendSuccess(res, created, 'Broadcast schedule saved', 201);
  },

  async deleteSchedule(req, res) {
    await getDatabase().delete('telegramSchedules', req.params.id);
    return sendSuccess(res, { id: req.params.id }, 'Schedule deleted');
  },

  // --- Bot 2: Shop Bot ---
  async getShopConfig(_req, res) {
    const cfg = await getOrCreateShopConfig(getDatabase());
    const tokenStatus = await telegramAdapter.getTokenStatus('shop');
    return sendSuccess(res, {
      ...sanitizeConfig(cfg),
      ...tokenStatus,
      polling: getShopBotPollingStatus(),
    });
  },

  async updateShopConfig(req, res) {
    const db = getDatabase();
    await getOrCreateShopConfig(db);
    const patch = { ...req.body };
    if (patch.botToken === '') delete patch.botToken;
    if (patch.botToken) {
      const otherToken = await resolveToken('notify');
      if (otherToken && otherToken === patch.botToken.trim()) {
        throw new ConflictError('Shop Bot and Notify Bot must use separate API tokens from @BotFather.');
      }
      patch.botToken = patch.botToken.trim();
    }
    const updated = await db.update('telegramConfig', 'shop_bot', patch);
    const tokenStatus = await telegramAdapter.getTokenStatus('shop');
    return sendSuccess(res, { ...sanitizeConfig(updated), ...tokenStatus }, 'Shop bot settings updated');
  },

  async verifyShopToken(req, res) {
    const result = await telegramAdapter.verifyToken('shop', req.body?.botToken || null);
    return sendSuccess(res, result, result.ok ? 'Shop Bot token verified' : result.message);
  },

  async listShopProducts(_req, res) {
    const db = getDatabase();
    const [products, inventory] = await Promise.all([
      db.findAll('products', (p) => p.status === 'active'),
      db.findAll('inventory'),
    ]);
    const list = products.map((p) => {
      const availableStock = inventory
        .filter((i) => i.productId === p.id)
        .reduce((s, row) => s + Math.max(0, row.quantity - row.reservedQuantity), 0);
      return { id: p.id, sku: p.sku, name: p.name, nameKm: p.nameKm, price: p.discountPrice ?? p.sellingPrice, image: p.images?.[0] || null, availableStock };
    });
    return sendSuccess(res, list);
  },

  async simulateShopOrder(req, res) {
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
      code: `TG-${Date.now().toString().slice(-6)}`,
      name: req.body.customerName,
      phone: req.body.phone,
      email: '',
      address: req.body.shippingAddress,
      type: 'retail',
      group: 'telegram',
      loyaltyPoints: 0,
      creditBalance: 0,
    });
    const order = await createOrderTransaction({
      payload: {
        channel: 'telegram',
        customerId: customer.id,
        branchId: resolvedBranchId,
        warehouseId: resolvedWarehouseId,
        items: req.body.items,
        paymentMethod: req.body.paymentMethod,
        shippingAddress: req.body.shippingAddress,
        notes: 'Ordered via Telegram Shop Bot',
      },
      userId: req.user.id,
    });
    return sendSuccess(res, order, 'Telegram Bot order created', 201);
  },
};
