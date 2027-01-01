import express from 'express';
import { z } from 'zod';
import { query } from '../db/pool.ts';
import { generateId, generateRedirectToken } from '../auth/password.ts';
import { requireAuth, requireRoles } from '../auth/session.ts';
import { AppError, sendSuccess } from '../middleware/errorHandler.ts';
import { createNotificationRecord, logAudit, mapCard } from './mappers.ts';
import { nfcCardCreateSchema, nfcCardStatusSchema } from '../../packages/shared/schemas/index.ts';
import { CARD_TYPES, TEST_WINDOW_MINUTES } from '../../packages/shared/constants/index.ts';

const bulkSchema = z.object({
  serialNumbers: z.array(z.string().trim().regex(/^[a-zA-Z0-9_-]{3,40}$/)).min(1).max(50),
  cardType: z.enum(CARD_TYPES).default('NTAG213'),
});

const writeSchema = z.object({
  verified: z.boolean().default(false),
  nfcUid: z.string().trim().max(64).optional(),
});

const validitySchema = z.object({
  validUntil: z.string().trim().max(64).nullable(),
});

function parseValidUntil(raw?: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new AppError(400, 'INVALID_DATE', 'Provide a valid expiry date.');
  return d.toISOString();
}

export const cardRouter = express.Router();
cardRouter.use(requireAuth);

cardRouter.get('/', async (req, res, next) => {
  try {
    const user = req.authUser!;
    let rows;
    if (user.role === 'SUPER_ADMIN' || user.role === 'STAFF') {
      rows = (
        await query(
          `SELECT c.*, b.slug AS business_slug, b.name AS business_name, b.owner_id
           FROM nfc_cards c
           LEFT JOIN businesses b ON b.id = c.business_id
           ORDER BY c.created_at DESC LIMIT 300`,
        )
      ).rows;
    } else {
      rows = (
        await query(
          `SELECT c.*, b.slug AS business_slug, b.name AS business_name, b.owner_id
           FROM nfc_cards c
           JOIN businesses b ON b.id = c.business_id
           WHERE b.owner_id = $1
           ORDER BY c.created_at DESC LIMIT 200`,
          [user.id],
        )
      ).rows;
    }
    sendSuccess(res, rows.map(mapCard));
  } catch (err) {
    next(err);
  }
});

cardRouter.post('/', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = nfcCardCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid card input.');
    }
    const v = parsed.data;
    const dup = await query('SELECT 1 FROM nfc_cards WHERE serial_number = $1 LIMIT 1', [v.serialNumber]);
    if (dup.rows.length > 0) {
      throw new AppError(409, 'SERIAL_EXISTS', `Card serial "${v.serialNumber}" is already registered.`);
    }

    const businessId = v.businessId || null;
    if (businessId) {
      const bizCheck = await query('SELECT 1 FROM businesses WHERE id = $1 LIMIT 1', [businessId]);
      if (bizCheck.rows.length === 0) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Target business not found.');
    }

    const validUntil = parseValidUntil(v.validUntil);
    const id = generateId('crd');
    const token = generateRedirectToken();
    const status = businessId ? 'ASSIGNED' : 'UNASSIGNED';
    const testExpiresAt = businessId ? new Date(Date.now() + TEST_WINDOW_MINUTES * 60_000).toISOString() : null;

    const inserted = await query(
      `INSERT INTO nfc_cards (
         id, serial_number, nfc_uid, card_type, business_id, redirect_token, status,
         is_published, valid_until, test_expires_at, assigned_at, created_by_id, assigned_by_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        id,
        v.serialNumber,
        v.nfcUid || '',
        v.cardType,
        businessId,
        token,
        status,
        validUntil,
        testExpiresAt,
        businessId ? new Date().toISOString() : null,
        req.authUser!.id,
        businessId ? req.authUser!.id : null,
      ],
    );
    await logAudit(req.authUser!, 'CARD_REGISTERED', 'NFC_CARD', id, `serial=${v.serialNumber}`);
    sendSuccess(res, mapCard(inserted.rows[0]), 201);
  } catch (err) {
    next(err);
  }
});

cardRouter.post('/bulk', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = bulkSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Provide 1–50 valid serial numbers.');
    }
    let createdCount = 0;
    for (const serial of parsed.data.serialNumbers) {
      const id = generateId('crd');
      const token = generateRedirectToken();
      const inserted = await query(
        `INSERT INTO nfc_cards (id, serial_number, card_type, redirect_token, status, is_published, created_by_id)
         VALUES ($1,$2,$3,$4,'UNASSIGNED',FALSE,$5)
         ON CONFLICT (serial_number) DO NOTHING
         RETURNING id`,
        [id, serial, parsed.data.cardType, token, req.authUser!.id],
      );
      if (inserted.rows.length > 0) createdCount += 1;
    }
    await logAudit(req.authUser!, 'CARDS_BULK_IMPORTED', 'NFC_CARD', 'bulk', `created=${createdCount}`);
    sendSuccess(res, { createdCount }, 201);
  } catch (err) {
    next(err);
  }
});

// Assigning a business to an NFC card starts a 10-minute test timer until Admin/Staff confirms publish
cardRouter.post('/:id/assign', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const cardId = String(req.params.id);
    const businessId = String(req.body?.businessId || '').trim();
    if (!businessId) throw new AppError(400, 'VALIDATION_ERROR', 'businessId is required.');

    const bizRes = await query<{ id: string; name: string; slug: string; owner_id: string }>(
      'SELECT id, name, slug, owner_id FROM businesses WHERE id = $1 LIMIT 1',
      [businessId],
    );
    if (bizRes.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found.');
    const biz = bizRes.rows[0];
    const validUntil = req.body?.validUntil !== undefined ? parseValidUntil(req.body.validUntil) : undefined;
    const testExpiresAt = new Date(Date.now() + TEST_WINDOW_MINUTES * 60_000).toISOString();

    const updated = await query(
      `UPDATE nfc_cards SET
         business_id = $1,
         status = 'ASSIGNED',
         is_published = FALSE,
         test_expires_at = $2,
         valid_until = CASE WHEN $3::boolean THEN $4::timestamptz ELSE valid_until END,
         assigned_at = NOW(),
         assigned_by_id = $5,
         updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [biz.id, testExpiresAt, validUntil !== undefined, validUntil ?? null, req.authUser!.id, cardId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');

    await createNotificationRecord(
      biz.owner_id,
      'NFC card assigned (10-min test)',
      `A physical NFC card was linked to ${biz.name} for 10 minutes of testing until published.`,
      'CARD',
    );
    await logAudit(req.authUser!, 'CARD_ASSIGNED', 'NFC_CARD', cardId, `business=${biz.slug} testWindow=10m`);
    sendSuccess(res, mapCard({ ...updated.rows[0], business_slug: biz.slug, business_name: biz.name, owner_id: biz.owner_id }));
  } catch (err) {
    next(err);
  }
});

