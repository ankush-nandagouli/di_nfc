import type {
  AvailabilityStatus,
  BusinessStatus,
  CardStatus,
  CardType,
  EventSource,
  EventType,
  FeatureToggles,
  NotificationType,
  ThemePreset,
  UserRole,
} from '../constants/index.ts';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  category: string;
  description?: string;
  logo?: string;
  coverImage?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  googleReviewUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  workingHours?: string;
  themePreset?: ThemePreset;
  accentColor?: string;
  businessDetails?: Record<string, string>;
  featureToggles?: FeatureToggles;
  isVerified: boolean;
  isPublished: boolean;
  testExpiresAt?: string | null;
  publishedAt?: string | null;
  status: BusinessStatus;
  staffIds?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NFCCard {
  id: string;
  serialNumber: string;
  nfcUid?: string;
  cardType: CardType;
  businessId?: string;
  businessSlug?: string;
  businessName?: string;
  ownerId?: string;
  redirectToken: string;
  status: CardStatus;
  isPublished?: boolean;
  validUntil?: string | null;
  testExpiresAt?: string | null;
  publishedAt?: string | null;
  assignedAt?: unknown;
  writtenAt?: unknown;
  verifiedAt?: unknown;
  lastUsedAt?: unknown;
  createdById: string;
  assignedById?: string;
  writeCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CatalogueItem {
  id: string;
  businessId: string;
  name: string;
  description?: string;
  price?: number | null;
  discountPrice?: number | null;
  showPrice: boolean;
  image?: string;
  category?: string;
  availability: AvailabilityStatus;
  displayOrder?: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessLink {
  id: string;
  businessId: string;
  title: string;
  url: string;
  icon?: string;
  displayOrder?: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TapEvent {
  id: string;
  businessId: string;
  businessOwnerId: string;
  cardId?: string;
  source: EventSource;
  eventType: EventType;
  linkId?: string;
  visitorHash?: string;
  deviceType: string;
  referrer?: string;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: string;
  createdAt?: unknown;
}

export interface PlatformSetting {
  siteName: string;
  tapBaseUrl: string;
  supportWhatsapp?: string;
  supportPhone?: string;
  supportEmail?: string;
  defaultCountry?: string;
  logoUrl?: string;
  updatedAt?: unknown;
}

export interface PublicBranding {
  siteName: string;
  logoUrl: string;
  supportWhatsapp: string;
  supportPhone: string;
  supportEmail: string;
}

export interface StaffAssignment {
  id: string;
  staffId: string;
  businessId: string;
  assignedById: string;
  createdAt?: unknown;
}
