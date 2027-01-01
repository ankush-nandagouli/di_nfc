import type {
  AppNotification,
  AppUser,
  AuditLog,
  Business,
  BusinessLink,
  CatalogueItem,
  NFCCard,
  PlatformSetting,
  PublicBranding,
  TapEvent,
} from '../../packages/shared/types/index.ts';
import type {
  BusinessFormValues,
  BusinessLinkValues,
  CatalogueItemValues,
  PlatformSettingsValues,
} from '@/types/forms.ts';
import type {
  CardStatus,
  CardType,
  EventSource,
  EventType,
  NotificationType,
  UserRole,
} from '../../packages/shared/constants/index.ts';
import { hasViewedInSession } from '@/lib/utils.ts';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'DI-NFC',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...((init.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message = payload?.error?.message || `Request failed (${res.status})`;
    const code = payload?.error?.code || 'REQUEST_FAILED';
    throw new ApiError(res.status, code, message);
  }
  return (payload?.data ?? payload) as T;
}

// ---------- AUTH ----------

export async function fetchAuthStatus(): Promise<{ needsSetup: boolean }> {
  return apiRequest<{ needsSetup: boolean }>('/auth/status');
}

export async function fetchCurrentUser(): Promise<AppUser | null> {
  try {
    const res = await apiRequest<{ user: AppUser }>('/auth/me');
    return res.user;
  } catch {
    return null;
  }
}

