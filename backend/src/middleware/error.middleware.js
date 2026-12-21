import { AppError } from '../common/exceptions/app.error.js';
import { appConfig } from '../config/app.config.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const payload = {
    success: false,
    error: {
      code,
      message: statusCode >= 500 && appConfig.env === 'production'
        ? 'Internal server error'
        : err.message || 'Unexpected error',
      ...(err.details ? { details: err.details } : {}),
    },
  };
  if (statusCode >= 500) {
    console.error(`[ERROR] ${err.message}`);
  }
  return res.status(statusCode).json(payload);
}
