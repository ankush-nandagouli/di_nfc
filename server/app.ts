import express from 'express';
import crypto from 'crypto';
import cookieParser from 'cookie-parser';
import QRCode from 'qrcode';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import { env } from './config/env.ts';
import { openApiSpec } from './config/openapi.ts';
import { pingDatabase, query } from './db/pool.ts';
import { generateId } from './auth/password.ts';
import { AppError, errorHandler, sendSuccess } from './middleware/errorHandler.ts';
import { applySecurityMiddleware } from './middleware/security.ts';
import { requireAuth, verifyCsrfForCookieMutation } from './auth/session.ts';
import { authRouter } from './modules/authRoutes.ts';
import { publicRouter } from './modules/publicRoutes.ts';
import { businessRouter } from './modules/businessRoutes.ts';
import { cardRouter } from './modules/cardRoutes.ts';
import {
  analyticsRouter,
  auditRouter,
  notificationsRouter,
  settingsRouter,
  usersRouter,
} from './modules/systemRoutes.ts';
import {
  cleanVcardField,
  detectDeviceType,
  isLikelyBot,
  isSafeHttpUrl,
  sanitizeFilename,
} from './utils/security.ts';

const vcardBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(80).optional().default('contact'),
  phone: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().max(200).optional().default(''),
  website: z.string().trim().max(500).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(300).optional().default(''),
});

