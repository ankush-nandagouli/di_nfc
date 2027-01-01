import express from 'express';
import { query } from '../db/pool.ts';
import { generateId } from '../auth/password.ts';
import { requireAuth, requireRoles } from '../auth/session.ts';
import { AppError, sendSuccess } from '../middleware/errorHandler.ts';
import {
  canAccessBusiness,
  createNotificationRecord,
  logAudit,
  mapBusiness,
  mapCatalogueItem,
  mapLink,
} from './mappers.ts';
import {
  businessFormSchema,
  businessLinkSchema,
  catalogueItemSchema,
} from '../../packages/shared/schemas/index.ts';
import { DEFAULT_FEATURE_TOGGLES, TEST_WINDOW_MINUTES } from '../../packages/shared/constants/index.ts';

export const businessRouter = express.Router();
businessRouter.use(requireAuth);

businessRouter.get('/', async (req, res, next) => {
  try {
    const user = req.authUser!;
    let bizRows;
    if (user.role === 'SUPER_ADMIN') {
      bizRows = (await query('SELECT * FROM businesses ORDER BY created_at DESC LIMIT 200')).rows;
    } else if (user.role === 'STAFF') {
      bizRows = (
        await query(
          `SELECT DISTINCT b.* FROM businesses b
           LEFT JOIN staff_business_assignments sba ON sba.business_id = b.id
           WHERE b.owner_id = $1 OR sba.staff_id = $1
           ORDER BY b.created_at DESC LIMIT 200`,
          [user.id],
        )
      ).rows;
    } else {
      bizRows = (
        await query('SELECT * FROM businesses WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 100', [
          user.id,
        ])
      ).rows;
    }

    const staffMap = new Map<string, string[]>();
    if (bizRows.length > 0) {
      const ids = bizRows.map((r) => String(r.id));
      const assigns = await query<{ business_id: string; staff_id: string }>(
        'SELECT business_id, staff_id FROM staff_business_assignments WHERE business_id = ANY($1::text[])',
        [ids],
      );
      for (const a of assigns.rows) {
        const list = staffMap.get(a.business_id) || [];
        list.push(a.staff_id);
        staffMap.set(a.business_id, list);
      }
    }

    sendSuccess(
      res,
      bizRows.map((r) => mapBusiness(r, staffMap.get(String(r.id)) || [])),
    );
  } catch (err) {
    next(err);
  }
});

// Create business — starts in 10-minute live test window until Admin/Staff publishes it
businessRouter.post('/', async (req, res, next) => {
  try {
    const user = req.authUser!;
    const parsed = businessFormSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid business details.', parsed.error.issues);
    }
    const v = parsed.data;
    const ownerIdOverride =
      user.role === 'SUPER_ADMIN' && typeof req.body?.ownerId === 'string' && req.body.ownerId.trim()
        ? req.body.ownerId.trim()
        : null;
    const ownerId = ownerIdOverride || user.id;

    const existing = await query('SELECT 1 FROM businesses WHERE slug = $1 LIMIT 1', [v.slug]);
    if (existing.rows.length > 0) {
      throw new AppError(409, 'SLUG_EXISTS', `The slug "/${v.slug}" is already taken.`);
    }

    const id = generateId('biz');
    const testExpiresAt = new Date(Date.now() + TEST_WINDOW_MINUTES * 60_000).toISOString();
    const inserted = await query(
      `INSERT INTO businesses (
         id, owner_id, name, slug, category, description, logo, cover_image,
         phone, whatsapp, email, website, google_review_url, address, city, state, country,
         working_hours, theme_preset, accent_color, business_details, feature_toggles,
         is_published, test_expires_at, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21::jsonb,$22::jsonb,FALSE,$23,$24)
       RETURNING *`,
      [
        id,
        ownerId,
        v.name,
        v.slug,
        v.category,
        v.description || '',
        v.logo || '',
        v.coverImage || '',
        v.phone || '',
        v.whatsapp || '',
        v.email || '',
        v.website || '',
        v.googleReviewUrl || '',
        v.address || '',
        v.city || '',
        v.state || '',
        v.country || 'India',
        v.workingHours || '',
        v.themePreset || 'light',
        v.accentColor || '#D97706',
        JSON.stringify(v.businessDetails || {}),
        JSON.stringify({ ...DEFAULT_FEATURE_TOGGLES, ...(v.featureToggles || {}) }),
        testExpiresAt,
        user.role === 'BUSINESS_OWNER' ? 'ACTIVE' : v.status || 'ACTIVE',
      ],
    );

    const staffIds: string[] = [];
    if (user.role === 'STAFF') {
      await query(
        `INSERT INTO staff_business_assignments (id, staff_id, business_id, assigned_by_id)
         VALUES ($1, $2, $3, $4) ON CONFLICT (staff_id, business_id) DO NOTHING`,
        [generateId('sba'), user.id, id, user.id],
      );
      staffIds.push(user.id);
    }

    await logAudit(user, 'BUSINESS_CREATED', 'BUSINESS', id, `slug=${v.slug} testWindow=10m`);
    if (ownerId !== user.id) {
      await createNotificationRecord(ownerId, 'Business created (10-min test)', `${v.name} is live for 10 minutes of testing until published.`, 'BUSINESS');
    }

    sendSuccess(res, mapBusiness(inserted.rows[0], staffIds), 201);
  } catch (err) {
    next(err);
  }
});

