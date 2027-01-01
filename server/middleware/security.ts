import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import type { Express, Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';

export function applySecurityMiddleware(app: Express) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Helmet headers configured cleanly without breaking AI Studio iframe embedding or Vite scripts
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    }),
  );

  const allowedOrigins = new Set<string>(
    [
      env.FRONTEND_ORIGIN,
      env.TAP_BASE_URL,
      'https://tap.dakshyaminnovations.in',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter(Boolean),
  );

  app.use(
    '/api',
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
    },
  });

  app.use('/api/v1', apiLimiter);
}

export function requireAuthHeader(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.slice(7).trim().length < 20) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'A valid Authorization Bearer token is required.',
      },
    });
  }
  return next();
}
