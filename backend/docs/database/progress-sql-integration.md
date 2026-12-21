# Progress SQL / OpenEdge Integration Guide

## Rules

1. Never use Prisma or unsupported ORMs with Progress OpenEdge.
2. Always inspect the existing schema read-only first using `backend/src/database/schema-inspection/inspect-schema.js`.
3. Never modify, rename, or delete existing tables without an approved migration plan.
4. Use parameterized queries (`?` placeholders) exclusively.
5. Keep all credentials in `backend/.env` — never in frontend code or git.

## Enabling Progress ODBC

1. Install the Progress OpenEdge SQL ODBC driver on the host.
2. Register the driver in `/opt/homebrew/etc/odbcinst.ini` (macOS) or `/etc/odbcinst.ini` (Linux).
3. Configure environment variables in `backend/.env`:
   ```env
   DB_ADAPTER=progress-odbc
   DB_HOST=your-progress-host
   DB_PORT=your-sql-port
   DB_NAME=your-db-name
   DB_USER=readonly_user
   DB_PASSWORD=your-password
   DB_ODBC_DRIVER=Progress OpenEdge Driver
   ```
4. Install the optional `odbc` npm package in `backend/`:
   ```bash
   npm install odbc
   ```
5. Run read-only schema inspection:
   ```bash
   node src/database/schema-inspection/inspect-schema.js
   ```
