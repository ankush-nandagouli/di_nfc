import crypto from 'crypto';

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(String(raw || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function cleanVcardField(value: unknown): string {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/([\\;,])/g, '\\$1')
    .trim();
}

export function sanitizeFilename(value: string, fallback = 'di-nfc'): string {
  const cleaned = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || fallback;
}

export function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function detectDeviceType(userAgent: string): string {
  const ua = String(userAgent || '').toLowerCase();
  if (ua.includes('iphone')) return 'iPhone';
  if (ua.includes('ipad')) return 'iPad';
  if (ua.includes('android')) return 'Android';
  if (ua.includes('macintosh') || ua.includes('windows') || ua.includes('linux')) return 'Desktop';
  return 'Other';
}

export function isLikelyBot(userAgent: string): boolean {
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return true;
  return /(bot|crawl|spider|slurp|mediapartners|facebookexternalhit|preview|curl|wget|headless|lighthouse)/i.test(
    ua,
  );
}

export function createPrivacyVisitorHash(saltSeed: string, dayKey: string): string {
  return crypto.createHash('sha256').update(`${saltSeed}:${dayKey}`).digest('hex').slice(0, 24);
}
