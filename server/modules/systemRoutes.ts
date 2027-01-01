import express from 'express';
import { z } from 'zod';
import { query } from '../db/pool.ts';
import { generateId, hashPassword } from '../auth/password.ts';
import { requireAuth, requireRoles, revokeAllUserSessions } from '../auth/session.ts';
import { AppError, sendSuccess } from '../middleware/errorHandler.ts';
import {
  createNotificationRecord,
  logAudit,
  mapAuditLog,
  mapNotification,
  mapTapEvent,
  mapUser,
} from './mappers.ts';
import { platformSettingsSchema, userRoleUpdateSchema } from '../../packages/shared/schemas/index.ts';
import { NOTIFICATION_TYPES, USER_ROLES } from '../../packages/shared/constants/index.ts';

const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8).max(200),
  role: z.enum(USER_ROLES).default('STAFF'),
});

const createNotificationSchema = z.object({
  userId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(500),
  type: z.enum(NOTIFICATION_TYPES).default('INFO'),
});

export const usersRouter = express.Router();
usersRouter.use(requireAuth, requireRoles('SUPER_ADMIN'));

usersRouter.get('/', async (_req, res, next) => {
  try {
    const rows = (
      await query(
        'SELECT id, name, email, phone, role, is_active, created_at, updated_at FROM users ORDER BY created_at DESC LIMIT 200',
      )
    ).rows;
    sendSuccess(res, rows.map(mapUser));
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/', async (req, res, next) => {
  try {
    const parsed = adminCreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid user input.');
    }
    const v = parsed.data;
    const email = v.email.toLowerCase();
    const dup = await query('SELECT 1 FROM users WHERE email = $1 LIMIT 1', [email]);
    if (dup.rows.length > 0) throw new AppError(409, 'EMAIL_EXISTS', 'Email already registered.');

    const id = generateId('usr');
    const inserted = await query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, email_verified_at)
       VALUES ($1,$2,$3,$4,$5,$6,TRUE,NOW())
       RETURNING id, name, email, phone, role, is_active, created_at, updated_at`,
      [id, v.name, email, v.phone || '', hashPassword(v.password), v.role],
    );
    await logAudit(req.authUser!, 'USER_CREATED', 'USER', id, `email=${email} role=${v.role}`);
    sendSuccess(res, mapUser(inserted.rows[0]), 201);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:id', async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    if (targetId === req.authUser!.id) {
      throw new AppError(400, 'SELF_UPDATE_BLOCKED', 'You cannot modify your own role or suspend yourself.');
    }
    const parsed = userRoleUpdateSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid role update payload.');

    const updated = await query(
      `UPDATE users SET role = $1, is_active = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, name, email, phone, role, is_active, created_at, updated_at`,
      [parsed.data.role, parsed.data.isActive, targetId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'User not found.');
    if (!parsed.data.isActive) {
      await revokeAllUserSessions(targetId);
    }
    await logAudit(req.authUser!, 'USER_ROLE_UPDATED', 'USER', targetId, `role=${parsed.data.role} active=${parsed.data.isActive}`);
    sendSuccess(res, mapUser(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

export const analyticsRouter = express.Router();
analyticsRouter.use(requireAuth);

analyticsRouter.get('/events', async (req, res, next) => {
  try {
    const user = req.authUser!;
    const maxItems = Math.min(1000, Math.max(10, Number(req.query.limit || 500)));
    let rows;
    if (user.role === 'SUPER_ADMIN') {
      rows = (
        await query(
          `SELECT e.*, b.owner_id FROM tap_events e
           JOIN businesses b ON b.id = e.business_id
           ORDER BY e.created_at DESC LIMIT $1`,
          [maxItems],
        )
      ).rows;
    } else if (user.role === 'STAFF') {
      rows = (
        await query(
          `SELECT DISTINCT e.*, b.owner_id FROM tap_events e
           JOIN businesses b ON b.id = e.business_id
           LEFT JOIN staff_business_assignments sba ON sba.business_id = b.id
           WHERE b.owner_id = $1 OR sba.staff_id = $1
           ORDER BY e.created_at DESC LIMIT $2`,
          [user.id, maxItems],
        )
      ).rows;
    } else {
      rows = (
        await query(
          `SELECT e.*, b.owner_id FROM tap_events e
           JOIN businesses b ON b.id = e.business_id
           WHERE b.owner_id = $1
           ORDER BY e.created_at DESC LIMIT $2`,
          [user.id, maxItems],
        )
      ).rows;
    }
    sendSuccess(res, rows.map(mapTapEvent));
  } catch (err) {
    next(err);
  }
});

export const notificationsRouter = express.Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const rows = (
      await query(
        'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100',
        [req.authUser!.id],
      )
    ).rows;
    sendSuccess(res, rows.map(mapNotification));
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/', requireRoles('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const parsed = createNotificationSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid notification.');
    await createNotificationRecord(parsed.data.userId, parsed.data.title, parsed.data.message, parsed.data.type);
    sendSuccess(res, { sent: true }, 201);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.authUser!.id,
    ]);
    sendSuccess(res, { read: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.delete('/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.authUser!.id,
    ]);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

export const auditRouter = express.Router();
auditRouter.use(requireAuth, requireRoles('SUPER_ADMIN'));

auditRouter.get('/', async (_req, res, next) => {
  try {
    const rows = (await query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 200')).rows;
    sendSuccess(res, rows.map(mapAuditLog));
  } catch (err) {
    next(err);
  }
});

export const settingsRouter = express.Router();
settingsRouter.use(requireAuth, requireRoles('SUPER_ADMIN'));

settingsRouter.get('/', async (_req, res, next) => {
  try {
    const resSet = await query('SELECT * FROM platform_settings WHERE id = $1 LIMIT 1', ['general']);
    const row = resSet.rows[0];
    sendSuccess(res, {
      siteName: row?.site_name || 'DI NFC',
      tapBaseUrl: row?.tap_base_url || 'https://tap.dakshyaminnovations.in',
      supportWhatsapp: row?.support_whatsapp || '',
      supportPhone: row?.support_phone || '',
      supportEmail: row?.support_email || '',
      defaultCountry: row?.default_country || 'India',
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put('/', async (req, res, next) => {
  try {
    const parsed = platformSettingsSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid settings.');
    const v = parsed.data;
    await query(
      `INSERT INTO platform_settings (id, site_name, tap_base_url, support_whatsapp, support_phone, support_email, default_country, updated_at)
       VALUES ('general', $1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE SET
         site_name = EXCLUDED.site_name,
         tap_base_url = EXCLUDED.tap_base_url,
         support_whatsapp = EXCLUDED.support_whatsapp,
         support_phone = EXCLUDED.support_phone,
         support_email = EXCLUDED.support_email,
         default_country = EXCLUDED.default_country,
         updated_at = NOW()`,
      [
        v.siteName,
        v.tapBaseUrl,
        v.supportWhatsapp || '',
        v.supportPhone || '',
        v.supportEmail || '',
        v.defaultCountry || 'India',
      ],
    );
    await logAudit(req.authUser!, 'SETTINGS_UPDATED', 'PLATFORM_SETTING', 'general', v.tapBaseUrl);
    sendSuccess(res, v);
  } catch (err) {
    next(err);
  }
});
