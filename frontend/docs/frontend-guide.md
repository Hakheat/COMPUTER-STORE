# Frontend Guide

React + Vite + Tailwind CSS frontend for the Electronics Platform.

## Structure

- `src/components/ui/` — reusable UI components (`Card`, `Button`, `Badge`, `StatCard`, states)
- `src/contexts/` — `AuthContext` (JWT session & RBAC), `AppContext` (`en`/`km` language, `USD`/`KHR` currency, dark mode, cart)
- `src/layouts/` — `StoreLayout`, `AdminLayout`
- `src/features/` — feature pages (`ecommerce`, `auth`, `dashboard`, `products`, `inventory`, `orders`, `pos`, `after-sales`, `telegram`, `reports`)
- `src/locales/` — English (`en`) and Khmer (`km`) message dictionaries
- `src/services/api/` — Axios client with auth header injection

## Environment Variables (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_APP_NAME=Electronics Platform
VITE_DEFAULT_LANG=en
VITE_DEFAULT_CURRENCY=USD
VITE_KHR_EXCHANGE_RATE=4100
```

## Build & Run

```bash
npm install
npm run dev    # http://localhost:5173
npm run build  # outputs dist/
```
