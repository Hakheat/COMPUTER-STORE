import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { initializeDatabase } from '../database/index.js';
import { createApp } from '../app.js';

let server;
let baseUrl;
let adminToken;
let cashierToken;

async function req(method, path, { token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

before(async () => {
  await initializeDatabase();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
});

after(() => {
  server?.close();
});

test('GET /health returns mock adapter warning and status ok', async () => {
  const { status, body } = await req('GET', '/health');
  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.database.adapter, 'mock');
  assert.equal(body.data.timezone, 'Asia/Phnom_Penh');
});

test('Auth login works for admin and cashier, rejects bad password', async () => {
  const bad = await req('POST', '/auth/login', {
    body: { email: 'admin@electronics.com', password: 'wrong' },
  });
  assert.equal(bad.status, 401);

  const admin = await req('POST', '/auth/login', {
    body: { email: 'admin@electronics.com', password: 'Admin@12345' },
  });
  assert.equal(admin.status, 200);
  adminToken = admin.body.data.token;
  assert.ok(adminToken);

  const cashier = await req('POST', '/auth/login', {
    body: { email: 'cashier@electronics.com', password: 'Cashier@123' },
  });
  assert.equal(cashier.status, 200);
  cashierToken = cashier.body.data.token;
});

test('RBAC blocks cashier from creating products', async () => {
  const res = await req('POST', '/products', {
    token: cashierToken,
    body: {
      sku: 'DENY-001',
      name: 'Should Fail',
      categoryId: 'cat_acc',
      brandId: 'brd_logitech',
      costPrice: 10,
      sellingPrice: 20,
    },
  });
  assert.equal(res.status, 403);
});

test('Product CRUD enforces unique SKU and unique IMEI/serial', async () => {
  const created = await req('POST', '/products', {
    token: adminToken,
    body: {
      sku: 'TEST-LAP-001',
      name: 'Test Laptop',
      nameKm: 'កុំព្យូទ័រសាកល្បង',
      categoryId: 'cat_laptop',
      brandId: 'brd_asus',
      costPrice: 500,
      sellingPrice: 699,
      trackSerial: true,
    },
  });
  assert.equal(created.status, 201);
  const productId = created.body.data.id;

  const dupSku = await req('POST', '/products', {
    token: adminToken,
    body: {
      sku: 'TEST-LAP-001',
      name: 'Duplicate SKU',
      categoryId: 'cat_laptop',
      brandId: 'brd_asus',
      costPrice: 500,
      sellingPrice: 699,
    },
  });
  assert.equal(dupSku.status, 409);

  const unit1 = await req('POST', `/products/${productId}/units`, {
    token: adminToken,
    body: { warehouseId: 'wh_pp_main', serialNumber: 'SN-TEST-9999' },
  });
  assert.equal(unit1.status, 201);

  const dupUnit = await req('POST', `/products/${productId}/units`, {
    token: adminToken,
    body: { warehouseId: 'wh_pp_main', serialNumber: 'SN-TEST-9999' },
  });
  assert.equal(dupUnit.status, 409);
});

test('Stock transfer enforces state machine and prevents double dispatch/receive', async () => {
  const created = await req('POST', '/stock-transfers', {
    token: adminToken,
    body: {
      sourceWarehouseId: 'wh_pp_main',
      destinationWarehouseId: 'wh_sr_main',
      items: [{ productId: 'prd_macbook_m3', quantity: 2 }],
    },
  });
  assert.equal(created.status, 201);
  const id = created.body.data.id;

  const earlyDispatch = await req('POST', `/stock-transfers/${id}/dispatch`, { token: adminToken });
  assert.equal(earlyDispatch.status, 409);

  assert.equal((await req('POST', `/stock-transfers/${id}/approve`, { token: adminToken })).status, 200);
  assert.equal((await req('POST', `/stock-transfers/${id}/dispatch`, { token: adminToken })).status, 200);
  assert.equal((await req('POST', `/stock-transfers/${id}/dispatch`, { token: adminToken })).status, 409);
  assert.equal((await req('POST', `/stock-transfers/${id}/receive`, { token: adminToken })).status, 200);
  assert.equal((await req('POST', `/stock-transfers/${id}/receive`, { token: adminToken })).status, 409);
});

test('POS sync is idempotent and payment verification prevents double confirmation', async () => {
  const posPayload = {
    externalTransactionId: 'POS-IDEMP-001',
    branchId: 'br_pp_hq',
    warehouseId: 'wh_pp_main',
    items: [{ productId: 'prd_mx_master', quantity: 1 }],
  };
  const first = await req('POST', '/pos/sync-sale', { token: cashierToken, body: posPayload });
  assert.equal(first.status, 201);
  const second = await req('POST', '/pos/sync-sale', { token: cashierToken, body: posPayload });
  assert.equal(second.status, 409);

  const webOrder = await req('POST', '/ecommerce/checkout', {
    body: {
      customerName: 'Test Buyer',
      phone: '+85512000111',
      shippingAddress: 'Phnom Penh',
      paymentMethod: 'khqr_bakong',
      items: [{ productId: 'prd_mx_master', quantity: 1 }],
    },
  });
  assert.equal(webOrder.status, 201);

  const pay = await req('POST', '/payments', {
    token: adminToken,
    body: { orderId: webOrder.body.data.id, method: 'khqr_bakong' },
  });
  assert.equal(pay.status, 201);
  assert.equal(pay.body.data.mode, 'mock-sandbox');

  const verify1 = await req('POST', `/payments/${pay.body.data.id}/verify`, { token: adminToken });
  assert.equal(verify1.status, 200);
  assert.equal(verify1.body.data.verified, true);

  const verify2 = await req('POST', `/payments/${pay.body.data.id}/verify`, { token: adminToken });
  assert.equal(verify2.status, 409);
});

test('Dashboard, reports, warranties, repairs, and telegram endpoints work', async () => {
  const dash = await req('GET', '/dashboard?range=30d', { token: adminToken });
  assert.equal(dash.status, 200);
  assert.ok(Array.isArray(dash.body.data.timeline));
  assert.ok(dash.body.data.timeline.length > 0);
  assert.ok(Array.isArray(dash.body.data.branches));

  const dashBranch = await req('GET', '/dashboard?branchId=br_pp_hq&range=7d', { token: adminToken });
  assert.equal(dashBranch.status, 200);
  assert.equal(dashBranch.body.data.kpis.branchCount, 1);

  const analytics = await req('GET', '/reports/analytics?days=90', { token: adminToken });
  assert.equal(analytics.status, 200);
  assert.ok(Array.isArray(analytics.body.data.trend));
  assert.ok(Array.isArray(analytics.body.data.breakdown));
  assert.ok(Array.isArray(analytics.body.data.sources));
  assert.ok(Array.isArray(analytics.body.data.categoryStats));
  assert.ok(Array.isArray(analytics.body.data.topProducts));

  assert.equal((await req('GET', '/reports/summary', { token: adminToken })).status, 200);
  assert.equal((await req('GET', '/warranties', { token: adminToken })).status, 200);
  assert.equal((await req('GET', '/repairs', { token: adminToken })).status, 200);
  const tg = await req('POST', '/telegram/test-message', {
    token: adminToken,
    body: { text: 'Hello Telegram test' },
  });
  assert.equal(tg.status, 200);
  assert.equal(tg.body.data.mode, 'mock-non-production');
});

test('Malformed JSON returns 400 INVALID_JSON and logout revokes token', async () => {
  const badJsonRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid-json',
  });
  assert.equal(badJsonRes.status, 400);
  const badJsonBody = await badJsonRes.json();
  assert.equal(badJsonBody.error.code, 'INVALID_JSON');

  const rootRes = await fetch(baseUrl.replace('/api/v1', '/'));
  assert.equal(rootRes.status, 200);

  const freshLogin = await req('POST', '/auth/login', {
    body: { email: 'cashier@electronics.com', password: 'Cashier@123' },
  });
  const tempToken = freshLogin.body.data.token;
  assert.equal((await req('GET', '/auth/me', { token: tempToken })).status, 200);
  assert.equal((await req('POST', '/auth/logout', { token: tempToken })).status, 200);
  assert.equal((await req('GET', '/auth/me', { token: tempToken })).status, 401);
});

