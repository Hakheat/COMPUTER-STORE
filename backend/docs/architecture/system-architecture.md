# System Architecture

## Overview

The platform is a **modular monolith** with strict separation between `backend/` and `frontend/`.

```text
Browser (React + Vite + Tailwind)
   │  HTTPS / JSON (/api/v1)
   ▼
Express API Layer (Middleware: Helmet, CORS, Rate Limit, Auth, Permission, Validation, Audit)
   │
   ▼
Domain Modules (routes -> controller -> service -> repository -> model)
   │
   ├── Database Infrastructure (DatabaseAdapter interface)
   │      ├── MockDatabaseAdapter (non-production dev/test)
   │      └── ProgressOdbcAdapter (Progress OpenEdge via ODBC)
   │
   └── External Integrations
          ├── existing-auth
          ├── existing-pos
          ├── existing-website
          ├── bakong (KHQR)
          ├── payment-gateways
          └── telegram
```

## Backend Module Convention

Every module under `backend/src/modules/<module>/` separates concerns:
- `*.model.js` — data shapes & normalization helpers
- `*.repository.js` — all persistence calls via the injected DB adapter
- `*.service.js` — business rules, state transitions, idempotency, transactions
- `*.controller.js` — HTTP request/response handling
- `*.routes.js` — Express router with auth, permission, and validation middleware
- `*.validator.js` — Zod request validation schemas
- `*.permission.js` — module permission key constants
- `index.js` — module exports & wiring
