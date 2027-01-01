import pg from 'pg';
import { env } from '../config/env.ts';

const { Pool } = pg;

function shouldUseSsl(connectionString: string): boolean {
  if (!connectionString) return false;
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === 'postgres') return false;
    return true;
  } catch {
    return true;
  }
}

export const pool = new Pool({
  connectionString: env.DATABASE_URL || undefined,
  ssl: shouldUseSsl(env.DATABASE_URL) ? { rejectUnauthorized: false } : false,
  max: process.env.VERCEL ? 3 : 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  if (!env.isDatabaseConfigured) {
    throw new Error('DATABASE_URL is not configured on the server.');
  }
  return pool.query<T>(text, params);
}

export async function pingDatabase(): Promise<boolean> {
  if (!env.isDatabaseConfigured) return false;
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