businessRouter.get('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const access = await canAccessBusiness(req.authUser!, id);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this business.');
    const [bizRes, assignRes] = await Promise.all([
      query('SELECT * FROM businesses WHERE id = $1 LIMIT 1', [id]),
      query<{ staff_id: string }>('SELECT staff_id FROM staff_business_assignments WHERE business_id = $1', [id]),
    ]);
    if (bizRes.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    sendSuccess(
      res,
      mapBusiness(
        bizRes.rows[0],
        assignRes.rows.map((r) => r.staff_id),
      ),
    );
  } catch (err) {
    next(err);
  }
});

businessRouter.patch('/:id', async (req, res, next) => {
  try {
    const user = req.authUser!;
    const id = String(req.params.id);
    const access = await canAccessBusiness(user, id);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this business.');

    const currentRes = await query('SELECT * FROM businesses WHERE id = $1 LIMIT 1', [id]);
    if (currentRes.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    const cur = currentRes.rows[0];

    const body = { ...req.body };
    const merged = {
      name: body.name ?? cur.name,
      slug: body.slug ?? cur.slug,
      category: body.category ?? cur.category,
      description: body.description ?? cur.description,
      logo: body.logo ?? cur.logo,
      coverImage: body.coverImage ?? cur.cover_image,
      phone: body.phone ?? cur.phone,
      whatsapp: body.whatsapp ?? cur.whatsapp,
      email: body.email ?? cur.email,
      website: body.website ?? cur.website,
      googleReviewUrl: body.googleReviewUrl ?? cur.google_review_url,
      address: body.address ?? cur.address,
      city: body.city ?? cur.city,
      state: body.state ?? cur.state,
      country: body.country ?? cur.country,
      workingHours: body.workingHours ?? cur.working_hours,
      themePreset: body.themePreset ?? cur.theme_preset,
      accentColor: body.accentColor ?? cur.accent_color,
      businessDetails: body.businessDetails ?? cur.business_details ?? {},
      featureToggles: body.featureToggles ?? cur.feature_toggles ?? DEFAULT_FEATURE_TOGGLES,
      status:
        (user.role === 'SUPER_ADMIN' || user.role === 'STAFF') && body.status ? body.status : cur.status,
    };

    const parsed = businessFormSchema.safeParse(merged);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid update values.');
    }
    const v = parsed.data;
    if (v.slug !== cur.slug) {
      const slugTaken = await query('SELECT 1 FROM businesses WHERE slug = $1 AND id <> $2 LIMIT 1', [v.slug, id]);
      if (slugTaken.rows.length > 0) {
        throw new AppError(409, 'SLUG_EXISTS', `Slug "/${v.slug}" is already used.`);
      }
    }
    const isVerified =
      user.role === 'SUPER_ADMIN' && typeof req.body?.isVerified === 'boolean'
        ? req.body.isVerified
        : Boolean(cur.is_verified);

    const updated = await query(
      `UPDATE businesses SET
         name=$1, slug=$2, category=$3, description=$4, logo=$5, cover_image=$6,
         phone=$7, whatsapp=$8, email=$9, website=$10, google_review_url=$11, address=$12, city=$13,
         state=$14, country=$15, working_hours=$16, theme_preset=$17, accent_color=$18,
         business_details=$19::jsonb, feature_toggles=$20::jsonb,
         status=$21, is_verified=$22, updated_at=NOW()
       WHERE id=$23 RETURNING *`,
      [
        v.name,
        v.slug,
        v.category,
        v.description || '',
        v.logo || '',
        v.coverImage || '',
        v.phone || '',
        v.whatsapp || '',
        v.email || '',
        v.website || '',
        v.googleReviewUrl || '',
        v.address || '',
        v.city || '',
        v.state || '',
        v.country || 'India',
        v.workingHours || '',
        v.themePreset || 'light',
        v.accentColor || '#D97706',
        JSON.stringify(v.businessDetails || {}),
        JSON.stringify({ ...DEFAULT_FEATURE_TOGGLES, ...(v.featureToggles || {}) }),
        v.status || 'ACTIVE',
        isVerified,
        id,
      ],
    );
    await logAudit(user, 'BUSINESS_UPDATED', 'BUSINESS', id, `slug=${v.slug}`);
    const assignRes = await query<{ staff_id: string }>(
      'SELECT staff_id FROM staff_business_assignments WHERE business_id = $1',
      [id],
    );
    sendSuccess(
      res,
      mapBusiness(
        updated.rows[0],
        assignRes.rows.map((r) => r.staff_id),
      ),
    );
  } catch (err) {
    next(err);
  }
});