test('Server-side filters work across products, inventory, transfers, and orders', async () => {
  const prods = await req('GET', '/products?categoryId=cat_laptop&status=active&search=MacBook', { token: adminToken });
  assert.equal(prods.status, 200);
  assert.ok(prods.body.data.length >= 1);

  const inv = await req('GET', '/inventory?warehouseId=wh_pp_main&branchId=br_pp_hq', { token: adminToken });
  assert.equal(inv.status, 200);
  assert.ok(inv.body.data.every((r) => r.warehouseId === 'wh_pp_main' && r.branchId === 'br_pp_hq'));

  const trf = await req('GET', '/stock-transfers?status=received&warehouseId=wh_pp_main', { token: adminToken });
  assert.equal(trf.status, 200);
  assert.ok(trf.body.data.every((r) => r.status === 'received'));

  const ords = await req('GET', '/orders?channel=ecommerce&paymentStatus=verified', { token: adminToken });
  assert.equal(ords.status, 200);
  assert.ok(ords.body.data.every((o) => o.channel === 'ecommerce' && o.paymentStatus === 'verified'));

  const pays = await req('GET', '/payments?method=khqr_bakong&status=verified&search=BAKONG', { token: adminToken });
  assert.equal(pays.status, 200);
  assert.ok(pays.body.data.every((p) => p.method === 'khqr_bakong' && p.status === 'verified'));
});

