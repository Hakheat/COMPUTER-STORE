import { getDatabase } from '../../database/index.js';
import { appConfig } from '../../config/app.config.js';
import { convertUsdToKhr } from '../../common/helpers/response.helper.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { PAYMENT_METHODS } from '../../common/constants/index.js';
import { createOrderTransaction } from '../../modules/orders/order.routes.js';
import { resolveToken, telegramAdapter } from './telegram.adapter.js';

let running = false;
let pollTimer = null;
let offset = 0;
let lastStatus = { running: false, startedAt: null, lastPollAt: null, lastError: null, updatesHandled: 0, photoCacheHits: 0 };

// Telegram CDN file_id cache keyed by source image URL (instant photo delivery!)
const photoFileIdCache = new Map();

function fmtPrice(usd) {
  const khr = convertUsdToKhr(usd, appConfig.khrExchangeRate);
  return `$${Number(usd).toFixed(2)} (~${khr.toLocaleString()} ៛)`;
}

async function getShopSettings() {
  const cacheKey = 'bot:shop_cfg';
  const cached = await cacheService.get(cacheKey);
  if (cached) return cached;

  const db = getDatabase();
  const cfg = (await db.findById('telegramConfig', 'shop_bot')) || {
    enabled: true,
    allowKhqr: true,
    allowCod: true,
    welcomeMessage: 'Welcome! Browse our electronics catalog and place your order right here.',
  };
  await cacheService.set(cacheKey, cfg, 60);
  return cfg;
}

async function getCachedCatalog() {
  const cacheKey = 'bot:products';
  const cached = await cacheService.get(cacheKey);
  if (cached) return cached;

  const db = getDatabase();
  const [products, inventory] = await Promise.all([
    db.findAll('products', (p) => p.status === 'active'),
    db.findAll('inventory'),
  ]);

  const stockByProduct = new Map();
  for (const row of inventory) {
    const avail = Math.max(0, Number(row.quantity || 0) - Number(row.reservedQuantity || 0));
    stockByProduct.set(row.productId, (stockByProduct.get(row.productId) || 0) + avail);
  }

  const catalog = products.map((p) => ({
    ...p,
    availableStock: stockByProduct.get(p.id) || 0,
    effectivePrice: p.discountPrice ?? p.sellingPrice,
  }));

  await cacheService.set(cacheKey, catalog, 30);
  return catalog;
}

async function sendMainMenu(chatId, cfg) {
  const text = [
    `🛍 *ElectroERP Computer Store*`,
    '',
    cfg.welcomeMessage || 'Browse all products and place your order directly in Telegram!',
    '',
    'Choose an option below:',
  ].join('\n');

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '🛒 Browse All Products', callback_data: 'menu:products' }],
        [{ text: '📦 My Orders', callback_data: 'menu:orders' }],
      ],
    },
  });
}

async function sendProductList(chatId) {
  const products = await getCachedCatalog();

  if (!products.length) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: 'No active products are available right now.',
    });
    return;
  }

  const lines = ['*Available Products:*', 'Tap a product below to view details & order:'];
  const buttons = [];

  for (const p of products.slice(0, 20)) {
    const statusLabel = p.availableStock > 0 ? `In stock: ${p.availableStock}` : 'Out of stock';
    lines.push(`• *${p.name}* — $${Number(p.effectivePrice).toFixed(2)} (${statusLabel})`);
    buttons.push([
      {
        text: `${p.name} · $${Number(p.effectivePrice).toFixed(0)}${p.availableStock > 0 ? '' : ' (Out)'}`,
        callback_data: `prod:${p.id}`,
      },
    ]);
  }

  buttons.push([{ text: '⬅️ Back to Menu', callback_data: 'menu:home' }]);

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: buttons },
  });
}

