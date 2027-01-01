import { query } from '../db/pool.ts';
import { generateId } from '../auth/password.ts';
import type { AuthUser } from '../auth/session.ts';
import { DEFAULT_FEATURE_TOGGLES, type NotificationType } from '../../packages/shared/constants/index.ts';

export function mapUser(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone || ''),
    role: String(row.role),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapBusiness(row: Record<string, unknown>, staffIds: string[] = []) {
  const rawDetails = (row.business_details && typeof row.business_details === 'object' ? row.business_details : {}) as Record<string, unknown>;
  const details: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawDetails)) {
    if (typeof v === 'string') details[k] = v;
  }
  const rawToggles = (row.feature_toggles && typeof row.feature_toggles === 'object' ? row.feature_toggles : {}) as Record<string, unknown>;
  const toggles = { ...DEFAULT_FEATURE_TOGGLES };
  for (const key of Object.keys(DEFAULT_FEATURE_TOGGLES) as (keyof typeof DEFAULT_FEATURE_TOGGLES)[]) {
    if (typeof rawToggles[key] === 'boolean') toggles[key] = rawToggles[key];
  }

  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    name: String(row.name),
    slug: String(row.slug),
    category: String(row.category),
    description: String(row.description || ''),
    logo: String(row.logo || ''),
    coverImage: String(row.cover_image || ''),
    phone: String(row.phone || ''),
    whatsapp: String(row.whatsapp || ''),
    email: String(row.email || ''),
    website: String(row.website || ''),
    googleReviewUrl: String(row.google_review_url || ''),
    address: String(row.address || ''),
    city: String(row.city || ''),
    state: String(row.state || ''),
    country: String(row.country || 'India'),
    workingHours: String(row.working_hours || ''),
    themePreset: String(row.theme_preset || 'light'),
    accentColor: String(row.accent_color || '#D97706'),
    businessDetails: details,
    featureToggles: toggles,
    isVerified: Boolean(row.is_verified),
    isPublished: Boolean(row.is_published),
    testExpiresAt: row.test_expires_at ? new Date(String(row.test_expires_at)).toISOString() : null,
    publishedAt: row.published_at ? new Date(String(row.published_at)).toISOString() : null,
    status: String(row.status),
    staffIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCatalogueItem(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    name: String(row.name),
    description: String(row.description || ''),
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    discountPrice:
      row.discount_price === null || row.discount_price === undefined ? null : Number(row.discount_price),
    showPrice: row.show_price === undefined ? true : Boolean(row.show_price),
    image: String(row.image || ''),
    category: String(row.category || ''),
    availability: String(row.availability || 'IN_STOCK'),
    displayOrder: Number(row.display_order || 0),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLink(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    title: String(row.title),
    url: String(row.url),
    icon: String(row.icon || 'link'),
    displayOrder: Number(row.display_order || 0),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCard(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    serialNumber: String(row.serial_number),
    nfcUid: String(row.nfc_uid || ''),
    cardType: String(row.card_type),
    businessId: row.business_id ? String(row.business_id) : '',
    businessSlug: row.business_slug ? String(row.business_slug) : '',
    businessName: row.business_name ? String(row.business_name) : '',
    ownerId: row.owner_id ? String(row.owner_id) : '',
    redirectToken: String(row.redirect_token),
    status: String(row.status),
    isPublished: Boolean(row.is_published),
    validUntil: row.valid_until ? new Date(String(row.valid_until)).toISOString() : null,
    testExpiresAt: row.test_expires_at ? new Date(String(row.test_expires_at)).toISOString() : null,
    publishedAt: row.published_at ? new Date(String(row.published_at)).toISOString() : null,
    assignedAt: row.assigned_at || null,
    writtenAt: row.written_at || null,
    verifiedAt: row.verified_at || null,
    lastUsedAt: row.last_used_at || null,
    writeCount: Number(row.write_count || 0),
    createdById: String(row.created_by_id),
    assignedById: row.assigned_by_id ? String(row.assigned_by_id) : '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTapEvent(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    businessOwnerId: row.owner_id ? String(row.owner_id) : '',
    cardId: row.card_id ? String(row.card_id) : undefined,
    source: String(row.source),
    eventType: String(row.event_type),
    linkId: row.link_id ? String(row.link_id) : undefined,
    visitorHash: String(row.visitor_fingerprint_hash || ''),
    deviceType: String(row.device_type || 'Desktop'),
    referrer: String(row.referrer || ''),
    createdAt: row.created_at,
  };
}

export function mapNotification(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    message: String(row.message),
    type: String(row.type),
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

export function mapAuditLog(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : '',
    userEmail: String(row.user_email || ''),
    action: String(row.action),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    metadata: String(row.metadata || ''),
    createdAt: row.created_at,
  };
}

export async function canAccessBusiness(user: AuthUser, businessId: string): Promise<{ allowed: boolean; ownerId?: string }> {
  const res = await query<{ owner_id: string }>('SELECT owner_id FROM businesses WHERE id = $1 LIMIT 1', [
    businessId,
  ]);
  if (res.rows.length === 0) return { allowed: false };
  const ownerId = res.rows[0].owner_id;
  if (user.role === 'SUPER_ADMIN') return { allowed: true, ownerId };
  if (ownerId === user.id) return { allowed: true, ownerId };
  if (user.role === 'STAFF') {
    const assign = await query(
      'SELECT 1 FROM staff_business_assignments WHERE staff_id = $1 AND business_id = $2 LIMIT 1',
      [user.id, businessId],
    );
    if (assign.rows.length > 0) return { allowed: true, ownerId };
  }
  return { allowed: false, ownerId };
}

export async function logAudit(
  actor: AuthUser | null,
  action: string,
  entityType: string,
  entityId: string,
  metadata = '',
): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs (id, user_id, user_email, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        generateId('aud'),
        actor?.id || null,
        actor?.email || '',
        action.slice(0, 80),
        entityType.slice(0, 60),
        entityId.slice(0, 128),
        metadata.slice(0, 500),
      ],
    );
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

export async function createNotificationRecord(
  userId: string,
  title: string,
  message: string,
  type: NotificationType = 'INFO',
): Promise<void> {
  try {
    await query(
      `INSERT INTO notifications (id, user_id, title, message, type)
       VALUES ($1, $2, $3, $4, $5)`,
      [generateId('ntf'), userId, title.slice(0, 120), message.slice(0, 500), type],
    );
  } catch (err) {
    console.error('Notification insert failed:', err);
  }
}