test('Roles CRUD and settings update work cleanly', async () => {
  const roleRes = await req('POST', '/roles', {
    token: adminToken,
    body: { name: 'Warehouse Clerk', code: 'WAREHOUSE_CLERK', permissions: ['inventory.view'] },
  });
  assert.equal(roleRes.status, 201);
  const roleId = roleRes.body.data.id;

  const updRes = await req('PATCH', `/roles/${roleId}`, {
    token: adminToken,
    body: { permissions: ['inventory.view', 'inventory.adjust'] },
  });
  assert.equal(updRes.status, 200);
  assert.equal(updRes.body.data.permissions.length, 2);

  const delRes = await req('DELETE', `/roles/${roleId}`, { token: adminToken });
  assert.equal(delRes.status, 200);

  const settingsRes = await req('PATCH', '/settings', {
    token: adminToken,
    body: { khrExchangeRate: 4100 },
  });
  assert.equal(settingsRes.status, 200);
  assert.equal(settingsRes.body.data.khrExchangeRate, 4100);
});

test('Categories and Brands CRUD with auto-slug and search work cleanly', async () => {
  const cat = await req('POST', '/categories', {
    token: adminToken,
    body: { name: 'Gaming Gear', nameKm: 'ឧបករណ៍ហ្គេម' },
  });
  assert.equal(cat.status, 201);
  assert.equal(cat.body.data.slug, 'gaming-gear');
  assert.equal((await req('GET', '/categories?search=gaming')).body.data.length >= 1, true);
  assert.equal((await req('DELETE', `/categories/${cat.body.data.id}`, { token: adminToken })).status, 200);

  const brand = await req('POST', '/brands', {
    token: adminToken,
    body: { name: 'Lenovo ThinkPad', country: 'China' },
  });
  assert.equal(brand.status, 201);
  assert.equal(brand.body.data.slug, 'lenovo-thinkpad');
  assert.equal((await req('GET', '/brands?search=China')).body.data.length >= 1, true);
  assert.equal((await req('DELETE', `/brands/${brand.body.data.id}`, { token: adminToken })).status, 200);
});

test('Telegram channel orders and DELETE /orders/:id work cleanly', async () => {
  const tgOrder = await req('POST', '/orders', {
    token: adminToken,
    body: {
      channel: 'telegram',
      items: [{ productId: 'prd_mx_master', quantity: 1 }],
      shippingAddress: 'Phnom Penh',
    },
  });
  assert.equal(tgOrder.status, 201);
  assert.equal(tgOrder.body.data.channel, 'telegram');

  const del = await req('DELETE', `/orders/${tgOrder.body.data.id}`, { token: adminToken });
  assert.equal(del.status, 200);

  const missing = await req('DELETE', `/orders/${tgOrder.body.data.id}`, { token: adminToken });
  assert.equal(missing.status, 404);
});

