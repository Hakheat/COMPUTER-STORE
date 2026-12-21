# Existing System Integration Assessment

**Date:** 2026-12-21  
**Workspace:** `/Users/hr/Desktop/COMPUTER STORE`  
**Status:** Blocker identified for Progress SQL live connectivity & existing system source code; proceeding with adapter-based architecture and clearly marked non-production mock adapters.

## 1. Environment Inspection Results

| Component | Status | Finding |
| --- | --- | --- |
| Workspace Directory | Empty | `/Users/hr/Desktop/COMPUTER STORE` contained no existing source files |
| Node.js Runtime | Available | `v26.12.1` |
| npm | Available | `11.20.0` |
| unixODBC | Installed | `2.3.14` (`/opt/homebrew/bin/isql`, `/opt/homebrew/bin/odbcinst`) |
| ODBC Drivers | Missing | `odbcinst -q -d` returned no registered drivers |
| ODBC DSNs | Missing | `odbcinst -q -s` returned no configured system/user DSNs |
| Progress OpenEdge CLI | Missing | `sqlexp`, `proutil`, and `DLC` env var not found |
| Existing Auth / Users / Roles | Not Found | No existing login codebase or schema in workspace |
| Existing POS System | Not Found | No existing POS source code or API specs in workspace |
| Existing Website | Not Found | No existing storefront source code in workspace |

## 2. Critical Database Decision

Per the project rules:
- We **do not** assume Prisma or an unsupported ORM works with Progress SQL.
- We **do not** create a second database or overwrite existing tables.
- We **do not** pretend a database connection works when it has not been tested.

### Adapter Strategy
1. **Verified Progress SQL / OpenEdge ODBC Adapter** (`backend/src/database/adapters/progress-odbc.adapter.js`):
   - Prepared for `unixODBC` / `node-odbc` (`odbc` npm package) once the Progress OpenEdge SQL ODBC driver, DSN/connection string, host, port, and read-only credentials are provided.
   - Uses parameterized queries (`?` placeholders) and explicit transaction boundaries (`beginTransaction`, `commit`, `rollback`).
   - Fails loudly with a clear configuration error if `DB_ADAPTER=progress-odbc` is selected without valid credentials/driver.
2. **Schema Inspection Utility** (`backend/src/database/schema-inspection/inspect-schema.js`):
   - Read-only queries against Progress OpenEdge system catalog tables (`SYSPROGRESS.SYSTABLES`, `SYSPROGRESS.SYSCOLUMNS`, `SYSPROGRESS.SYSINDEXES`).
3. **Mock In-Memory Adapter** (`backend/src/database/adapters/mock.adapter.js`):
   - Clearly labeled **NON-PRODUCTION** adapter seeded with representative Cambodian electronics store data (branches, warehouses, products, IMEIs/serials, customers, orders, payments, warranties, repairs, users, roles, permissions) so all independent backend APIs, business logic, RBAC, and frontend pages are fully runnable and testable right now.

## 3. Existing System Integration Interfaces

Clean integration boundaries are implemented under `backend/src/integrations/`:
- `existing-auth/`: Auth provider interface supporting `mock` (dev/test) and `existing-api` / `progress-db` hookup.
- `existing-pos/`: POS sync adapter with idempotent transaction ingestion (`externalTransactionId` uniqueness).
- `existing-website/`: Compatibility bridge mapping legacy website URLs/catalog responses.
- `bakong/`: Bakong / KHQR adapter following official verification principles (never marks orders paid from frontend alone; sandbox/mock clearly labeled non-production when credentials are absent).
- `payment-gateways/`: Generic gateway adapter interface.
- `telegram/`: Telegram Bot API adapter with admin chat verification, notification logs, and safe command handling (mock mode when `TELEGRAM_BOT_TOKEN` is absent).

## 4. Required Inputs to Switch to Production

1. Progress OpenEdge version and server connection details (host, port, database name, read-only user first).
2. Progress OpenEdge ODBC driver installed and registered in `/opt/homebrew/etc/odbcinst.ini`.
3. Existing user/role/permission table names and password hashing algorithm.
4. Existing POS API endpoint or database table mapping.
5. Existing website domain/routes to preserve.
6. Bakong / KHQR merchant token and webhook secrets (backend `.env` only).
7. Telegram Bot Token and authorized admin chat IDs (backend `.env` only).
