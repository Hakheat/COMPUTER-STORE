import { getDatabase } from '../../database/index.js';
import { appConfig } from '../../config/app.config.js';
import { convertUsdToKhr, nowIso } from '../../common/helpers/response.helper.js';
import { cacheService } from '../../common/cache/cache.service.js';
import { ORDER_STATUS, PAYMENT_METHODS, PAYMENT_STATUS } from '../../common/constants/index.js';
import { bakongAdapter } from '../bakong/bakong.adapter.js';
import { renderKhqrPosterPng } from '../bakong/khqr-poster.js';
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
    effectivePrice: Number(p.discountPrice) > 0 ? Number(p.discountPrice) : Number(p.sellingPrice),
  }));

  await cacheService.set(cacheKey, catalog, 30);
  return catalog;
}

const BTN_LAPTOPS = '💻 Laptops & PCs';
const BTN_PRODUCTS = '🛍 All Products';
const BTN_ORDERS = '📦 My Orders';
const BTN_SUPPORT = '📞 Support';
const BTN_LOCATION = '📍 Store Location';
const BTN_DEALS = '🔥 Hot Deals & Promo';

const SHOP_KEYBOARD = {
  keyboard: [
    [{ text: BTN_LAPTOPS }, { text: BTN_PRODUCTS }],
    [{ text: BTN_ORDERS }],
    [{ text: BTN_SUPPORT }, { text: BTN_LOCATION }],
    [{ text: BTN_DEALS }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

async function sendMainMenu(chatId, cfg) {
  const db = getDatabase();
  const branding = await db.findById('siteBranding', 'default');
  const storeName = branding?.siteName || 'COMPUTER STORE';

  const text = [
    `💻 *${storeName}*`,
    branding?.subtitle ? `_${branding.subtitle}_` : '_Laptop & PC Store, Phnom Penh_',
    '',
    cfg.welcomeMessage || 'Welcome! Browse our latest laptops, PCs & accessories, pay with KHQR (All Banks) right here in Telegram.',
    '',
    '👇 Use the menu buttons below to get started:',
  ].join('\n');

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
    reply_markup: SHOP_KEYBOARD,
  });
}

async function sendFilteredProducts(chatId, title, filterFn) {
  const all = await getCachedCatalog();
  const products = filterFn ? all.filter(filterFn) : all;

  if (!products.length) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: `No products found under *${title}* right now. Tap *${BTN_PRODUCTS}* to see everything!`,
      parse_mode: 'Markdown',
      reply_markup: SHOP_KEYBOARD,
    });
    return;
  }

  const lines = [`*${title}*`, 'Tap a product below to view details & order:'];
  const buttons = [];

  for (const p of products.slice(0, 20)) {
    const statusLabel = p.availableStock > 0 ? `In stock: ${p.availableStock}` : 'Out of stock';
    const hasDeal = Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.sellingPrice);
    const priceLabel = hasDeal
      ? `$${Number(p.effectivePrice).toFixed(2)} (was $${Number(p.sellingPrice).toFixed(0)})`
      : `$${Number(p.effectivePrice).toFixed(2)}`;
    lines.push(`• *${p.name}* — ${priceLabel} (${statusLabel})`);
    buttons.push([
      {
        text: `${hasDeal ? '🔥 ' : ''}${p.name} · $${Number(p.effectivePrice).toFixed(0)}${p.availableStock > 0 ? '' : ' (Out)'}`,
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

async function sendSupportInfo(chatId) {
  const db = getDatabase();
  const [contact, branding] = await Promise.all([
    db.findById('siteContact', 'default'),
    db.findById('siteBranding', 'default'),
  ]);
  const storeName = branding?.siteName || 'COMPUTER STORE';
  const phone = contact?.phone || '+855 23 888 999';
  const email = contact?.email || 'support@computerstore.kh';
  const hours = contact?.hoursEn || 'Mon – Sun · 8:00 AM – 8:00 PM';

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: [
      `📞 *${storeName} Support*`,
      '',
      `☎️ Phone: \`${phone}\``,
      `📧 Email: ${email}`,
      `🕒 Hours: ${hours}`,
      '',
      'Need help picking a laptop or checking your order? Our team is ready to assist!',
    ].join('\n'),
    parse_mode: 'Markdown',
    reply_markup: SHOP_KEYBOARD,
  });
}

async function sendLocationInfo(chatId) {
  const db = getDatabase();
  const [contact, branding, branches] = await Promise.all([
    db.findById('siteContact', 'default'),
    db.findById('siteBranding', 'default'),
    db.findAll('branches'),
  ]);
  const activeBranches = (branches || []).filter((b) => b.status !== 'inactive');
  const storeName = branding?.siteName || 'COMPUTER STORE';
  const addrEn = contact?.addressEn || 'Phnom Penh, Cambodia';
  const addrKm = contact?.addressKm || '';
  const query = encodeURIComponent(contact?.mapQuery || addrEn);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;

  const branchLines =
    activeBranches.length > 0
      ? [
          '',
          '🏢 *Branches:*',
          ...activeBranches.map(
            (b) => `• *${b.name}*${b.city ? ` — ${b.city}` : ''}${b.address ? ` (${b.address})` : ''}`
          ),
        ]
      : [];

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: [
      `📍 *${storeName} Location*`,
      '',
      `🏙 ${addrEn}`,
      addrKm ? `🇰🇭 ${addrKm}` : null,
      ...branchLines,
      '',
      `🗺 Google Maps: ${mapUrl}`,
    ]
      .filter((l) => l !== null)
      .join('\n'),
    parse_mode: 'Markdown',
    reply_markup: SHOP_KEYBOARD,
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

async function sendKhqrPhotoToCustomer({ chatId, order, payment, khqr }) {
  const token = await resolveToken('shop');
  if (!token) throw new Error('Shop Bot token not configured');

  const pngBuffer = await renderKhqrPosterPng({
    qrPayload: khqr.qrPayload,
    merchantName: khqr.merchantName,
    merchantId: khqr.merchantId,
    amountUsd: order.totalUsd,
    amountKhr: convertUsdToKhr(order.totalUsd, appConfig.khrExchangeRate),
  });

  const captionLines = [
    `💳 *KHQR Bakong Payment*`,
    `Order #: \`${order.orderNumber}\``,
    `Amount: *${fmtPrice(order.totalUsd)}*`,
    `Merchant: *${khqr.merchantName || 'COMPUTER STORE'}*`,
    khqr.merchantId ? `Merchant ID: \`${khqr.merchantId}\`` : null,
    `Banks: ABA · ACLEDA · Wing · Canadia · All KHQR`,
    '',
    `⏱ Valid for *5 minutes*. Scan this QR code to pay, then tap *Check Payment*.`,
  ].filter((l) => l !== null);

  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('photo', new Blob([pngBuffer], { type: 'image/png' }), `KHQR-${order.orderNumber}.png`);
  form.append('caption', captionLines.join('\n'));
  form.append('parse_mode', 'Markdown');
  form.append(
    'reply_markup',
    JSON.stringify({
      inline_keyboard: [
        [{ text: '✅ Check Payment', callback_data: `chkpay:${payment.id}` }],
        [
          { text: '📦 My Orders', callback_data: 'menu:orders' },
          { text: '🛒 Shop More', callback_data: 'menu:products' },
        ],
      ],
    })
  );

  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json();
  if (!body?.ok) {
    throw new Error(body?.description || 'Failed to send KHQR photo');
  }
}

async function checkTelegramKhqrPayment({ chatId, paymentId }) {
  const db = getDatabase();
  const payment = await db.findById('payments', paymentId);
  if (!payment) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: '⚠️ Payment record not found.',
    });
    return;
  }

  if (payment.status === PAYMENT_STATUS.VERIFIED) {
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: '✅ This payment is already verified! Thank you for your order.',
      reply_markup: { inline_keyboard: [[{ text: '📦 My Orders', callback_data: 'menu:orders' }]] },
    });
    return;
  }

  const paySettings = await db.findById('paymentSettings', 'default');
  const verification = await bakongAdapter.verifyTransaction({
    reference: payment.md5 || payment.reference,
    settings: paySettings,
    strict: true,
  });

  if (verification.verified) {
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
        text: `✅ *Telegram KHQR Paid!*\nOrder: \`${order.orderNumber}\`\nAmount: *$${Number(order.totalUsd).toFixed(2)}*\nRef: \`${payment.reference}\``,
      }).catch(() => null);
    }

    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: [
        `🎉 *Payment Verified!*`,
        order ? `Order #: \`${order.orderNumber}\`` : null,
        `Amount: *${fmtPrice(payment.amountUsd)}*`,
        `Status: Confirmed`,
        '',
        'Thank you! We are preparing your order now.',
      ].filter((l) => l !== null).join('\n'),
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '📦 My Orders', callback_data: 'menu:orders' }],
          [{ text: '🛒 Continue Shopping', callback_data: 'menu:products' }],
        ],
      },
    });
    return;
  }

  await telegramAdapter.callApi('shop', 'sendMessage', {
    chat_id: chatId,
    text: verification.message && verification.mode !== 'live'
      ? `ℹ️ ${verification.message}`
      : '⏳ Payment not detected yet. Please complete the KHQR scan payment, then tap *Check Payment* again.',
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [{ text: '🔄 Check Payment Again', callback_data: `chkpay:${payment.id}` }],
        [{ text: '📦 My Orders', callback_data: 'menu:orders' }],
      ],
    },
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
    const [allBranches, allWarehouses] = await Promise.all([
      db.findAll('branches'),
      db.findAll('warehouses'),
    ]);
    const defaultBranch =
      allBranches.find((b) => b.id === 'br_pp_hq' && b.status !== 'inactive') ||
      allBranches.find((b) => b.status !== 'inactive') ||
      null;
    const resolvedBranchId = defaultBranch?.id || 'br_pp_hq';
    const defaultWarehouse =
      allWarehouses.find((w) => w.branchId === resolvedBranchId) ||
      allWarehouses.find((w) => w.id === 'wh_pp_main') ||
      allWarehouses[0] ||
      null;
    const resolvedWarehouseId = defaultWarehouse?.id || 'wh_pp_main';

    const order = await createOrderTransaction({
      payload: {
        channel: 'telegram',
        customerId: customer.id,
        branchId: resolvedBranchId,
        warehouseId: resolvedWarehouseId,
        items: [{ productId, quantity: 1 }],
        paymentMethod,
        shippingAddress: `Telegram User: ${fullName}${fromUser.username ? ` (@${fromUser.username})` : ''}`,
        notes: 'Ordered directly via Telegram Shop Bot',
      },
      userId: `tg_${fromUser.id}`,
    });

    if (paymentMethod === PAYMENT_METHODS.KHQR && Number(order.totalUsd) > 0) {
      const paySettings = await db.findById('paymentSettings', 'default');
      const khqr = await bakongAdapter.generateKhqrPayment({
        orderNumber: order.orderNumber,
        amountUsd: order.totalUsd,
        settings: paySettings,
      });
      const payment = await db.insert('payments', {
        orderId: order.id,
        method: PAYMENT_METHODS.KHQR,
        amountUsd: order.totalUsd,
        amountKhr: convertUsdToKhr(order.totalUsd, appConfig.khrExchangeRate),
        reference: khqr.reference,
        md5: khqr.md5,
        qrPayload: khqr.qrPayload,
        mode: khqr.mode,
        status: PAYMENT_STATUS.PENDING,
      });
      await sendKhqrPhotoToCustomer({ chatId, order, payment, khqr });
      return;
    }

    const methodLabel = paymentMethod === PAYMENT_METHODS.KHQR ? 'KHQR / Bakong' : 'Cash on Delivery';
    await telegramAdapter.callApi('shop', 'sendMessage', {
      chat_id: chatId,
      text: [
        `✅ *Order Confirmed!*`,
        `Order #: \`${order.orderNumber}\``,
        defaultBranch ? `Branch: ${defaultBranch.name}${defaultBranch.city ? ` (${defaultBranch.city})` : ''}` : null,
        `Total: *${fmtPrice(order.totalUsd)}*`,
        `Payment: ${methodLabel}`,
        `Status: ${order.status}`,
        '',
        'Thank you for shopping with us! Our team will contact you shortly.',
      ]
        .filter((l) => l !== null)
        .join('\n'),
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
    if (!rawText) return;

    const cfg = await getShopSettings();
    if (cfg.enabled === false) return;

    if (rawText === BTN_LAPTOPS) {
      await sendFilteredProducts(chat.id, '💻 Laptops & PCs', (p) =>
        `${p.name} ${p.description || ''} ${p.sku || ''}`.toLowerCase().match(/laptop|macbook|pc|xps|dell|asus|hp|lenovo|msi|acer|thinkpad|vivobook|zenbook|rog|tuf/)
      );
      return;
    }
    if (rawText === BTN_PRODUCTS) {
      await sendProductList(chat.id);
      return;
    }
    if (rawText === BTN_ORDERS) {
      await sendMyOrders(chat.id, update.message.from);
      return;
    }
    if (rawText === BTN_SUPPORT) {
      await sendSupportInfo(chat.id);
      return;
    }
    if (rawText === BTN_LOCATION) {
      await sendLocationInfo(chat.id);
      return;
    }
    if (rawText === BTN_DEALS) {
      await sendFilteredProducts(chat.id, '🔥 Hot Deals & Promo', (p) =>
        (Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.sellingPrice)) || p.featured
      );
      return;
    }

    if (!rawText.startsWith('/')) return;

    const text = rawText.split(/\s+/)[0].split('@')[0].toLowerCase();
    if (text === '/shop' || text === '/products') {
      await sendProductList(chat.id);
    } else if (text === '/myorders' || text === '/orders') {
      await sendMyOrders(chat.id, update.message.from);
    } else if (text === '/deals' || text === '/promo') {
      await sendFilteredProducts(chat.id, '🔥 Hot Deals & Promo', (p) =>
        (Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.sellingPrice)) || p.featured
      );
    } else if (text === '/support') {
      await sendSupportInfo(chat.id);
    } else if (text === '/location') {
      await sendLocationInfo(chat.id);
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
    } else if (data.startsWith('chkpay:')) {
      const paymentId = data.slice(7);
      await Promise.all([ackPromise, checkTelegramKhqrPayment({ chatId, paymentId })]);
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