test('Telegram Shop Bot endpoints return catalog and create real telegram orders', async () => {
  const cfg = await req('GET', '/telegram/shop/config', { token: adminToken });
  assert.equal(cfg.status, 200);
  const upd = await req('PATCH', '/telegram/shop/config', {
    token: adminToken,
    body: { botName: 'ElectroShopOrderBot', allowKhqr: true, allowCod: true },
  });
  assert.equal(upd.status, 200);

  const prods = await req('GET', '/telegram/shop/products', { token: adminToken });
  assert.equal(prods.status, 200);
  assert.ok(prods.body.data.length >= 1);

  const sim = await req('POST', '/telegram/shop/simulate-order', {
    token: adminToken,
    body: {
      customerName: 'TG Test User',
      phone: '+85512999888',
      shippingAddress: 'Phnom Penh',
      paymentMethod: 'khqr_bakong',
      items: [{ productId: 'prd_mx_master', quantity: 1 }],
    },
  });
  assert.equal(sim.status, 201);
  assert.equal(sim.body.data.channel, 'telegram');

  // Verify separate API tokens are masked and never returned in plaintext
  const saveToken = await req('PATCH', '/telegram/config', {
    token: adminToken,
    body: { botToken: '123456789:ABCDEFGHijklmnopQRSTuvwxYZ' },
  });
  assert.equal(saveToken.status, 200);
  assert.equal(saveToken.body.data.botToken, undefined);
  assert.equal(saveToken.body.data.tokenConfigured, true);
  assert.ok(saveToken.body.data.tokenPreview.includes('...'));

  const shopToken = await req('PATCH', '/telegram/shop/config', {
    token: adminToken,
    body: { botToken: '987654321:ZYXWVUTSRQponmlkjihgfedcba' },
  });
  assert.equal(shopToken.status, 200);
  assert.equal(shopToken.body.data.botToken, undefined);
  assert.equal(shopToken.body.data.tokenConfigured, true);
});

test('Web Manager Hero Slider CRUD and caching work smoothly', async () => {
  // Unauthenticated POST is rejected
  const unauth = await req('POST', '/ecommerce/hero-slides', {
    body: { title: 'Blocked Banner', imageUrl: 'https://example.com/banner.jpg' },
  });
  assert.equal(unauth.status, 401);

  // Create two slides
  const s1 = await req('POST', '/ecommerce/hero-slides', {
    token: adminToken,
    body: { title: 'Banner A', imageUrl: 'https://example.com/a.jpg', sortOrder: 1, active: true },
  });
  assert.equal(s1.status, 201);

  const s2 = await req('POST', '/ecommerce/hero-slides', {
    token: adminToken,
    body: { title: 'Banner B', imageUrl: 'https://example.com/b.jpg', sortOrder: 0, active: true },
  });
  assert.equal(s2.status, 201);

  // Public list returns sorted active slides (Banner B before Banner A)
  const pub1 = await req('GET', '/ecommerce/hero-slides');
  assert.equal(pub1.status, 200);
  assert.equal(pub1.body.data.length, 2);
  assert.equal(pub1.body.data[0].title, 'Banner B');

  // Hide Banner B -> cache invalidated immediately & public list updates
  const hide = await req('PUT', `/ecommerce/hero-slides/${s2.body.data.id}`, {
    token: adminToken,
    body: { active: false },
  });
  assert.equal(hide.status, 200);

  const pub2 = await req('GET', '/ecommerce/hero-slides');
  assert.equal(pub2.status, 200);
  assert.equal(pub2.body.data.length, 1);
  assert.equal(pub2.body.data[0].title, 'Banner A');

  // Admin list still sees both slides
  const all = await req('GET', '/ecommerce/hero-slides/all', { token: adminToken });
  assert.equal(all.status, 200);
  assert.equal(all.body.data.length, 2);

  // Delete both slides cleanly
  const del1 = await req('DELETE', `/ecommerce/hero-slides/${s1.body.data.id}`, { token: adminToken });
  assert.equal(del1.status, 200);
  const del2 = await req('DELETE', `/ecommerce/hero-slides/${s2.body.data.id}`, { token: adminToken });
  assert.equal(del2.status, 200);

  const pubAfter = await req('GET', '/ecommerce/hero-slides');
  assert.equal(pubAfter.status, 200);
  assert.equal(pubAfter.body.data.length, 0);
});

