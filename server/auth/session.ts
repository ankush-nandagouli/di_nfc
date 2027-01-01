import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { query } from '../db/pool.ts';
import { generateId, hashSessionToken } from './password.ts';
import type { UserRole } from '../../packages/shared/constants/index.ts';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      sessionId?: string;
    }
  }
}

function isSecureRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || proto === 'https' || env.NODE_ENV === 'production';
}

export function setSessionCookie(req: Request, res: Response, rawToken: string, expiresAt: Date) {
  const parts = [
    `${env.SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Expires=${expiresAt.toUTCString()}`,
    `Max-Age=${Math.floor((expiresAt.getTime() - Date.now()) / 1000)}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const parts = [
    `${env.SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function createSession(req: Request, res: Response, userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const id = generateId('ses');
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_DAYS * 86_400_000);
  const ua = String(req.headers['user-agent'] || '').slice(0, 300);

  await query(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, userId, tokenHash, ua, expiresAt.toISOString()],
  );

  setSessionCookie(req, res, rawToken, expiresAt);
  return rawToken;
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  if (!rawToken) return;
  await query('DELETE FROM sessions WHERE token_hash = $1', [hashSessionToken(rawToken)]);
}

export async function revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  if (exceptSessionId) {
    await query('DELETE FROM sessions WHERE user_id = $1 AND id <> $2', [userId, exceptSessionId]);
  } else {
    await query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  }
}

function extractRawToken(req: Request): { token: string | null; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return { token: t, fromCookie: false };
  }
  const cookieToken = (req.cookies as Record<string, string> | undefined)?.[env.SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

export function verifyCsrfForCookieMutation(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
  const { fromCookie } = extractRawToken(req);
  if (!fromCookie) return next();

  const xrw = String(req.headers['x-requested-with'] || '');
  if (xrw === 'DI-NFC') return next();

  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return next();
    } catch {
      // fall through to reject
    }
  }

  return res.status(403).json({
    success: false,
    error: { code: 'CSRF_REJECTED', message: 'Request origin or CSRF header could not be verified.' },
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const { token } = extractRawToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }

    const tokenHash = hashSessionToken(token);
    const result = await query<{
      session_id: string;
      id: string;
      name: string;
      email: string;
      phone: string;
      role: UserRole;
      is_active: boolean;
      expires_at: string;
    }>(
      `SELECT s.id AS session_id, s.expires_at, u.id, u.name, u.email, u.phone, u.role, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
       LIMIT 1`,
      [tokenHash],
    );

    if (result.rows.length === 0) {
      clearSessionCookie(req, res);
      return res.status(401).json({
        success: false,
        error: { code: 'SESSION_INVALID', message: 'Your session is invalid or expired.' },
      });
    }

    const row = result.rows[0];
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await query('DELETE FROM sessions WHERE id = $1', [row.session_id]);
      clearSessionCookie(req, res);
      return res.status(401).json({
        success: false,
        error: { code: 'SESSION_EXPIRED', message: 'Your session has expired. Please sign in again.' },
      });
    }

    if (!row.is_active) {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_SUSPENDED', message: 'Your account has been suspended.' },
      });
    }

    req.authUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      isActive: row.is_active,
    };
    req.sessionId = row.session_id;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }
    if (!roles.includes(req.authUser.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' },
      });
    }
    return next();
  };
}

export { extractRawToken };
