import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

describe('DI NFC Production API v2 (Supabase PostgreSQL)', () => {
  it('returns health payload with live PostgreSQL connectivity status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('di-nfc-api');
    expect(res.body.data.database).toBe('postgresql-connected');
  });

  it('serves OpenAPI specification JSON', async () => {
    const res = await request(app).get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBeDefined();
    expect(res.body.paths['/auth/login']).toBeDefined();
  });

  it('returns auth setup status from PostgreSQL', async () => {
    const res = await request(app).get('/api/v1/auth/status');
    expect(res.status).toBe(200);
    expect(typeof res.body.data.needsSetup).toBe('boolean');
  });

  it('returns device detection info', async () => {
    const res = await request(app)
      .get('/api/v1/utils/device')
      .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
    expect(res.status).toBe(200);
    expect(res.body.data.deviceType).toBe('iPhone');
    expect(res.body.data.isLikelyBot).toBe(false);
  });

  it('generates SVG QR code for valid HTTPS URL', async () => {
    const res = await request(app)
      .get('/api/v1/qr/generate?data=https://dakshyaminnovations.in&format=svg')
      .buffer(true)
      .parse((r, cb) => {
        let data = '';
        r.setEncoding('utf8');
        r.on('data', (chunk) => {
          data += chunk;
        });
        r.on('end', () => cb(null, data));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
    expect(String(res.body)).toContain('<svg');
  });

  it('generates PNG QR code for valid HTTPS URL', async () => {
    const res = await request(app).get('/api/v1/qr/generate?data=https://dakshyaminnovations.in&format=png&size=200');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/png');
  });

  it('rejects javascript: URL in QR generator', async () => {
    const res = await request(app).get('/api/v1/qr/generate?data=javascript:alert(1)');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_URL');
  });

  it('sanitizes CRLF and reserved characters in generated vCard', async () => {
    const res = await request(app).post('/api/v1/vcard').send({
      name: 'Cafe\r\nInjected;Name',
      slug: 'my-cafe',
      phone: '+91 9876543210',
      website: 'javascript:alert(1)',
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/vcard');
    expect(res.text).toContain('FN:Cafe Injected\\;Name');
    expect(res.text).not.toContain('javascript:');
  });

  it('returns NOT_FOUND for unknown NFC redirect token', async () => {
    const res = await request(app).get('/api/v1/public/resolve/nonexistent99');
    expect(res.status).toBe(200);
    expect(res.body.data.state).toBe('NOT_FOUND');
  });

  it('returns 404 for unknown public business slug', async () => {
    const res = await request(app).get('/api/v1/public/businesses/does-not-exist-xyz');
    expect(res.status).toBe(404);
  });

  it('rejects unauthenticated requests to /media/sign and /media/upload', async () => {
    const signRes = await request(app).post('/api/v1/media/sign').send({ folder: 'di_nfc/logos' });
    expect(signRes.status).toBe(401);
    const upRes = await request(app).post('/api/v1/media/upload').send({ folder: 'di_nfc/logos', dataUrl: 'data:image/webp;base64,AAAA' });
    expect(upRes.status).toBe(401);
  });

  it('returns public Dakshyam Innovations branding details safely', async () => {
    const res = await request(app).get('/api/v1/public/branding');
    expect(res.status).toBe(200);
    expect(res.body.data.logoUrl).toContain('cloudinary.com');
    expect(res.body.data.siteName).toBeTruthy();
  });

  it('returns 404 for invalid WebP media asset ID', async () => {
    const res = await request(app).get('/api/v1/media/not-a-valid-id');
    expect(res.status).toBe(404);
  });

  it('rejects unauthenticated requests to publish and validity endpoints', async () => {
    const pubBiz = await request(app).post('/api/v1/businesses/biz_123/publish').send({ publish: true });
    expect(pubBiz.status).toBe(401);
    const pubCard = await request(app).post('/api/v1/cards/card_123/publish');
    expect(pubCard.status).toBe(401);
    const valCard = await request(app).patch('/api/v1/cards/card_123/validity').send({ validUntil: null });
    expect(valCard.status).toBe(401);
  });

  it('rejects unauthenticated requests to protected REST resources', async () => {
    const endpoints = [
      '/api/v1/auth/me',
      '/api/v1/users',
      '/api/v1/businesses',
      '/api/v1/cards',
      '/api/v1/analytics/events',
      '/api/v1/notifications',
      '/api/v1/audit',
      '/api/v1/settings',
    ];
    for (const ep of endpoints) {
      const res = await request(app).get(ep);
      expect(res.status).toBe(401);
    }
  });
});