// Publish / confirm NFC card online permanently (also publishes linked business if still in test)
cardRouter.post('/:id/publish', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const cardId = String(req.params.id);
    const updated = await query(
      `UPDATE nfc_cards SET
         is_published = TRUE,
         test_expires_at = NULL,
         published_at = NOW(),
         published_by_id = $1,
         status = 'ACTIVE',
         updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [req.authUser!.id, cardId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');
    const card = updated.rows[0];
    if (card.business_id) {
      await query(
        `UPDATE businesses SET
           is_published = TRUE, test_expires_at = NULL, published_at = NOW(), published_by_id = $1,
           status = 'ACTIVE', updated_at = NOW()
         WHERE id = $2`,
        [req.authUser!.id, card.business_id],
      );
    }
    await logAudit(req.authUser!, 'CARD_PUBLISHED', 'NFC_CARD', cardId, `serial=${card.serial_number}`);
    sendSuccess(res, mapCard(card));
  } catch (err) {
    next(err);
  }
});

// Update card validity expiry date
cardRouter.patch('/:id/validity', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = validitySchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid validity payload.');
    const validUntil = parseValidUntil(parsed.data.validUntil);
    const cardId = String(req.params.id);
    const updated = await query(
      'UPDATE nfc_cards SET valid_until = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [validUntil, cardId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');
    await logAudit(req.authUser!, 'CARD_VALIDITY_UPDATED', 'NFC_CARD', cardId, `validUntil=${validUntil || 'none'}`);
    sendSuccess(res, mapCard(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

cardRouter.patch('/:id/status', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = nfcCardStatusSchema.safeParse(req.body?.status);
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid card status.');
    const cardId = String(req.params.id);
    const updated = await query(
      'UPDATE nfc_cards SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [parsed.data, cardId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');
    await logAudit(req.authUser!, 'CARD_STATUS_CHANGED', 'NFC_CARD', cardId, `status=${parsed.data}`);
    sendSuccess(res, mapCard(updated.rows[0]));
  } catch (err) {
    next(err);
  }
});

cardRouter.post('/:id/write', requireRoles('SUPER_ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = writeSchema.safeParse(req.body || {});
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid write payload.');
    const cardId = String(req.params.id);
    const { verified, nfcUid } = parsed.data;
    const updated = await query(
      `UPDATE nfc_cards SET
         status = $1,
         is_published = CASE WHEN $2 THEN TRUE ELSE is_published END,
         test_expires_at = CASE WHEN $2 THEN NULL ELSE test_expires_at END,
         published_at = CASE WHEN $2 THEN NOW() ELSE published_at END,
         published_by_id = CASE WHEN $2 THEN $4 ELSE published_by_id END,
         written_at = NOW(),
         verified_at = CASE WHEN $2 THEN NOW() ELSE verified_at END,
         nfc_uid = COALESCE(NULLIF($3, ''), nfc_uid),
         write_count = write_count + 1,
         updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [verified ? 'ACTIVE' : 'ASSIGNED', verified, nfcUid || '', req.authUser!.id, cardId],
    );
    if (updated.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');
    const card = updated.rows[0];
    if (verified && card.business_id) {
      await query(
        `UPDATE businesses SET is_published = TRUE, test_expires_at = NULL, published_at = NOW(), published_by_id = $1 WHERE id = $2`,
        [req.authUser!.id, card.business_id],
      );
      const bizRes = await query<{ owner_id: string }>('SELECT owner_id FROM businesses WHERE id = $1 LIMIT 1', [
        card.business_id,
      ]);
      if (bizRes.rows[0]) {
        await createNotificationRecord(
          bizRes.rows[0].owner_id,
          'NFC card activated & published',
          `Card ${card.serial_number} is written, verified, and live.`,
          'SUCCESS',
        );
      }
    }
    await logAudit(
      req.authUser!,
      verified ? 'CARD_WRITTEN_VERIFIED' : 'CARD_WRITTEN',
      'NFC_CARD',
      cardId,
      `serial=${card.serial_number}`,
    );
    sendSuccess(res, mapCard(card));
  } catch (err) {
    next(err);
  }
});

cardRouter.delete('/:id', requireRoles('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const cardId = String(req.params.id);
    const del = await query<{ serial_number: string }>(
      'DELETE FROM nfc_cards WHERE id = $1 RETURNING serial_number',
      [cardId],
    );
    if (del.rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'NFC card not found.');
    await logAudit(req.authUser!, 'CARD_DELETED', 'NFC_CARD', cardId, `serial=${del.rows[0].serial_number}`);
    sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});
