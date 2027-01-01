import express from 'express';
import { z } from 'zod';
import { query } from '../db/pool.ts';
import { generateId } from '../auth/password.ts';
import { AppError, sendSuccess } from '../middleware/errorHandler.ts';
import { createPrivacyVisitorHash, detectDeviceType, isLikelyBot } from '../utils/security.ts';
import { mapBusiness, mapCatalogueItem, mapLink } from './mappers.ts';
import { DAKSHYAM_LOGO_URL, EVENT_SOURCES, EVENT_TYPES } from '../../packages/shared/constants/index.ts';

const publicEventSchema = z.object({
  businessId: z.string().min(1).max(128),
  cardId: z.string().max(128).optional(),
  source: z.enum(EVENT_SOURCES).default('DIRECT'),
  eventType: z.enum(EVENT_TYPES).default('VIEW'),
  linkId: z.string().max(128).optional(),
  referrer: z.string().max(300).optional().default(''),
});

export const publicRouter = express.Router();

// Public non-sensitive branding & Dakshyam Innovations contact info (for expired / activation pages)
publicRouter.get('/branding', async (_req, res, next) => {
  try {
    const resSet = await query('SELECT site_name, support_whatsapp, support_phone, support_email FROM platform_settings WHERE id = $1 LIMIT 1', [
      'general',
    ]);
    const row = resSet.rows[0];
    sendSuccess(res, {
      siteName: row?.site_name || 'DI NFC',
      logoUrl: DAKSHYAM_LOGO_URL,
      supportWhatsapp: row?.support_whatsapp || '',
      supportPhone: row?.support_phone || '',
      supportEmail: row?.support_email || '',
    });
  } catch (err) {
    next(err);
  }
});

// Permanent NFC / QR redirect token lookup enforcing 10-min test window + card validity date
publicRouter.get('/resolve/:redirectToken', async (req, res, next) => {
  try {
    const token = String(req.params.redirectToken || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(token)) {
      return sendSuccess(res, { state: 'NOT_FOUND' });
    }

    const cardRes = await query(
      `SELECT c.id, c.serial_number, c.card_type, c.status, c.business_id, c.redirect_token,
              c.is_published AS c_published, c.valid_until AS c_valid_until, c.test_expires_at AS c_test_expires_at,
              b.id AS b_id, b.slug AS b_slug, b.name AS b_name, b.status AS b_status,
              b.is_published AS b_published, b.test_expires_at AS b_test_expires_at
       FROM nfc_cards c
       LEFT JOIN businesses b ON b.id = c.business_id
       WHERE c.redirect_token = $1
       LIMIT 1`,
      [token],
    );

    if (cardRes.rows.length === 0) {
      return sendSuccess(res, { state: 'NOT_FOUND' });
    }
    const row = cardRes.rows[0];
    const now = Date.now();

    // Check card validity date first — expired cards show Dakshyam Innovations contact page ONLY
    if (row.c_valid_until && new Date(String(row.c_valid_until)).getTime() <= now) {
      return sendSuccess(res, { state: 'EXPIRED' });
    }

    const blockedStatuses = new Set(['LOST', 'DAMAGED', 'SUSPENDED', 'RETIRED', 'INACTIVE']);
    if (blockedStatuses.has(String(row.status))) {
      return sendSuccess(res, { state: 'NEEDS_ACTIVATION' });
    }
    if (!row.business_id || !row.b_id) {
      return sendSuccess(res, { state: 'UNASSIGNED' });
    }
    if (row.b_status !== 'ACTIVE') {
      return sendSuccess(res, { state: 'NEEDS_ACTIVATION' });
    }

    // Check publish / 10-minute test window on card & business
    const cardPublished = Boolean(row.c_published);
    const bizPublished = Boolean(row.b_published);
    const cardTestMs = row.c_test_expires_at ? new Date(String(row.c_test_expires_at)).getTime() : 0;
    const bizTestMs = row.b_test_expires_at ? new Date(String(row.b_test_expires_at)).getTime() : 0;

    if (!cardPublished && cardTestMs > 0 && cardTestMs <= now) {
      return sendSuccess(res, { state: 'NEEDS_ACTIVATION' });
    }
    if (!bizPublished && bizTestMs > 0 && bizTestMs <= now) {
      return sendSuccess(res, { state: 'NEEDS_ACTIVATION' });
    }
    if (!cardPublished && cardTestMs === 0 && !bizPublished && bizTestMs === 0) {
      return sendSuccess(res, { state: 'NEEDS_ACTIVATION' });
    }

    const testMode = !cardPublished || !bizPublished;
    const testExpiresAt = testMode
      ? new Date(Math.min(...[cardTestMs, bizTestMs].filter((t) => t > now))).toISOString()
      : null;

    return sendSuccess(res, {
      state: 'ACTIVE',
      testMode,
      testExpiresAt,
      card: { id: row.id },
      business: { id: row.b_id, slug: row.b_slug },
    });
  } catch (err) {
    next(err);
  }
});