async function sendProductDetail(chatId, productId) {
  const catalog = await getCachedCatalog();
  const product = catalog.find((p) => p.id === productId);
  if (!product) {
    await telegramAdapter.callApi('shop', 'sendMessage', { chat_id: chatId, text: 'Product not found.' });
    return;
  }

  const cfg = await getShopSettings();
  const stock = product.availableStock;
  const caption = [
    `*${product.name}*`,
    product.nameKm ? `${product.nameKm}` : null,
    `SKU: \`${product.sku}\``,
    `Price: *${fmtPrice(product.effectivePrice)}*`,
    `Stock: ${stock > 0 ? `${stock} available` : 'Out of stock'}`,
    product.warrantyMonths ? `Warranty: ${product.warrantyMonths} months` : null,
    product.description ? `\n${product.description}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const keyboard = [];
  if (stock > 0) {
    const orderRow = [];
    if (cfg.allowKhqr !== false) {
      orderRow.push({ text: '💳 Order (KHQR)', callback_data: `buy:${product.id}:${PAYMENT_METHODS.KHQR}` });
    }
    if (cfg.allowCod !== false) {
      orderRow.push({ text: '💵 Order (COD)', callback_data: `buy:${product.id}:${PAYMENT_METHODS.COD}` });
    }
    if (orderRow.length) keyboard.push(orderRow);
  }
  keyboard.push([{ text: '⬅️ All Products', callback_data: 'menu:products' }]);

  const imgUrl = product.images?.[0];
  if (imgUrl && imgUrl.startsWith('http')) {
    const cachedFileId = photoFileIdCache.get(imgUrl);
    if (cachedFileId) {
      lastStatus.photoCacheHits += 1;
      const fastRes = await telegramAdapter.callApi('shop', 'sendPhoto', {
        chat_id: chatId,
        photo: cachedFileId,
        caption,
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard },
      });
      if (fastRes?.ok) return;
      photoFileIdCache.delete(imgUrl);
    }

    const photoRes = await telegramAdapter.callApi('shop', 'sendPhoto', {
      chat_id: chatId,
      photo: imgUrl,
      caption,
      parse_mode: 'Markdown',
      reply_markup: { inline_keyboard: keyboard },
    });
    if (photoRes?.ok) {
      const photos = photoRes.result?.photo;
      const best = Array.isArray(photos) ? photos[photos.length - 1] : null;
      if (best?.file_id) photoFileIdCache.set(imgUrl, best.file_id);
      return;
    }
  }

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: caption,
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: keyboard },
  });
}

async function placeTelegramOrder({ chatId, fromUser, productId, paymentMethod }) {
  const db = getDatabase();
  const tgCode = `TG-${fromUser.id}`;
  let customer = await db.findOne('customers', (c) => c.code === tgCode);
  const fullName = [fromUser.first_name, fromUser.last_name].filter(Boolean).join(' ') || fromUser.username || 'Telegram Buyer';

  if (!customer) {
    customer = await db.insert('customers', {
      code: tgCode,
      name: fullName,
      phone: fromUser.username ? `@${fromUser.username}` : '',
      email: '',
      address: 'Ordered via Telegram Bot',
      type: 'retail',
      group: 'telegram',
      loyaltyPoints: 0,
      creditBalance: 0,
    });
  }

  try {
    const order = await createOrderTransaction({
      payload: {
        channel: 'telegram',
        customerId: customer.id,
        branchId: 'br_pp_hq',
        warehouseId: 'wh_pp_main',
        items: [{ productId, quantity: 1 }],
        paymentMethod,
        shippingAddress: `Telegram User: ${fullName}${fromUser.username ? ` (@${fromUser.username})` : ''}`,
        notes: 'Ordered directly via Telegram Shop Bot',
      },
      userId: `tg_${fromUser.id}`,
    });

    const methodLabel = paymentMethod === PAYMENT_METHODS.KHQR ? 'KHQR / Bakong' : 'Cash on Delivery';
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: [
        `✅ *Order Confirmed!*`,
        `Order #: \`${order.orderNumber}\``,
        `Total: *${fmtPrice(order.totalUsd)}*`,
        `Payment: ${methodLabel}`,
        `Status: ${order.status}`,
        '',
        'Thank you for shopping with us! Our team will contact you shortly.',
      ].join('\n'),
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '📦 My Orders', callback_data: 'menu:orders' }],
          [{ text: '🛒 Continue Shopping', callback_data: 'menu:products' }],
        ],
      },
    });
  } catch (err) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: `⚠️ Could not place order: ${err.message}`,
    });
  }
}

async function sendMyOrders(chatId, fromUser) {
  const db = getDatabase();
  const tgCode = `TG-${fromUser.id}`;
  const customer = await db.findOne('customers', (c) => c.code === tgCode);
  if (!customer) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: 'You have no orders yet.',
      reply_markup: { inline_keyboard: [[{ text: '🛒 Browse Products', callback_data: 'menu:products' }]] },
    });
    return;
  }

  const orders = await db.findAll('orders', (o) => o.customerId === customer.id);
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (!orders.length) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: 'You have no orders yet.',
      reply_markup: { inline_keyboard: [[{ text: '🛒 Browse Products', callback_data: 'menu:products' }]] },
    });
    return;
  }

  const lines = ['*Your Recent Orders:*', ''];
  for (const o of orders.slice(0, 5)) {
    lines.push(`• \`${o.orderNumber}\` — $${Number(o.totalUsd).toFixed(2)} (${o.status})`);
  }

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'Markdown',
    reply_markup: { inline_keyboard: [[{ text: '⬅️ Back to Menu', callback_data: 'menu:home' }]] },
  });
}

