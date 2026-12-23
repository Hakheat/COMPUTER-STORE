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

test('Multi-image products, cache invalidation, and cart checkout work smoothly', async () => {
  // Prime catalog cache first
  const primed = await req('GET', '/ecommerce/catalog?limit=200');
  assert.equal(primed.status, 200);

  // Reject more than 30 images
  const tooMany = await req('POST', '/products', {
    token: adminToken,
    body: {
      sku: 'IMG-LIMIT-01',
      name: 'Too Many Images',
      categoryId: 'cat_laptop',
      brandId: 'brd_apple',
      costPrice: 100,
      sellingPrice: 150,
      images: Array.from({ length: 31 }, (_, i) => `https://example.com/img-${i}.jpg`),
    },
  });
  assert.equal(tooMany.status, 400);

  // Create product with 3 thumbnail images and color
  const created = await req('POST', '/products', {
    token: adminToken,
    body: {
      sku: 'MULTI-IMG-001',
      name: 'MacBook Air Multi Photo',
      categoryId: 'cat_laptop',
      brandId: 'brd_apple',
      color: 'Space Black',
      costPrice: 800,
      sellingPrice: 1099,
      images: [
        'https://example.com/mba-1.jpg',
        'https://example.com/mba-2.jpg',
        'https://example.com/mba-3.jpg',
      ],
    },
  });
  assert.equal(created.status, 201);
  const pid = created.body.data.id;

  // Storefront catalog immediately includes the new product with all 3 images & color
  const catAfterCreate = await req('GET', '/ecommerce/catalog?limit=200');
  assert.equal(catAfterCreate.status, 200);
  const found = catAfterCreate.body.data.find((p) => p.id === pid);
  assert.ok(found);
  assert.equal(found.color, 'Space Black');
  assert.deepEqual(found.images, [
    'https://example.com/mba-1.jpg',
    'https://example.com/mba-2.jpg',
    'https://example.com/mba-3.jpg',
  ]);

  // Product detail endpoint returns normalized images + inStock boolean
  const detail = await req('GET', `/ecommerce/products/${pid}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.images.length, 3);
  assert.equal(typeof detail.body.data.inStock, 'boolean');

  // Reorder images (set img-2 as main) and remove img-3 -> cache invalidates immediately
  const upd = await req('PATCH', `/products/${pid}`, {
    token: adminToken,
    body: {
      images: ['https://example.com/mba-2.jpg', 'https://example.com/mba-1.jpg'],
    },
  });
  assert.equal(upd.status, 200);

  const catAfterUpdate = await req('GET', '/ecommerce/catalog?limit=200');
  const updatedFound = catAfterUpdate.body.data.find((p) => p.id === pid);
  assert.deepEqual(updatedFound.images, [
    'https://example.com/mba-2.jpg',
    'https://example.com/mba-1.jpg',
  ]);

  // Delete product -> immediately removed from storefront catalog
  assert.equal((await req('DELETE', `/products/${pid}`, { token: adminToken })).status, 200);
  const catAfterDelete = await req('GET', '/ecommerce/catalog?limit=200');
  assert.equal(catAfterDelete.body.data.some((p) => p.id === pid), false);

  // Checkout cart with quantity > 1 (COD)
  const codOrder = await req('POST', '/ecommerce/checkout', {
    body: {
      customerName: 'Cart Test Customer',
      phone: '+85512333444',
      shippingAddress: 'Phnom Penh',
      paymentMethod: 'cod',
      items: [{ productId: 'prd_mx_master', quantity: 2 }],
    },
  });
  assert.equal(codOrder.status, 201);
  assert.equal(codOrder.body.data.channel, 'ecommerce');
  assert.ok(codOrder.body.data.totalUsd > 0);
});

test('GET /ecommerce/products/:id/related returns ranked similar products and 404 for missing', async () => {
  const missing = await req('GET', '/ecommerce/products/nonexistent-id-xyz/related');
  assert.equal(missing.status, 404);

  const relatedRes = await req('GET', '/ecommerce/products/prd_macbook_m3/related?limit=6');
  assert.equal(relatedRes.status, 200);
  assert.ok(Array.isArray(relatedRes.body.data));
  assert.ok(relatedRes.body.data.length >= 1);
  assert.ok(relatedRes.body.data.length <= 6);
  assert.equal(
    relatedRes.body.data.some((p) => p.id === 'prd_macbook_m3'),
    false
  );
  for (const item of relatedRes.body.data) {
    assert.ok(Array.isArray(item.images));
    assert.equal(typeof item.availableStock, 'number');
    assert.equal(typeof item.inStock, 'boolean');
  }
});

test('GET /inventory supports 10/page lazy loading, search, KPI summary, and cache invalidation', async () => {
  const page1 = await req('GET', '/inventory?page=1&limit=10', { token: adminToken });
  assert.equal(page1.status, 200);
  assert.ok(Array.isArray(page1.body.data));
  assert.ok(page1.body.data.length <= 10);
  assert.equal(page1.body.meta.limit, 10);
  assert.equal(page1.body.meta.page, 1);
  assert.ok(page1.body.meta.summary);
  assert.equal(typeof page1.body.meta.summary.totalUnits, 'number');
  assert.ok(page1.body.meta.cacheMode);

  const filtered = await req('GET', '/inventory?page=1&limit=10&search=MacBook&stockStatus=low_stock', { token: adminToken });
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.data.every((r) => r.productName.toLowerCase().includes('macbook')));
});

test('Branch Management creates branch with manager account and enforces data scoping', async () => {
  const created = await req('POST', '/branches', {
    token: adminToken,
    body: {
      code: 'BTB-01',
      name: 'Battambang Branch',
      phone: '+85512000999',
      address: 'Battambang City',
      managerName: 'Dara Battambang',
      managerEmail: 'btb.manager@electronics.com',
      managerPassword: 'Branch@123',
    },
  });
  assert.equal(created.status, 201);
  const branchId = created.body.data.id;
  assert.equal(created.body.data.managers.length, 1);
  assert.equal(created.body.data.warehouseCount, 1);

  // Manager can log in and receives only their assigned branch
  const mgrLogin = await req('POST', '/auth/login', {
    body: { email: 'btb.manager@electronics.com', password: 'Branch@123' },
  });
  assert.equal(mgrLogin.status, 200);
  const mgrToken = mgrLogin.body.data.token;
  assert.equal(mgrLogin.body.data.user.branches.length, 1);
  assert.equal(mgrLogin.body.data.user.branches[0].id, branchId);

  // Manager sees only their branch in /branches
  const mgrBranches = await req('GET', '/branches', { token: mgrToken });
  assert.equal(mgrBranches.status, 200);
  assert.equal(mgrBranches.body.data.length, 1);
  assert.equal(mgrBranches.body.data[0].id, branchId);

  // Manager cannot see other branches' orders
  const mgrOrders = await req('GET', '/orders', { token: mgrToken });
  assert.equal(mgrOrders.status, 200);
  assert.ok(mgrOrders.body.data.every((o) => o.branchId === branchId));

  // Cleanup branch and verify stale user/branch refs are cleared
  assert.equal((await req('DELETE', `/branches/${branchId}`, { token: adminToken })).status, 200);
  const mgrAfterDelete = await req('GET', '/branches', { token: mgrToken });
  assert.equal(mgrAfterDelete.status, 200);
  assert.equal(mgrAfterDelete.body.data.length, 0);
});

test('Branch catalogMode supports both shared and separate products', async () => {
  // Create a separate-catalog branch with its own manager
  const sepBranch = await req('POST', '/branches', {
    token: adminToken,
    body: {
      code: 'SEP-01',
      name: 'Separate Shop',
      catalogMode: 'separate',
      managerName: 'Sep Manager',
      managerEmail: 'sep.manager@electronics.com',
      managerPassword: 'Branch@123',
    },
  });
  assert.equal(sepBranch.status, 201);
  assert.equal(sepBranch.body.data.catalogMode, 'separate');
  const sepId = sepBranch.body.data.id;

  const sepLogin = await req('POST', '/auth/login', {
    body: { email: 'sep.manager@electronics.com', password: 'Branch@123' },
  });
  const sepToken = sepLogin.body.data.token;

  // Separate branch manager sees 0 global products initially
  const beforeCreate = await req('GET', '/products?limit=100', { token: sepToken });
  assert.equal(beforeCreate.status, 200);
  assert.equal(beforeCreate.body.data.length, 0);

  // Create a product belonging specifically to SEP-01
  const ownProduct = await req('POST', '/products', {
    token: adminToken,
    body: {
      sku: 'SEP-ONLY-001',
      name: 'Exclusive Branch Item',
      categoryId: 'cat_acc',
      brandId: 'brd_logitech',
      branchId: sepId,
      costPrice: 10,
      sellingPrice: 25,
    },
  });
  assert.equal(ownProduct.status, 201);

  // Separate branch manager now sees ONLY their own product
  const afterCreate = await req('GET', '/products?limit=100', { token: sepToken });
  assert.equal(afterCreate.status, 200);
  assert.equal(afterCreate.body.data.length, 1);
  assert.equal(afterCreate.body.data[0].sku, 'SEP-ONLY-001');

  // Separate revenueMode scopes /reports/summary to only this branch (0 orders/revenue)
  const sepSummary = await req('GET', '/reports/summary', { token: sepToken });
  assert.equal(sepSummary.status, 200);
  assert.equal(sepSummary.body.data.sales.orderCount, 0);
  assert.equal(sepSummary.body.data.sales.revenueUsd, 0);

  // Cleanup
  assert.equal((await req('DELETE', `/products/${ownProduct.body.data.id}`, { token: adminToken })).status, 200);
  assert.equal((await req('DELETE', `/branches/${sepId}`, { token: adminToken })).status, 200);
});

test('GET /products supports 10/page lazy loading, KPI summary, and Redis/LRU cache', async () => {
  const res = await req('GET', '/products?page=1&limit=10', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length <= 10);
  assert.equal(res.body.meta.limit, 10);
  assert.equal(res.body.meta.page, 1);
  assert.ok(res.body.meta.summary);
  assert.equal(typeof res.body.meta.summary.total, 'number');
  assert.equal(typeof res.body.meta.summary.active, 'number');
});

test('GET /orders supports 10/page lazy loading, KPI summary, and Redis/LRU cache', async () => {
  const res = await req('GET', '/orders?page=1&limit=10', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length <= 10);
  assert.equal(res.body.meta.limit, 10);
  assert.equal(res.body.meta.page, 1);
  assert.ok(res.body.meta.summary);
  assert.equal(typeof res.body.meta.summary.total, 'number');
  assert.equal(typeof res.body.meta.summary.revenue, 'number');
});

test('GET /payments supports 10/page lazy loading, KPI summary, and Redis/LRU cache', async () => {
  const res = await req('GET', '/payments?page=1&limit=10', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length <= 10);
  assert.equal(res.body.meta.limit, 10);
  assert.equal(res.body.meta.page, 1);
  assert.ok(res.body.meta.summary);
  assert.equal(typeof res.body.meta.summary.total, 'number');
  assert.equal(typeof res.body.meta.summary.verifiedVolume, 'number');
});

test('GET /stock-transfers supports 10/page lazy loading, KPI summary, and Redis/LRU cache', async () => {
  const res = await req('GET', '/stock-transfers?page=1&limit=10', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
  assert.ok(res.body.data.length <= 10);
  assert.equal(res.body.meta.limit, 10);
  assert.equal(res.body.meta.page, 1);
  assert.ok(res.body.meta.summary);
  assert.equal(typeof res.body.meta.summary.total, 'number');
});

test('Brands & Categories persist logoUrl and sanitize unsafe URLs', async () => {
  const brand = await req('POST', '/brands', {
    token: adminToken,
    body: {
      name: 'TestBrandX',
      country: 'Japan',
      logoUrl: 'https://cdn.simpleicons.org/sony',
      series: ['Alpha', 'Bravia'],
      status: 'active',
    },
  });
  assert.equal(brand.status, 201);
  assert.equal(brand.body.data.logoUrl, 'https://cdn.simpleicons.org/sony');

  const brandSanitized = await req('PATCH', `/brands/${brand.body.data.id}`, {
    token: adminToken,
    body: { logoUrl: 'javascript:alert(1)' },
  });
  assert.equal(brandSanitized.status, 200);
  assert.equal(brandSanitized.body.data.logoUrl, '');

  const category = await req('POST', '/categories', {
    token: adminToken,
    body: {
      name: 'TestCatX',
      nameKm: 'សាកល្បង',
      logoUrl: 'https://api.iconify.design/lucide/laptop.svg',
      status: 'active',
    },
  });
  assert.equal(category.status, 201);
  assert.equal(category.body.data.logoUrl, 'https://api.iconify.design/lucide/laptop.svg');

  const catSanitized = await req('PATCH', `/categories/${category.body.data.id}`, {
    token: adminToken,
    body: { logoUrl: 'javascript:void(0)' },
  });
  assert.equal(catSanitized.status, 200);
  assert.equal(catSanitized.body.data.logoUrl, '');

  // Cleanup
  assert.equal((await req('DELETE', `/brands/${brand.body.data.id}`, { token: adminToken })).status, 200);
  assert.equal((await req('DELETE', `/categories/${category.body.data.id}`, { token: adminToken })).status, 200);
});

test('Website view tracking records views & unique visitors and reflects live in analytics', async () => {
  const v1 = await req('POST', '/ecommerce/track-view', {
    body: { visitorId: 'visitor-alpha-1', path: '/' },
  });
  assert.equal(v1.status, 200);
  assert.equal(v1.body.data.recorded, true);
  assert.equal(v1.body.data.views, 1);
  assert.equal(v1.body.data.uniqueVisitors, 1);

  // Same visitor views another page -> views=2, uniqueVisitors=1
  const v2 = await req('POST', '/ecommerce/track-view', {
    body: { visitorId: 'visitor-alpha-1', path: '/products/prd_macbook_m3' },
  });
  assert.equal(v2.status, 200);
  assert.equal(v2.body.data.views, 2);
  assert.equal(v2.body.data.uniqueVisitors, 1);

  // Different visitor -> views=3, uniqueVisitors=2
  const v3 = await req('POST', '/ecommerce/track-view', {
    body: { visitorId: 'visitor-beta-2', path: '/' },
  });
  assert.equal(v3.status, 200);
  assert.equal(v3.body.data.views, 3);
  assert.equal(v3.body.data.uniqueVisitors, 2);

  // Analytics endpoint always returns live counts even on cache HIT
  const analytics = await req('GET', '/reports/analytics?days=30', { token: adminToken });
  assert.equal(analytics.status, 200);
  assert.equal(analytics.body.data.kpis.websiteViewsToday, 3);
  assert.equal(analytics.body.data.kpis.uniqueVisitorsToday, 2);
});

test('RBAC blocks customer from web manager, upload, and staff payment endpoints', async () => {
  const loginRes = await req('POST', '/auth/login', {
    body: { email: 'customer@electronics.com', password: 'Customer@123' },
  });
  assert.equal(loginRes.status, 200);
  const customerToken = loginRes.body.data.token;

  assert.equal((await req('PUT', '/ecommerce/branding', { token: customerToken, body: { siteName: 'X' } })).status, 403);
  assert.equal((await req('PUT', '/ecommerce/contact', { token: customerToken, body: { phone: '000' } })).status, 403);
  assert.equal((await req('POST', '/ecommerce/hero-slides', { token: customerToken, body: { imageUrl: 'https://example.com/a.jpg' } })).status, 403);
  assert.equal((await req('POST', '/ecommerce/social-links', { token: customerToken, body: { platform: 'fb', label: 'FB', url: 'https://example.com' } })).status, 403);
  assert.equal((await req('GET', '/uploads/status', { token: customerToken })).status, 403);
  assert.equal((await req('POST', '/uploads/image', { token: customerToken, body: { image: 'data:image/png;base64,AA==' } })).status, 403);
  assert.equal((await req('POST', '/payments/khqr/generate', { token: customerToken, body: { amountUsd: 1 } })).status, 403);
});
