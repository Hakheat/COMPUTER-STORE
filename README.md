# Enterprise Electronics E-Commerce & Store Management Platform

Production-structured modular monolith for an electronics business operating online and through physical retail stores in Cambodia (`Asia/Phnom_Penh`, `USD` / `KHR`, **English** / **Khmer**).

## Architecture

- **`backend/`**: Node.js (ES Modules) + Express.js REST API (`/api/v1`), `backend/Dockerfile`, `backend/docs/`
- **`frontend/`**: React + Vite + Tailwind CSS + React Router + TanStack Query + React Hook Form + Zod + Axios, `frontend/Dockerfile`, `frontend/docs/`
- **`docker-compose.yml`**: Runs both `backend` and `frontend` services together

> **Important Database & Integration Notice:**  
> During workspace inspection (`2026-12-21`), `/Users/hr/Desktop/COMPUTER STORE` was empty and no Progress OpenEdge ODBC driver, DSN, or database credentials were installed on this machine.  
> Therefore, the backend ships with:
> - A **non-production `mock` database adapter** (default) so every API, workflow, RBAC rule, transaction rule, and UI screen is runnable and testable immediately.
> - A **Progress OpenEdge ODBC adapter interface** (`progress-odbc`) and **read-only schema inspection script** ready to connect once the driver and credentials are configured.  
> See [backend/docs/integrations/existing-system-assessment.md](backend/docs/integrations/existing-system-assessment.md).

## Quick Start

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

API runs on `http://localhost:4000/api/v1` (Health check: `GET /api/v1/health`).

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

App runs on `http://localhost:5173`.

### Demo Accounts (Mock Adapter Only — Non-Production)

- **Super Admin:** `admin@electronics.com` / `Admin@12345`
- **Branch Manager:** `manager@electronics.com` / `Manager@123`
- **Cashier:** `cashier@electronics.com` / `Cashier@123`
- **Customer:** `customer@electronics.com` / `Customer@123`

## Running Tests

```bash
cd backend && npm test
cd frontend && npm run build
```

## Documentation

- [Existing System Integration Assessment](backend/docs/integrations/existing-system-assessment.md)
- [Architecture Overview](backend/docs/architecture/system-architecture.md)
- [Database Integration Guide](backend/docs/database/progress-sql-integration.md)
- [API Reference](backend/docs/api/rest-api.md)
- [Deployment Guide](backend/docs/deployment/production-guide.md)
- [Frontend Guide](frontend/docs/frontend-guide.md)