async function handleUpdate(update) {
  if (update.message) {
    const chat = update.message.chat;
    if (chat?.type !== 'private') return;
    const rawText = String(update.message.text || '').trim();
    if (!rawText.startsWith('/')) return;

    const text = rawText.split(/\s+/)[0].split('@')[0].toLowerCase();
    const cfg = await getShopSettings();
    if (cfg.enabled === false) return;

    if (text === '/shop' || text === '/products') {
      await sendProductList(chat.id);
    } else if (text === '/myorders' || text === '/orders') {
      await sendMyOrders(chat.id, update.message.from);
    } else if (text === '/start' || text === '/help') {
      await sendMainMenu(chat.id, cfg);
    }
    return;
  }

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message?.chat?.id;
    const data = String(cq.data || '');

    // Dismiss Telegram button spinner immediately in parallel
    const ackPromise = telegramAdapter.callApi('shop', 'answerCallbackQuery', { callback_query_id: cq.id }).catch(() => null);
    const cfg = await getShopSettings();
    if (!chatId || cfg.enabled === false) {
      await ackPromise;
      return;
    }

    if (data === 'menu:home') {
      await Promise.all([ackPromise, sendMainMenu(chatId, cfg)]);
    } else if (data === 'menu:products') {
      await Promise.all([ackPromise, sendProductList(chatId)]);
    } else if (data === 'menu:orders') {
      await Promise.all([ackPromise, sendMyOrders(chatId, cq.from)]);
    } else if (data.startsWith('prod:')) {
      await Promise.all([ackPromise, sendProductDetail(chatId, data.slice(5))]);
    } else if (data.startsWith('buy:')) {
      const [, productId, paymentMethod] = data.split(':');
      await Promise.all([ackPromise, placeTelegramOrder({ chatId, fromUser: cq.from, productId, paymentMethod })]);
    } else {
      await ackPromise;
    }
  }
}

async function pollLoop() {
  if (!running) return;
  try {
    const [shopToken, notifyToken, cfg] = await Promise.all([
      resolveToken('shop'),
      resolveToken('notify'),
      getShopSettings(),
    ]);

    if (!shopToken || cfg.enabled === false) {
      lastStatus = { ...lastStatus, lastPollAt: new Date().toISOString(), lastError: null };
      pollTimer = setTimeout(pollLoop, 5000);
      return;
    }

    if (notifyToken && shopToken === notifyToken) {
      lastStatus = {
        ...lastStatus,
        lastPollAt: new Date().toISOString(),
        lastError: 'Shop Bot token matches Notify Bot token. Please set a separate token for @computer01_bot in Settings -> Shop Bot.',
      };
      pollTimer = setTimeout(pollLoop, 5000);
      return;
    }

    const res = await telegramAdapter.callApi('shop', 'getUpdates', {
      offset,
      timeout: 25,
      allowed_updates: ['message', 'callback_query'],
    });

    lastStatus.lastPollAt = new Date().toISOString();
    lastStatus.lastError = null;

    if (res?.ok && Array.isArray(res.result)) {
      for (const update of res.result) {
        offset = Math.max(offset, update.update_id + 1);
        await handleUpdate(update);
        lastStatus.updatesHandled += 1;
      }
    } else if (res && !res.ok) {
      lastStatus.lastError = res.description || 'getUpdates failed';
    }
  } catch (err) {
    lastStatus.lastError = err.message;
  }

  if (running) {
    pollTimer = setTimeout(pollLoop, 250);
  }
}

export function startShopBotPolling() {
  if (running) return;
  running = true;
  lastStatus = { running: true, startedAt: new Date().toISOString(), lastPollAt: null, lastError: null, updatesHandled: 0, photoCacheHits: 0 };
  // Warm up catalog cache on boot for instant first response
  getCachedCatalog().catch(() => null);
  console.log('[telegram-shop-bot] Fast cached live polling started.');
  pollLoop();
}

export function stopShopBotPolling() {
  running = false;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  lastStatus = { ...lastStatus, running: false };
}

export function getShopBotPollingStatus() {
  return { ...lastStatus, cachedPhotos: photoFileIdCache.size };
}