// Admin / Staff confirms & publishes business permanently online
businessRouter.post('/:id/publish', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const publish = req.body?.publish !== false;
    const updated = await query(
      `UPDATE businesses SET
         is_published = $1,
         test_expires_at = CASE WHEN $1 THEN NULL ELSE NOW() + INTERVAL '10 minutes' END,
         published_at = CASE WHEN $1 THEN NOW() ELSE NULL END,
         published_by_id = CASE WHEN $1 THEN $2 ELSE NULL END,
         status = CASE WHEN $1 THEN 'ACTIVE' ELSE status END,
         updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [publish, req.authUser!.id, id],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    // Also publish any NFC cards attached to this business when confirmed online
    if (publish) {
      await query(
        `UPDATE nfc_cards SET
           is_published = TRUE, test_expires_at = NULL, published_at = NOW(), published_by_id = $1,
           status = CASE WHEN status = 'ASSIGNED' THEN 'ACTIVE' ELSE status END,
           updated_at = NOW()
         WHERE business_id = $2`,
        [req.authUser!.id, id],
      );
      await createNotificationRecord(
        String(updated.rows[0].owner_id),
        'Business published online',
        `${updated.rows[0].name} and linked NFC cards are now permanently live.`,
        'SUCCESS',
      );
    }
    await logAudit(req.authUser!, publish ? 'BUSINESS_PUBLISHED' : 'BUSINESS_UNPUBLISHED', 'BUSINESS', id);
    sendSuccess(res, mapBusiness(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

// Restart 10-minute testing timer for an unpublished business
businessRouter.post('/:id/reset-test', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const updated = await query(
      `UPDATE businesses SET
         is_published = FALSE,
         test_expires_at = NOW() + INTERVAL '10 minutes',
         updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    await logAudit(req.authUser!, 'BUSINESS_TEST_RESET', 'BUSINESS', id, 'window=10m');
    sendSuccess(res, mapBusiness(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

businessRouter.delete('/:id', async (req, res, next) => {
  try {
    const user = req.authUser!;
    const id = String(req.params.id);
    const bizRes = await query<{ owner_id: string; name: string }>(
      'SELECT owner_id, name FROM businesses WHERE id = $1 LIMIT 1',
      [id],
    );
    if (bizRes.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    if (user.role !== 'SUPER_ADMIN' && bizRes.rows[0].owner_id !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the owner or Super Admin can delete a business.');
    }
    await query('DELETE FROM businesses WHERE id = $1', [id]);
    await logAudit(user, 'BUSINESS_DELETED', 'BUSINESS', id, `name=${bizRes.rows[0].name}`);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

businessRouter.post('/:id/staff', requireRoles('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const staffId = String(req.body?.staffId || '').trim();
    if (!staffId) throw new AppError(400, 'VALIDATION_ERROR', 'staffId is required.');
    await query(
      `INSERT INTO staff_business_assignments (id, staff_id, business_id, assigned_by_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (staff_id, business_id) DO NOTHING`,
      [generateId('sba'), staffId, businessId, req.authUser!.id],
    );
    await createNotificationRecord(staffId, 'Business assigned', 'You have been granted access to manage a business profile.', 'BUSINESS');
    await logAudit(req.authUser!, 'STAFF_ASSIGNED', 'BUSINESS', businessId, `staffId=${staffId}`);
    sendSuccess(res, { assigned: true }, 201);
  } catch (err) {
    next(err);
  }
});

businessRouter.delete('/:id/staff/:staffId', requireRoles('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const staffId = String(req.params.staffId);
    await query('DELETE FROM staff_business_assignments WHERE business_id = $1 AND staff_id = $2', [
      businessId,
      staffId,
    ]);
    await logAudit(req.authUser!, 'STAFF_REMOVED', 'BUSINESS', businessId, `staffId=${staffId}`);
    sendSuccess(res, { removed: true });
  } catch (err) {
    next(err);
  }
});

businessRouter.get('/:id/catalogue', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    const rows = (
      await query('SELECT * FROM catalogue_items WHERE business_id = $1 ORDER BY display_order ASC, created_at ASC', [
        businessId,
      ])
    ).rows;
    sendSuccess(res, rows.map(mapCatalogueItem));
  } catch (err) {
    next(err);
  }
});

businessRouter.post('/:id/catalogue', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');

    const parsed = catalogueItemSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid item.');
    }
    const v = parsed.data;
    const price = typeof v.price === 'number' && Number.isFinite(v.price) ? v.price : null;
    const discountPrice =
      typeof v.discountPrice === 'number' && Number.isFinite(v.discountPrice) ? v.discountPrice : null;

    const inserted = await query(
      `INSERT INTO catalogue_items (id, business_id, name, description, price, discount_price, show_price, image, category, availability, display_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        generateId('item'),
        businessId,
        v.name,
        v.description || '',
        price,
        discountPrice,
        v.showPrice ?? true,
        v.image || '',
        v.category || '',
        v.availability || 'IN_STOCK',
        v.displayOrder || 0,
        v.isActive ?? true,
      ],
    );
    sendSuccess(res, mapCatalogueItem(inserted.rows[0]), 201);
  } catch (err) {
    next(err);
  }
});

businessRouter.patch('/:id/catalogue/:itemId', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const itemId = String(req.params.itemId);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    const curRes = await query('SELECT * FROM catalogue_items WHERE id = $1 AND business_id = $2 LIMIT 1', [
      itemId,
      businessId,
    ]);
    if (curRes.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Catalogue item not found.');
    const showPrice = typeof req.body?.showPrice === 'boolean' ? req.body.showPrice : Boolean(curRes.rows[0].show_price);
    const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : Boolean(curRes.rows[0].is_active);
    const updated = await query(
      'UPDATE catalogue_items SET show_price = $1, is_active = $2, updated_at = NOW() WHERE id = $3 AND business_id = $4 RETURNING *',
      [showPrice, isActive, itemId, businessId],
    );
    sendSuccess(res, mapCatalogueItem(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

businessRouter.delete('/:id/catalogue/:itemId', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const itemId = String(req.params.itemId);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    await query('DELETE FROM catalogue_items WHERE id = $1 AND business_id = $2', [itemId, businessId]);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

businessRouter.get('/:id/links', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    const rows = (
      await query('SELECT * FROM business_links WHERE business_id = $1 ORDER BY display_order ASC, created_at ASC', [
        businessId,
      ])
    ).rows;
    sendSuccess(res, rows.map(mapLink));
  } catch (err) {
    next(err);
  }
});

businessRouter.post('/:id/links', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    const parsed = businessLinkSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid link.');
    }
    const v = parsed.data;
    const inserted = await query(
      `INSERT INTO business_links (id, business_id, title, url, icon, display_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [generateId('lnk'), businessId, v.title, v.url, v.icon || 'link', v.displayOrder || 0, v.isActive ?? true],
    );
    sendSuccess(res, mapLink(inserted.rows[0]), 201);
  } catch (err) {
    next(err);
  }
});

businessRouter.delete('/:id/links/:linkId', async (req, res, next) => {
  try {
    const businessId = String(req.params.id);
    const linkId = String(req.params.linkId);
    const access = await canAccessBusiness(req.authUser!, businessId);
    if (!access.allowed) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    await query('DELETE FROM business_links WHERE id = $1 AND business_id = $2', [linkId, businessId]);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
