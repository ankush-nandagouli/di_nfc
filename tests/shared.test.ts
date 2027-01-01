import { describe, expect, it } from 'vitest';
import {
  businessFormSchema,
  businessLinkSchema,
  catalogueItemSchema,
  nfcCardCreateSchema,
} from '../packages/shared/schemas/index.ts';
import {
  cleanVcardField,
  csvCell,
  detectDeviceType,
  isLikelyBot,
  isSafeHttpUrl,
  sanitizeFilename,
} from '../server/utils/security.ts';
import { cleanDigits, formatCurrency, slugify } from '../src/lib/utils.ts';

describe('Shared schemas and security utilities', () => {
  it('validates safe HTTP/HTTPS URLs and rejects unsafe schemes', () => {
    expect(isSafeHttpUrl('https://dakshyaminnovations.in')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000/test')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('not-a-url')).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(csvCell('Normal "quoted" text')).toBe('"Normal ""quoted"" text"');
  });

  it('sanitizes vCard fields and filenames', () => {
    expect(cleanVcardField('Line1\r\nLine2;a,b\\c')).toBe('Line1 Line2\\;a\\,b\\\\c');
    expect(sanitizeFilename('../Evil File!.vcf')).toBe('evilfilevcf');
  });

  it('detects device types and bots accurately', () => {
    expect(detectDeviceType('Mozilla/5.0 (Linux; Android 14)')).toBe('Android');
    expect(detectDeviceType('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('iPad');
    expect(detectDeviceType('Mozilla/5.0 (Macintosh; Intel Mac OS X)')).toBe('Desktop');
    expect(isLikelyBot('Googlebot/2.1')).toBe(true);
    expect(isLikelyBot('curl/8.0.1')).toBe(true);
    expect(isLikelyBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)')).toBe(false);
  });

  it('slugifies business names safely', () => {
    expect(slugify('Dakshyam Roast House & Café!')).toBe('dakshyam-roast-house-caf');
    expect(cleanDigits('+91 98765-43210')).toBe('919876543210');
    expect(formatCurrency(499)).toContain('499');
  });

  it('validates Zod business, card, catalogue, and link schemas', () => {
    const biz = businessFormSchema.safeParse({
      name: 'Dakshyam Studio',
      slug: 'dakshyam-studio',
      category: 'Retail & Store',
      accentColor: '#D97706',
    });
    expect(biz.success).toBe(true);

    const badBiz = businessFormSchema.safeParse({
      name: 'Bad',
      slug: 'INVALID SLUG',
      category: 'Retail & Store',
      website: 'javascript:alert(1)',
    });
    expect(badBiz.success).toBe(false);

    const card = nfcCardCreateSchema.safeParse({
      serialNumber: 'DI-2026-0001',
      cardType: 'NTAG213',
    });
    expect(card.success).toBe(true);

    const link = businessLinkSchema.safeParse({
      title: 'Instagram',
      url: 'https://instagram.com/dakshyam',
    });
    expect(link.success).toBe(true);

    const badLink = businessLinkSchema.safeParse({
      title: 'Bad',
      url: 'javascript:void(0)',
    });
    expect(badLink.success).toBe(false);

    const item = catalogueItemSchema.safeParse({
      name: 'Espresso',
      price: 180,
      discountPrice: 150,
    });
    expect(item.success).toBe(true);
  });
});