export async function loginWithPassword(email: string, password: string): Promise<AppUser> {
  const res = await apiRequest<{ user: AppUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.user;
}

export async function registerOwnerAccount(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<AppUser> {
  const res = await apiRequest<{ user: AppUser }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function claimInitialAdmin(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<AppUser> {
  const res = await apiRequest<{ user: AppUser }>('/auth/setup', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function logoutSession(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' });
}

export async function updateOwnProfile(name: string, phone: string): Promise<AppUser> {
  const res = await apiRequest<{ user: AppUser }>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name, phone }),
  });
  return res.user;
}

export async function changeOwnPassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiRequest('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// ---------- USERS & ROLES (SUPER ADMIN) ----------

export async function listAllUsers(): Promise<AppUser[]> {
  return apiRequest<AppUser[]>('/users');
}

export async function adminCreateUser(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: UserRole;
}): Promise<AppUser> {
  return apiRequest<AppUser>('/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function adminUpdateUserRole(targetUserId: string, role: UserRole, isActive: boolean): Promise<AppUser> {
  return apiRequest<AppUser>(`/users/${encodeURIComponent(targetUserId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ role, isActive }),
  });
}

// ---------- BUSINESSES ----------

export async function listBusinesses(): Promise<Business[]> {
  return apiRequest<Business[]>('/businesses');
}

export async function getBusinessById(businessId: string): Promise<Business> {
  return apiRequest<Business>(`/businesses/${encodeURIComponent(businessId)}`);
}

export async function createBusiness(values: BusinessFormValues, ownerId?: string): Promise<Business> {
  return apiRequest<Business>('/businesses', {
    method: 'POST',
    body: JSON.stringify({ ...values, ...(ownerId ? { ownerId } : {}) }),
  });
}

export async function updateBusiness(
  businessId: string,
  values: Partial<BusinessFormValues> & { isVerified?: boolean },
): Promise<Business> {
  return apiRequest<Business>(`/businesses/${encodeURIComponent(businessId)}`, {
    method: 'PATCH',
    body: JSON.stringify(values),
  });
}

export async function deleteBusiness(businessId: string): Promise<void> {
  await apiRequest(`/businesses/${encodeURIComponent(businessId)}`, { method: 'DELETE' });
}

export async function publishBusiness(businessId: string, publish = true): Promise<Business> {
  return apiRequest<Business>(`/businesses/${encodeURIComponent(businessId)}/publish`, {
    method: 'POST',
    body: JSON.stringify({ publish }),
  });
}

export async function resetBusinessTest(businessId: string): Promise<Business> {
  return apiRequest<Business>(`/businesses/${encodeURIComponent(businessId)}/reset-test`, {
    method: 'POST',
  });
}

export async function assignStaffToBusiness(businessId: string, staffId: string): Promise<void> {
  await apiRequest(`/businesses/${encodeURIComponent(businessId)}/staff`, {
    method: 'POST',
    body: JSON.stringify({ staffId }),
  });
}

export async function removeStaffFromBusiness(businessId: string, staffId: string): Promise<void> {
  await apiRequest(`/businesses/${encodeURIComponent(businessId)}/staff/${encodeURIComponent(staffId)}`, {
    method: 'DELETE',
  });
}

// ---------- CATALOGUE ----------

export async function listCatalogueItems(businessId: string): Promise<CatalogueItem[]> {
  return apiRequest<CatalogueItem[]>(`/businesses/${encodeURIComponent(businessId)}/catalogue`);
}

export async function addCatalogueItem(businessId: string, values: CatalogueItemValues): Promise<CatalogueItem> {
  const payload = {
    ...values,
    price: typeof values.price === 'number' && Number.isFinite(values.price) ? values.price : null,
    discountPrice:
      typeof values.discountPrice === 'number' && Number.isFinite(values.discountPrice)
        ? values.discountPrice
        : null,
  };
  return apiRequest<CatalogueItem>(`/businesses/${encodeURIComponent(businessId)}/catalogue`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteCatalogueItem(businessId: string, itemId: string): Promise<void> {
  await apiRequest(`/businesses/${encodeURIComponent(businessId)}/catalogue/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
}

export async function updateCatalogueItemFlags(
  businessId: string,
  itemId: string,
  flags: { showPrice?: boolean; isActive?: boolean },
): Promise<CatalogueItem> {
  return apiRequest<CatalogueItem>(
    `/businesses/${encodeURIComponent(businessId)}/catalogue/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(flags),
    },
  );
}

// ---------- BUSINESS LINKS ----------

export async function listBusinessLinks(businessId: string): Promise<BusinessLink[]> {
  return apiRequest<BusinessLink[]>(`/businesses/${encodeURIComponent(businessId)}/links`);
}

export async function addBusinessLink(businessId: string, values: BusinessLinkValues): Promise<BusinessLink> {
  return apiRequest<BusinessLink>(`/businesses/${encodeURIComponent(businessId)}/links`, {
    method: 'POST',
    body: JSON.stringify(values),
  });
}

export async function deleteBusinessLink(businessId: string, linkId: string): Promise<void> {
  await apiRequest(`/businesses/${encodeURIComponent(businessId)}/links/${encodeURIComponent(linkId)}`, {
    method: 'DELETE',
  });
}

// ---------- NFC CARDS ----------

export async function listNFCCards(): Promise<NFCCard[]> {
  return apiRequest<NFCCard[]>('/cards');
}

export async function registerNFCCard(input: {
  serialNumber: string;
  cardType: CardType;
  nfcUid?: string;
  businessId?: string;
  validUntil?: string | null;
}): Promise<NFCCard> {
  return apiRequest<NFCCard>('/cards', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function bulkImportNFCCards(serialNumbers: string[], cardType: CardType): Promise<{ createdCount: number }> {
  return apiRequest<{ createdCount: number }>('/cards/bulk', {
    method: 'POST',
    body: JSON.stringify({ serialNumbers, cardType }),
  });
}

export async function assignCardToBusiness(
  cardId: string,
  businessId: string,
  validUntil?: string | null,
): Promise<NFCCard> {
  return apiRequest<NFCCard>(`/cards/${encodeURIComponent(cardId)}/assign`, {
    method: 'POST',
    body: JSON.stringify({ businessId, ...(validUntil !== undefined ? { validUntil } : {}) }),
  });
}

export async function publishCard(cardId: string): Promise<NFCCard> {
  return apiRequest<NFCCard>(`/cards/${encodeURIComponent(cardId)}/publish`, {
    method: 'POST',
  });
}

export async function updateCardValidity(cardId: string, validUntil: string | null): Promise<NFCCard> {
  return apiRequest<NFCCard>(`/cards/${encodeURIComponent(cardId)}/validity`, {
    method: 'PATCH',
    body: JSON.stringify({ validUntil }),
  });
}

export async function updateCardStatus(cardId: string, status: CardStatus): Promise<NFCCard> {
  return apiRequest<NFCCard>(`/cards/${encodeURIComponent(cardId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function recordCardWrite(cardId: string, verified: boolean, nfcUid?: string): Promise<NFCCard> {
  return apiRequest<NFCCard>(`/cards/${encodeURIComponent(cardId)}/write`, {
    method: 'POST',
    body: JSON.stringify({ verified, nfcUid }),
  });
}

export async function deleteNFCCard(cardId: string): Promise<void> {
  await apiRequest(`/cards/${encodeURIComponent(cardId)}`, { method: 'DELETE' });
}

// ---------- PUBLIC RESOLVER, PROFILE & ANALYTICS ----------

export async function fetchPublicBranding(): Promise<PublicBranding> {
  return apiRequest<PublicBranding>('/public/branding');
}

export interface ResolveCardResponse {
  state:
    | 'ACTIVE'
    | 'NOT_FOUND'
    | 'UNASSIGNED'
    | 'EXPIRED'
    | 'NEEDS_ACTIVATION'
    | 'CARD_BLOCKED'
    | 'BUSINESS_INACTIVE';
  testMode?: boolean;
  testExpiresAt?: string | null;
  card?: { id: string; serialNumber?: string; status?: string };
  business?: { id: string; slug?: string; name?: string; status?: string };
}

export async function resolveRedirectToken(redirectToken: string): Promise<ResolveCardResponse> {
  return apiRequest<ResolveCardResponse>(`/public/resolve/${encodeURIComponent(redirectToken)}`);
}

export async function fetchPublicBusinessProfile(
  slug: string,
  cardId?: string | null,
): Promise<{
  business: Business;
  testMode?: boolean;
  testExpiresAt?: string | null;
  links: BusinessLink[];
  items: CatalogueItem[];
}> {
  const qs = cardId ? `?card=${encodeURIComponent(cardId)}` : '';
  return apiRequest(`/public/businesses/${encodeURIComponent(slug)}${qs}`);
}

export async function recordTapEvent(params: {
  businessId: string;
  cardId?: string;
  source: EventSource;
  eventType: EventType;
  linkId?: string;
  deduplicateView?: boolean;
}): Promise<void> {
  if (params.deduplicateView && params.eventType === 'VIEW') {
    if (hasViewedInSession(params.businessId, params.source)) return;
  }
  const referrer = typeof document !== 'undefined' && document.referrer ? document.referrer.slice(0, 300) : '';
  try {
    await fetch('/api/v1/public/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: params.businessId,
        cardId: params.cardId,
        source: params.source,
        eventType: params.eventType,
        linkId: params.linkId,
        referrer,
      }),
    });
  } catch {
    // Non-blocking analytics failure
  }
}

export async function listTapEvents(limit = 500): Promise<TapEvent[]> {
  return apiRequest<TapEvent[]>(`/analytics/events?limit=${encodeURIComponent(String(limit))}`);
}

// ---------- NOTIFICATIONS ----------

export async function listUserNotifications(): Promise<AppNotification[]> {
  return apiRequest<AppNotification[]>('/notifications');
}

export async function sendAdminNotification(
  userId: string,
  title: string,
  message: string,
  type: NotificationType = 'INFO',
): Promise<void> {
  await apiRequest('/notifications', {
    method: 'POST',
    body: JSON.stringify({ userId, title, message, type }),
  });
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'PATCH' });
}

export async function deleteNotification(notificationId: string): Promise<void> {
  await apiRequest(`/notifications/${encodeURIComponent(notificationId)}`, { method: 'DELETE' });
}

// ---------- AUDIT LOGS & PLATFORM SETTINGS ----------

export async function listAuditLogs(): Promise<AuditLog[]> {
  return apiRequest<AuditLog[]>('/audit');
}

export async function getPlatformSettings(): Promise<PlatformSetting> {
  return apiRequest<PlatformSetting>('/settings');
}

export async function savePlatformSettings(values: PlatformSettingsValues): Promise<PlatformSetting> {
  return apiRequest<PlatformSetting>('/settings', {
    method: 'PUT',
    body: JSON.stringify(values),
  });
}
