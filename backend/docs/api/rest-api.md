# REST API Reference (`/api/v1`)

All endpoints return a consistent JSON envelope:

```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "meta": {}
}
```

## Endpoints

| Group | Base Path | Key Operations |
| --- | --- | --- |
| Health | `/api/v1/health` | Service status, DB adapter mode, timezone |
| Auth | `/api/v1/auth` | `POST /login`, `POST /register`, `POST /logout`, `GET /me` |
| Dashboard | `/api/v1/dashboard` | KPI summary, revenue trend, branch performance, alerts |
| Users | `/api/v1/users` | User CRUD, status, role assignment |
| Roles | `/api/v1/roles` | Role CRUD, permission mapping |
| Permissions | `/api/v1/permissions` | Permission catalog |
| Branches | `/api/v1/branches` | Branch CRUD |
| Warehouses | `/api/v1/warehouses` | Warehouse CRUD |
| Categories | `/api/v1/categories` | Category CRUD |
| Brands | `/api/v1/brands` | Brand CRUD |
| Products | `/api/v1/products` | Product CRUD (up to 12 `images` thumbnails), variants, IMEI/serial check, search |
| Inventory | `/api/v1/inventory` | Stock list, stock-in, stock-out, adjustment, movements, valuation |
| Stock Transfers | `/api/v1/stock-transfers` | Create, approve, reject, dispatch, receive |
| Suppliers | `/api/v1/suppliers` | Supplier CRUD |
| Purchases | `/api/v1/purchases` | Purchase orders, goods receiving, returns |
| Customers | `/api/v1/customers` | Customer CRUD, loyalty points |
| E-Commerce | `/api/v1/ecommerce` | `GET /catalog`, `GET /products/:id`, `GET /products/:id/related?limit=12`, categories, brands, `POST /checkout` |
| Cart | `/api/v1/cart` | View cart, add, update, remove, clear |
| Orders | `/api/v1/orders` | List, detail, status transitions, cancel, tracking |
| Payments | `/api/v1/payments` | Create KHQR/COD/cash payment, verify, callback, refund |
| POS | `/api/v1/pos` | Sync existing POS sale (idempotent), daily closing |
| Returns | `/api/v1/returns` | Return requests & processing |
| Warranties | `/api/v1/warranties` | Register, lookup by IMEI/number, claim, approve |
| Repairs | `/api/v1/repairs` | Create ticket, assign technician, status, cost |
| Promotions | `/api/v1/promotions` | Campaigns, coupon validation |
| Notifications | `/api/v1/notifications` | In-app notifications |
| Telegram | `/api/v1/telegram` | Config, logs, test connection, test message, command handler |
| Reports | `/api/v1/reports` | Sales, revenue, profit, inventory, payments, daily closing |
| Settings | `/api/v1/settings` | Store, currency (USD/KHR rate), localization |
| Audit Logs | `/api/v1/audit-logs` | Immutable action audit trail |
