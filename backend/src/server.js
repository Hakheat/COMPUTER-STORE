import { appConfig } from './config/app.config.js';
import { initializeDatabase } from './database/index.js';
import { cacheService } from './common/cache/cache.service.js';
import { createApp } from './app.js';
import { startShopBotPolling, stopShopBotPolling } from './integrations/telegram/telegram-shop.bot.js';

async function bootstrap() {
  const db = await initializeDatabase();
  await cacheService.initialize();
  const app = createApp();

  const server = app.listen(appConfig.port, () => {
    console.log(`[server] ${appConfig.name} listening on http://localhost:${appConfig.port}/api/v1`);
    console.log(`[server] DB Adapter: ${db.name}${db.isMock ? ' (NON-PRODUCTION MOCK)' : ''} | Cache: ${cacheService.mode}`);
    console.log(`[server] Timezone: ${appConfig.timezone} | Currency: ${appConfig.defaultCurrency}`);
    if (process.env.NODE_ENV !== 'test') {
      startShopBotPolling();
    }
  });

  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, closing gracefully...`);
    stopShopBotPolling();
    server.close(() => {
      console.log('[server] HTTP server closed.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
