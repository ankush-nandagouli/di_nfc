import type { z } from 'zod';
import type {
  businessFormSchema,
  businessLinkSchema,
  catalogueItemSchema,
  platformSettingsSchema,
} from '../../packages/shared/schemas/index.ts';

export type BusinessFormValues = z.infer<typeof businessFormSchema>;
export type BusinessLinkValues = z.infer<typeof businessLinkSchema>;
export type CatalogueItemValues = z.infer<typeof catalogueItemSchema>;
export type PlatformSettingsValues = z.infer<typeof platformSettingsSchema>;