const signMediaSchema = z.object({
  folder: z.enum(['di_nfc/logos', 'di_nfc/banners', 'di_nfc/catalogue']).default('di_nfc/catalogue'),
});

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  applySecurityMiddleware(app);

  // Versioned API v1 router
  const v1 = express.Router();
  v1.use(verifyCsrfForCookieMutation);

  v1.get('/health', async (_req, res) => {
    const dbConnected = await pingDatabase();
    sendSuccess(res, {
      status: dbConnected ? 'ok' : 'degraded',
      service: 'di-nfc-api',
      version: '2.0.0',
      database: dbConnected ? 'postgresql-connected' : 'postgresql-unreachable',
      cloudinaryConfigured: env.isCloudinaryConfigured,
      tapBaseUrl: env.TAP_BASE_URL,
    });
  });

  // OpenAPI JSON + interactive Swagger UI
  v1.get('/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  v1.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Device + bot intelligence helper
  v1.get('/utils/device', (req, res) => {
    const ua = String(req.headers['user-agent'] || '');
    sendSuccess(res, {
      deviceType: detectDeviceType(ua),
      isLikelyBot: isLikelyBot(ua),
    });
  });

  // QR Code Generator (SVG or PNG)
  v1.get('/qr/generate', async (req, res, next) => {
    try {
      const data = String(req.query.data || '').trim();
      const format = String(req.query.format || 'svg').toLowerCase();
      const rawSize = Number(req.query.size || 320);
      const size = Number.isFinite(rawSize) ? Math.min(1024, Math.max(120, Math.round(rawSize))) : 320;

      if (!data || data.length > 500 || !isSafeHttpUrl(data)) {
        throw new AppError(400, 'INVALID_URL', 'Query parameter "data" must be a valid http:// or https:// URL.');
      }

      if (format === 'png') {
        const buffer = await QRCode.toBuffer(data, {
          type: 'png',
          width: size,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(buffer);
      }

      const svg = await QRCode.toString(data, {
        type: 'svg',
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(svg);
    } catch (err) {
      return next(err);
    }
  });

  // Sanitized vCard 3.0 generator
  v1.post('/vcard', (req, res, next) => {
    try {
      const parsed = vcardBodySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid vCard details.', parsed.error.issues);
      }
      const d = parsed.data;
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${cleanVcardField(d.name)}`,
        `ORG:${cleanVcardField(d.name)}`,
      ];
      if (d.phone) lines.push(`TEL;TYPE=CELL,VOICE:${cleanVcardField(d.phone)}`);
      if (d.email) lines.push(`EMAIL;TYPE=WORK:${cleanVcardField(d.email)}`);
      if (d.address || d.city) {
        lines.push(`ADR;TYPE=WORK:;;${cleanVcardField(`${d.address} ${d.city}`)};;;;`);
      }
      if (d.website && isSafeHttpUrl(d.website)) {
        lines.push(`URL:${cleanVcardField(d.website)}`);
      }
      if (d.description) {
        lines.push(`NOTE:${cleanVcardField(d.description)}`);
      }
      lines.push('END:VCARD');

      const filename = `${sanitizeFilename(d.slug)}.vcf`;
      res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(lines.join('\r\n'));
    } catch (err) {
      return next(err);
    }
  });

  // Cloudinary server-side signature endpoint (keeps CLOUDINARY_API_SECRET off the client)
  v1.post('/media/sign', requireAuth, (req, res, next) => {
    try {
      if (!env.isCloudinaryConfigured) {
        throw new AppError(
          503,
          'CLOUDINARY_NOT_CONFIGURED',
          'Cloudinary credentials are not configured on the server. Paste a direct image URL or set CLOUDINARY_* environment variables.',
        );
      }
      const parsed = signMediaSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid upload folder.', parsed.error.issues);
      }
      const timestamp = Math.floor(Date.now() / 1000);
      const paramsToSign = `folder=${parsed.data.folder}&timestamp=${timestamp}`;
      const signature = crypto
        .createHash('sha1')
        .update(`${paramsToSign}${env.CLOUDINARY_API_SECRET}`)
        .digest('hex');

      return sendSuccess(res, {
        cloudName: env.CLOUDINARY_CLOUD_NAME,
        apiKey: env.CLOUDINARY_API_KEY,
        timestamp,
        folder: parsed.data.folder,
        signature,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Authenticated WebP image upload (validates RIFF/WEBP magic bytes; fallback when Cloudinary isn't configured)
  const uploadWebpSchema = z.object({
    folder: z.enum(['di_nfc/logos', 'di_nfc/banners', 'di_nfc/catalogue']).default('di_nfc/catalogue'),
    dataUrl: z.string().min(20).max(4_500_000),
  });

  v1.post('/media/upload', requireAuth, async (req, res, next) => {
    try {
      const parsed = uploadWebpSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid WebP image payload.');
      }
      const match = /^data:image\/webp;base64,([A-Za-z0-9+/=]+)$/.exec(parsed.data.dataUrl);
      if (!match) {
        throw new AppError(400, 'INVALID_FORMAT', 'Only WebP images are accepted. Convert before uploading.');
      }
      const buffer = Buffer.from(match[1], 'base64');
      // Verify RIFF....WEBP magic bytes (prevents disguised HTML/SVG uploads)
      const isWebp =
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';
      if (!isWebp) {
        throw new AppError(400, 'INVALID_WEBP_SIGNATURE', 'Uploaded file is not a valid WebP image.');
      }
      if (buffer.length > 3 * 1024 * 1024) {
        throw new AppError(413, 'FILE_TOO_LARGE', 'Compressed WebP image must be under 3 MB.');
      }

      const id = generateId('img');
      await query(
        `INSERT INTO media_assets (id, uploaded_by_id, folder, mime_type, byte_size, data)
         VALUES ($1, $2, $3, 'image/webp', $4, $5)`,
        [id, req.authUser!.id, parsed.data.folder, buffer.length, buffer],
      );
      return sendSuccess(res, { id, url: `/api/v1/media/${id}`, mimeType: 'image/webp', bytes: buffer.length }, 201);
    } catch (err) {
      return next(err);
    }
  });

  // Public WebP media asset serving (strict Content-Type + X-Content-Type-Options)
  v1.get('/media/:id', async (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      if (!/^img_[a-f0-9]{16}$/.test(id)) {
        throw new AppError(404, 'NOT_FOUND', 'Image not found.');
      }
      const result = await query<{ mime_type: string; data: Buffer }>(
        'SELECT mime_type, data FROM media_assets WHERE id = $1 LIMIT 1',
        [id],
      );
      if (result.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Image not found.');
      res.setHeader('Content-Type', 'image/webp');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.send(result.rows[0].data);
    } catch (err) {
      return next(err);
    }
  });

  // Mount PostgreSQL-backed feature routers
  v1.use('/auth', authRouter);
  v1.use('/public', publicRouter);
  v1.use('/businesses', businessRouter);
  v1.use('/cards', cardRouter);
  v1.use('/users', usersRouter);
  v1.use('/analytics', analyticsRouter);
  v1.use('/notifications', notificationsRouter);
  v1.use('/audit', auditRouter);
  v1.use('/settings', settingsRouter);

  app.use('/api/v1', v1);
  app.use('/api/v1', errorHandler);
  return app;
}
