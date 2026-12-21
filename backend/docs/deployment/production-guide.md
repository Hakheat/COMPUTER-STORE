# Production Deployment Guide

## Checklist

1. Set `NODE_ENV=production`, strong `JWT_SECRET`, and restrict `CORS_ORIGIN`.
2. Switch `DB_ADAPTER=progress-odbc` after verifying read-only schema access.
3. Configure `BAKONG_*` and `TELEGRAM_*` credentials in secret management / `.env` only.
4. Build frontend with `npm run build` and serve `frontend/dist/` behind Nginx or a CDN with HTTPS.
5. Run backend behind a process manager (PM2 / systemd / Docker) with health checks on `GET /api/v1/health`.
6. Enable daily encrypted backups and log rotation.