test('Social Links CRUD and caching work smoothly', async () => {
  const unauth = await req('POST', '/ecommerce/social-links', {
    body: { platform: 'facebook', label: 'FB', url: 'https://facebook.com/test' },
  });
  assert.equal(unauth.status, 401);

  const l1 = await req('POST', '/ecommerce/social-links', {
    token: adminToken,
    body: { platform: 'facebook', label: 'Facebook Page', url: 'https://facebook.com/cc', sortOrder: 0, active: true },
  });
  assert.equal(l1.status, 201);

  const l2 = await req('POST', '/ecommerce/social-links', {
    token: adminToken,
    body: { platform: 'telegram', label: 'Telegram Bot', url: 'https://t.me/computer01_bot', sortOrder: 1, active: true },
  });
  assert.equal(l2.status, 201);

  const pub1 = await req('GET', '/ecommerce/social-links');
  assert.equal(pub1.status, 200);
  assert.equal(pub1.body.data.length, 2);

  await req('PUT', `/ecommerce/social-links/${l1.body.data.id}`, {
    token: adminToken,
    body: { active: false },
  });
  const pub2 = await req('GET', '/ecommerce/social-links');
  assert.equal(pub2.body.data.length, 1);
  assert.equal(pub2.body.data[0].platform, 'telegram');

  assert.equal((await req('DELETE', `/ecommerce/social-links/${l1.body.data.id}`, { token: adminToken })).status, 200);
  assert.equal((await req('DELETE', `/ecommerce/social-links/${l2.body.data.id}`, { token: adminToken })).status, 200);
  assert.equal((await req('GET', '/ecommerce/social-links')).body.data.length, 0);
});

test('Website Branding GET/PUT and cache invalidation work', async () => {
  const unauth = await req('PUT', '/ecommerce/branding', { body: { siteName: 'Hack' } });
  assert.equal(unauth.status, 401);

  const initial = await req('GET', '/ecommerce/branding');
  assert.equal(initial.status, 200);
  assert.equal(initial.body.data.siteName, 'COMPUTER STORE');

  const updated = await req('PUT', '/ecommerce/branding', {
    token: adminToken,
    body: {
      siteName: 'TECH HUB KH',
      subtitle: 'Best PC Store',
      logoUrl: 'https://example.com/logo.png',
    },
  });
  assert.equal(updated.status, 200);

  const after = await req('GET', '/ecommerce/branding');
  assert.equal(after.status, 200);
  assert.equal(after.body.data.siteName, 'TECH HUB KH');
  assert.equal(after.body.data.logoUrl, 'https://example.com/logo.png');
});

test('Payment Settings support multiple KHQR Bakong API keys and caching', async () => {
  const unauth = await req('PUT', '/payments/settings', { body: { khqrAccountId: 'hack@aba' } });
  assert.equal(unauth.status, 401);

  const saved = await req('PUT', '/payments/settings', {
    token: adminToken,
    body: {
      khqrEnabled: true,
      khqrAccountId: 'shop@aba',
      khqrMerchantName: 'COMPUTER STORE',
      khqrApiKeys: [
        { id: 'k1', label: 'Primary Key', key: 'tok_primary_123' },
        { id: 'k2', label: 'Backup Key', key: 'tok_backup_456' },
        { id: 'k3', label: 'Empty Should Drop', key: '   ' },
      ],
    },
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.khqrApiKeys.length, 2);
  assert.equal(saved.body.data.khqrMerchantToken, 'tok_primary_123');

  const fetched = await req('GET', '/payments/settings', { token: adminToken });
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.data.khqrAccountId, 'shop@aba');
  assert.equal(fetched.body.data.khqrApiKeys.length, 2);
  assert.equal(fetched.body.data.khqrApiKeys[1].key, 'tok_backup_456');

  const qr = await req('POST', '/payments/khqr/generate', {
    token: adminToken,
    body: { amountUsd: 99, orderNumber: 'POS-999' },
  });
  assert.equal(qr.status, 200);
  assert.ok(qr.body.data.qrPayload.startsWith('000201'));
  assert.ok(qr.body.data.qrPayload.includes('5303840'));
  assert.ok(qr.body.data.qrPayload.includes('540299'));
  assert.equal(qr.body.data.isValidKhqr, true);
  assert.equal(qr.body.data.md5.length, 32);
  assert.equal(qr.body.data.merchantName, 'COMPUTER STORE');

  // KHQR generate/check reject unauthenticated calls and invalid md5
  const unauthQr = await req('POST', '/payments/khqr/generate', { body: { amountUsd: 10 } });
  assert.equal(unauthQr.status, 401);

  const badCheck = await req('POST', '/payments/khqr/check', {
    token: adminToken,
    body: { md5: 'x' },
  });
  assert.equal(badCheck.status, 400);
});