// Public business digital card profile by slug (excludes internal owner_id/audit/private fields)
publicRouter.get('/businesses/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    const cardId = typeof req.query.card === 'string' ? req.query.card.trim() : '';

    // If accessed through a physical card, verify card validity date
    if (cardId) {
      const cardCheck = await query(
        'SELECT status, valid_until, is_published, test_expires_at FROM nfc_cards WHERE id = $1 LIMIT 1',
        [cardId],
      );
      if (cardCheck.rows.length > 0) {
        const c = cardCheck.rows[0];
        const now = Date.now();
        if (c.valid_until && new Date(String(c.valid_until)).getTime() <= now) {
          throw new AppError(403, 'CARD_EXPIRED', 'This card validity period has ended. Contact Dakshyam Innovations to activate it.');
        }
        const blocked = new Set(['LOST', 'DAMAGED', 'SUSPENDED', 'RETIRED', 'INACTIVE']);
        if (blocked.has(String(c.status))) {
          throw new AppError(403, 'NEEDS_ACTIVATION', 'Card needs attention. Contact Dakshyam Innovations to activate it.');
        }
        if (!c.is_published && c.test_expires_at && new Date(String(c.test_expires_at)).getTime() <= now) {
          throw new AppError(403, 'NEEDS_ACTIVATION', 'Test window ended. Contact Dakshyam Innovations to publish this card.');
        }
      }
    }

    const bizRes = await query(
      `SELECT id, owner_id, name, slug, category, description, logo, cover_image,
              phone, whatsapp, email, website, google_review_url, address, city, state, country,
              working_hours, theme_preset, accent_color, business_details, feature_toggles,
              is_verified, is_published, test_expires_at, published_at, status, created_at, updated_at
       FROM businesses
       WHERE slug = $1 AND status = 'ACTIVE'
       LIMIT 1`,
      [slug],
    );
    if (bizRes.rows.length === 0) {
      throw new AppError(404, 'NOT_FOUND', 'No active business card exists for this slug.');
    }
    const biz = bizRes.rows[0];
    const now = Date.now();
    const testMs = biz.test_expires_at ? new Date(String(biz.test_expires_at)).getTime() : 0;

    if (!biz.is_published && (testMs === 0 || testMs <= now)) {
      throw new AppError(403, 'NEEDS_ACTIVATION', 'This profile is pending activation. Contact Dakshyam Innovations to publish it.');
    }

    const [linksRes, itemsRes] = await Promise.all([
      query(
        `SELECT * FROM business_links WHERE business_id = $1 AND is_active = TRUE ORDER BY display_order ASC, created_at ASC`,
        [biz.id],
      ),
      query(
        `SELECT * FROM catalogue_items WHERE business_id = $1 AND is_active = TRUE ORDER BY display_order ASC, created_at ASC`,
        [biz.id],
      ),
    ]);

    const publicBiz = mapBusiness(biz);
    // Strip ownerId from public visitor response to prevent leaking internal user IDs
    const { ownerId: _omit, staffIds: _omitStaff, ...safePublicBusiness } = publicBiz;

    sendSuccess(res, {
      business: safePublicBusiness,
      testMode: !biz.is_published && testMs > now,
      testExpiresAt: !biz.is_published && testMs > now ? new Date(testMs).toISOString() : null,
      links: linksRes.rows.map(mapLink),
      items: itemsRes.rows.map(mapCatalogueItem),
    });
  } catch (err) {
    next(err);
  }
});

// Public privacy-preserving tap & click event ingestion
publicRouter.post('/events', async (req, res, next) => {
  try {
    const parsed = publicEventSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid event payload.');
    }
    const d = parsed.data;
    const ua = String(req.headers['user-agent'] || '').slice(0, 300);
    if (isLikelyBot(ua)) {
      return sendSuccess(res, { recorded: false, reason: 'bot_ignored' });
    }

    const bizCheck = await query<{ id: string }>(
      `SELECT id FROM businesses WHERE id = $1 AND status = 'ACTIVE' LIMIT 1`,
      [d.businessId],
    );
    if (bizCheck.rows.length === 0) {
      return sendSuccess(res, { recorded: false });
    }

    let validCardId: string | null = null;
    if (d.cardId) {
      const cardCheck = await query<{ id: string }>(
        `SELECT id FROM nfc_cards WHERE id = $1 AND business_id = $2 LIMIT 1`,
        [d.cardId, d.businessId],
      );
      if (cardCheck.rows.length > 0) {
        validCardId = cardCheck.rows[0].id;
        await query('UPDATE nfc_cards SET last_used_at = NOW() WHERE id = $1', [validCardId]);
      }
    }

    let validLinkId: string | null = null;
    if (d.linkId) {
      const linkCheck = await query<{ id: string }>(
        `SELECT id FROM business_links WHERE id = $1 AND business_id = $2 LIMIT 1`,
        [d.linkId, d.businessId],
      );
      if (linkCheck.rows.length > 0) {
        validLinkId = linkCheck.rows[0].id;
        await query(
          `INSERT INTO link_clicks (id, business_id, link_id, source) VALUES ($1, $2, $3, $4)`,
          [generateId('clk'), d.businessId, validLinkId, d.source],
        );
      }
    }

    const dayKey = new Date().toISOString().slice(0, 10);
    const visitorHash = createPrivacyVisitorHash(`${req.ip || 'anon'}:${ua}`, dayKey);
    await query(
      `INSERT INTO tap_events (id, business_id, card_id, source, event_type, link_id, visitor_fingerprint_hash, device_type, referrer, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        generateId('evt'),
        d.businessId,
        validCardId,
        d.source,
        d.eventType,
        validLinkId,
        visitorHash,
        detectDeviceType(ua),
        d.referrer.slice(0, 300),
        ua,
      ],
    );

    sendSuccess(res, { recorded: true }, 201);
  } catch (err) {
    next(err);
  }
});
