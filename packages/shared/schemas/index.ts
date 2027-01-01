import { z } from 'zod';
import {
  AVAILABILITY_STATUSES,
  BUSINESS_STATUSES,
  CARD_STATUSES,
  CARD_TYPES,
  DEFAULT_FEATURE_TOGGLES,
  EVENT_SOURCES,
  EVENT_TYPES,
  THEME_PRESETS,
  USER_ROLES,
} from '../constants/index.ts';

export const safeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/api/v1/media/')) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' },
  );

export const requiredSafeUrlSchema = z
  .string()
  .trim()
  .min(4, 'URL is required')
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' },
  );

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters')
  .max(80)
  .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens');

export const featureTogglesSchema = z.object({
  showLinks: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showLinks),
  showCatalogue: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showCatalogue),
  showPrices: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showPrices),
  showCall: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showCall),
  showWhatsapp: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showWhatsapp),
  showEmail: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showEmail),
  showWebsite: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showWebsite),
  showMap: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showMap),
  showVcard: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showVcard),
  showShare: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showShare),
  showQr: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showQr),
  showReviews: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showReviews),
  showBusinessDetails: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showBusinessDetails),
  showWorkingHours: z.boolean().default(DEFAULT_FEATURE_TOGGLES.showWorkingHours),
});

export const businessDetailsSchema = z.record(z.string().max(60), z.string().max(500)).default({});

export const businessFormSchema = z.object({
  name: z.string().trim().min(2, 'Business name is required').max(120),
  slug: slugSchema,
  category: z.string().trim().min(1, 'Category is required').max(60),
  description: z.string().trim().max(600).optional().default(''),
  logo: safeUrlSchema.optional().default(''),
  coverImage: safeUrlSchema.optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  whatsapp: z.string().trim().max(30).optional().default(''),
  email: z.string().trim().max(200).optional().default(''),
  website: safeUrlSchema.optional().default(''),
  googleReviewUrl: safeUrlSchema.optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  country: z.string().trim().max(80).optional().default('India'),
  workingHours: z.string().trim().max(300).optional().default(''),
  themePreset: z.enum(THEME_PRESETS).default('light'),
  accentColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Valid hex color required').default('#D97706'),
  businessDetails: businessDetailsSchema.optional().default({}),
  featureToggles: featureTogglesSchema.optional().default(DEFAULT_FEATURE_TOGGLES),
  status: z.enum(BUSINESS_STATUSES).default('ACTIVE'),
});

export type BusinessFormValues = z.infer<typeof businessFormSchema>;

export const nfcCardCreateSchema = z.object({
  serialNumber: z
    .string()
    .trim()
    .min(3, 'Serial number is required')
    .max(40)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Only letters, numbers, hyphens, and underscores'),
  cardType: z.enum(CARD_TYPES).default('NTAG213'),
  nfcUid: z.string().trim().max(64).optional().default(''),
  businessId: z.string().trim().max(128).optional().default(''),
  validUntil: z.string().trim().max(64).optional().nullable(),
});

export type NFCCardCreateValues = z.infer<typeof nfcCardCreateSchema>;

export const nfcCardStatusSchema = z.enum(CARD_STATUSES);

export const catalogueItemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(120),
  description: z.string().trim().max(500).optional().default(''),
  price: z.union([z.number().min(0).max(9999999), z.nan(), z.null()]).optional(),
  discountPrice: z.union([z.number().min(0).max(9999999), z.nan(), z.null()]).optional(),
  showPrice: z.boolean().default(true),
  image: safeUrlSchema.optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  availability: z.enum(AVAILABILITY_STATUSES).default('IN_STOCK'),
  displayOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export type CatalogueItemValues = z.infer<typeof catalogueItemSchema>;

export const businessLinkSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(80),
  url: requiredSafeUrlSchema,
  icon: z.string().trim().max(40).default('link'),
  displayOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export type BusinessLinkValues = z.infer<typeof businessLinkSchema>;

export const tapEventSchema = z.object({
  businessId: z.string().min(1).max(128),
  businessOwnerId: z.string().min(1).max(128),
  cardId: z.string().max(128).optional(),
  source: z.enum(EVENT_SOURCES).default('DIRECT'),
  eventType: z.enum(EVENT_TYPES).default('VIEW'),
  linkId: z.string().max(128).optional(),
  visitorHash: z.string().max(128).optional(),
  deviceType: z.string().min(1).max(40).default('Desktop'),
  referrer: z.string().max(300).optional(),
});

export const userRoleUpdateSchema = z.object({
  role: z.enum(USER_ROLES),
  isActive: z.boolean(),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  phone: z.string().trim().max(30).optional().default(''),
});

export const platformSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  tapBaseUrl: requiredSafeUrlSchema.refine((u) => u.length <= 200, 'URL too long'),
  supportWhatsapp: z.string().trim().max(30).optional().default(''),
  supportPhone: z.string().trim().max(30).optional().default(''),
  supportEmail: z.string().trim().max(200).optional().default(''),
  defaultCountry: z.string().trim().max(60).optional().default('India'),
});
