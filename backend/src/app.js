import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { appConfig } from './config/app.config.js';
import { apiRateLimiter } from './middleware/rate-limit.middleware.js';
import { requestLogger } from './middleware/logger.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import apiRoutes from './routes/api.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  const allowedOrigins =
    appConfig.corsOrigin === '*'
      ? null
      : appConfig.corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (!allowedOrigins) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        if (
          appConfig.env !== 'production' &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(requestLogger);
  app.use(express.json({ limit: '10mb' }));

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: appConfig.name,
      apiBase: '/api/v1',
      health: '/api/v1/health',
    });
  });

  app.use('/api/v1', apiRateLimiter, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
