import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool, query } from '../db/pool.ts';
import { generateId, hashPassword, verifyPassword } from '../auth/password.ts';
import {
  clearSessionCookie,
  createSession,
  extractRawToken,
  requireAuth,
  revokeAllUserSessions,
  revokeSessionByToken,
} from '../auth/session.ts';
import { AppError, sendSuccess } from '../middleware/errorHandler.ts';
import { logAudit, mapUser } from './mappers.ts';
import { profileUpdateSchema } from '../../packages/shared/schemas/index.ts';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try again later.' },
  },
});

const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email required').max(200),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(200),
});

export const authRouter = express.Router();

// Check whether initial Super Admin setup is needed (no users with SUPER_ADMIN role yet)
authRouter.get('/status', async (_req, res, next) => {
  try {
    const resCount = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE role = 'SUPER_ADMIN'`,
    );
    const needsSetup = Number(resCount.rows[0]?.count || '0') === 0;
    sendSuccess(res, { needsSetup });
  } catch (err) {
    next(err);
  }
});

// One-time atomic first-run Super Admin setup (locks itself permanently once an admin exists)
authRouter.post('/setup', authLimiter, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid input.', parsed.error.issues);
    }

    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const existing = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE role = 'SUPER_ADMIN'`,
    );
    if (Number(existing.rows[0]?.count || '0') > 0) {
      await client.query('ROLLBACK');
      throw new AppError(403, 'SETUP_LOCKED', 'Super Admin account has already been configured.');
    }

    const email = parsed.data.email.toLowerCase();
    const id = generateId('usr');
    const hash = hashPassword(parsed.data.password);
    const inserted = await client.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, is_active, email_verified_at)
       VALUES ($1, $2, $3, $4, $5, 'SUPER_ADMIN', TRUE, NOW())
       RETURNING id, name, email, phone, role, is_active, created_at, updated_at`,
      [id, parsed.data.name, email, parsed.data.phone || '', hash],
    );
    await client.query('COMMIT');

    const user = mapUser(inserted.rows[0]);
    const rawToken = await createSession(req, res, user.id);
    await logAudit(
      { id: user.id, name: user.name, email: user.email, phone: user.phone, role: 'SUPER_ADMIN', isActive: true },
      'SUPER_ADMIN_CLAIMED',
      'USER',
      user.id,
      'Initial first-run setup',
    );
    const isMobile = String(req.headers['x-client-type'] || '').toLowerCase() === 'mobile';
    sendSuccess(res, isMobile ? { user, token: rawToken } : { user }, 201);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    next(err);
  } finally {
    client.release();
  }
});

// Public Business Owner registration
authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid input.', parsed.error.issues);
    }
    const email = parsed.data.email.toLowerCase();
    const exists = await query('SELECT 1 FROM users WHERE email = $1 LIMIT 1', [email]);
    if (exists.rows.length > 0) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const id = generateId('usr');
    const hash = hashPassword(parsed.data.password);
    const inserted = await query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5, 'BUSINESS_OWNER', TRUE)
       RETURNING id, name, email, phone, role, is_active, created_at, updated_at`,
      [id, parsed.data.name, email, parsed.data.phone || '', hash],
    );
    const user = mapUser(inserted.rows[0]);
    const rawToken = await createSession(req, res, user.id);
    await logAudit(
      { id: user.id, name: user.name, email: user.email, phone: user.phone, role: 'BUSINESS_OWNER', isActive: true },
      'USER_REGISTERED',
      'USER',
      user.id,
    );
    const isMobile = String(req.headers['x-client-type'] || '').toLowerCase() === 'mobile';
    sendSuccess(res, isMobile ? { user, token: rawToken } : { user }, 201);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid email and password.');
    }
    const email = parsed.data.email.toLowerCase();
    const result = await query(
      `SELECT id, name, email, phone, password_hash, role, is_active, created_at, updated_at
       FROM users WHERE email = $1 LIMIT 1`,
      [email],
    );
    if (result.rows.length === 0) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    const row = result.rows[0];
    if (!verifyPassword(parsed.data.password, String(row.password_hash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    if (!row.is_active) {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended by an administrator.');
    }
    const user = mapUser(row);
    const rawToken = await createSession(req, res, user.id);
    const isMobile = String(req.headers['x-client-type'] || '').toLowerCase() === 'mobile';
    sendSuccess(res, isMobile ? { user, token: rawToken } : { user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const { token } = extractRawToken(req);
    if (token) await revokeSessionByToken(token);
    clearSessionCookie(req, res);
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res) => {
  sendSuccess(res, { user: req.authUser });
});

authRouter.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid profile data.');
    }
    const updated = await query(
      `UPDATE users SET name = $1, phone = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING id, name, email, phone, role, is_active, created_at, updated_at`,
      [parsed.data.name, parsed.data.phone || '', req.authUser!.id],
    );
    sendSuccess(res, { user: mapUser(updated.rows[0]) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid password input.');
    }
    const rowRes = await query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1 LIMIT 1',
      [req.authUser!.id],
    );
    if (!rowRes.rows[0] || !verifyPassword(parsed.data.currentPassword, rowRes.rows[0].password_hash)) {
      throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect.');
    }
    const newHash = hashPassword(parsed.data.newPassword);
    await query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
      newHash,
      req.authUser!.id,
    ]);
    // Revoke all other active sessions
    await revokeAllUserSessions(req.authUser!.id, req.sessionId);
    await logAudit(req.authUser!, 'PASSWORD_CHANGED', 'USER', req.authUser!.id);
    sendSuccess(res, { updated: true });
  } catch (err) {
    next(err);
  }
});
