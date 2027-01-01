import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  Share2,
  Star,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, fetchPublicBusinessProfile, recordTapEvent } from '@/services/dataService.ts';
import { Button } from '@/components/ui/button.tsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.tsx';
import { QRCodePanel } from '@/components/QRCodePanel.tsx';
import { CountdownBadge } from '@/components/CountdownBadge.tsx';
import { NeedsAttentionPage } from '@/components/NeedsAttentionPage.tsx';
import { cleanDigits, formatCurrency, isSafeHttpUrl } from '@/lib/utils.ts';
import {
  BUSINESS_TYPE_FIELDS,
  DAKSHYAM_LOGO_URL,
  DEFAULT_FEATURE_TOGGLES,
} from '../../packages/shared/constants/index.ts';

const THEME_STYLES = {
  light: {
    page: 'bg-slate-100 text-slate-900',
    sheet: 'bg-white text-slate-900 border-slate-200',
    sub: 'text-slate-600',
    surface: 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100',
    divider: 'border-slate-200',
  },
  dark: {
    page: 'bg-[#090C10] text-slate-100',
    sheet: 'bg-[#11161D] text-slate-100 border-slate-800',
    sub: 'text-slate-400',
    surface: 'bg-slate-900/70 border-slate-800 text-slate-100 hover:bg-slate-800/80',
    divider: 'border-slate-800',
  },
  slate: {
    page: 'bg-slate-900 text-slate-50',
    sheet: 'bg-slate-800 text-slate-50 border-slate-700',
    sub: 'text-slate-300',
    surface: 'bg-slate-900/60 border-slate-700 text-slate-100 hover:bg-slate-700/60',
    divider: 'border-slate-700',
  },
  emerald: {
    page: 'bg-emerald-950 text-emerald-50',
    sheet: 'bg-emerald-900/90 text-emerald-50 border-emerald-800',
    sub: 'text-emerald-200/80',
    surface: 'bg-emerald-950/60 border-emerald-800 text-emerald-50 hover:bg-emerald-800/60',
    divider: 'border-emerald-800',
  },
} as const;

export function PublicCardPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'links' | 'catalogue'>('links');
  const [activeCategory, setActiveCategory] = useState('all');
  const [qrOpen, setQrOpen] = useState(false);

  const via = (searchParams.get('via') || '').toLowerCase();
  const cardId = searchParams.get('card') || undefined;
  const source = via === 'nfc' ? 'NFC' : via === 'qr' ? 'QR' : 'DIRECT';

  const dataQuery = useQuery({
    queryKey: ['public-card', slug, cardId || 'direct'],
    queryFn: () => fetchPublicBusinessProfile(slug, cardId),
    enabled: Boolean(slug),
    retry: false,
  });

  useEffect(() => {
    if (!dataQuery.data?.business) return;
    const b = dataQuery.data.business;
    const t = { ...DEFAULT_FEATURE_TOGGLES, ...(b.featureToggles || {}) };
    document.title = `${b.name}${b.city ? ` · ${b.city}` : ''} — DI NFC`;
    if (!cardId) {
      void recordTapEvent({
        businessId: b.id,
        source,
        eventType: 'VIEW',
        deduplicateView: true,
      });
    }
    if ((!t.showLinks || dataQuery.data.links.length === 0) && t.showCatalogue && dataQuery.data.items.length > 0) {
      setActiveTab('catalogue');
    } else if (t.showLinks) {
      setActiveTab('links');
    }
  }, [dataQuery.data, cardId, source]);

  if (dataQuery.isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-[#0B1117] flex items-center justify-center p-6">
        <div className="w-full max-w-md h-[540px] animate-pulse rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (dataQuery.error instanceof ApiError) {
    if (dataQuery.error.code === 'CARD_EXPIRED') {
      return <NeedsAttentionPage reason="expired" />;
    }
    if (dataQuery.error.code === 'NEEDS_ACTIVATION' || dataQuery.error.status === 403) {
      return <NeedsAttentionPage reason="activation" />;
    }
  }

  if (!dataQuery.data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Profile not found</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No active business card exists for <span className="font-mono">/{slug}</span>.
          </p>
          <Button asChild variant="outline">
            <Link to="/">Go to DI NFC</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { business, links, items, testMode, testExpiresAt } = dataQuery.data;
  const toggles = { ...DEFAULT_FEATURE_TOGGLES, ...(business.featureToggles || {}) };
  const theme = THEME_STYLES[business.themePreset || 'light'] || THEME_STYLES.light;
  const accent = business.accentColor || '#D97706';
  const waDigits = cleanDigits(business.whatsapp || business.phone);
  const profileUrl = typeof window !== 'undefined' ? `${window.location.origin}/${business.slug}` : '';
  const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean) as string[]));
  const visibleItems = activeCategory === 'all' ? items : items.filter((i) => i.category === activeCategory);

  const typeFieldDefs = BUSINESS_TYPE_FIELDS[business.category] || BUSINESS_TYPE_FIELDS.Other;
  const filledDetails = typeFieldDefs
    .map((def) => ({ ...def, value: (business.businessDetails?.[def.key] || '').trim() }))
    .filter((f) => Boolean(f.value));

  const showBothTabs = toggles.showLinks && toggles.showCatalogue;
  const showAnyTab = toggles.showLinks || toggles.showCatalogue;
  const currentTab = showBothTabs ? activeTab : toggles.showCatalogue ? 'catalogue' : 'links';

  const track = (
    eventType:
      | 'WHATSAPP'
      | 'PHONE'
      | 'EMAIL'
      | 'WEBSITE'
      | 'MAP'
      | 'VCARD'
      | 'SHARE'
      | 'ENQUIRY'
      | 'LINK_CLICK'
      | 'REVIEW_CLICK',
    linkId?: string,
  ) => {
    void recordTapEvent({
      businessId: business.id,
      cardId,
      source,
      eventType,
      linkId,
    });
  };

  const handleSaveContact = async () => {
    track('VCARD');
    try {
      const res = await fetch('/api/v1/vcard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: business.name,
          slug: business.slug,
          phone: business.phone || business.whatsapp || '',
          email: business.email || '',
          website: business.website || profileUrl,
          address: business.address || '',
          city: business.city || '',
          description: business.description || '',
        }),
      });
      if (!res.ok) throw new Error('Failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${business.slug}.vcf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not generate contact file.');
    }
  };

  const handleShare = async () => {
    track('SHARE');
    if (navigator.share) {
      try {
        await navigator.share({ title: business.name, text: business.description || business.name, url: profileUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(profileUrl);
      toast.success('Profile link copied');
    } catch {
      toast.error('Unable to copy link');
    }
  };

  const hasQuickActions =
    (toggles.showWhatsapp && Boolean(waDigits)) ||
    (toggles.showCall && Boolean(business.phone)) ||
    toggles.showMap ||
    toggles.showVcard;

  return (
    <div className={`min-h-screen py-0 sm:py-8 px-0 sm:px-4 ${theme.page}`}>
      <main
        className={`mx-auto w-full max-w-md sm:max-w-lg min-h-screen sm:min-h-0 sm:rounded-2xl sm:border overflow-hidden shadow-lg flex flex-col ${theme.sheet}`}
      >
        {testMode && (
          <div className="flex items-center justify-between gap-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-900/60 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <span className="font-medium">Preview testing window</span>
            <CountdownBadge expiresAt={testExpiresAt} compact />
          </div>
        )}

        {/* Cover Banner */}
        <header className="relative">
          <div className="h-44 w-full overflow-hidden bg-slate-900">
            {isSafeHttpUrl(business.coverImage) ? (
              <img
                src={business.coverImage}
                alt={`${business.name} cover`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="h-full w-full"
                style={{ background: `linear-gradient(135deg, #0F172A 0%, ${accent}66 100%)` }}
              />
            )}
            <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-t from-black/45 to-transparent" />
          </div>

          <div className="px-5 pb-5">
            <div className="relative z-10 -mt-12 mb-3 flex items-end justify-between">
              <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-slate-900 shadow-md">
                {isSafeHttpUrl(business.logo) ? (
                  <img
                    src={business.logo}
                    alt={business.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center text-2xl font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {business.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {toggles.showQr && (
                  <button
                    type="button"
                    onClick={() => setQrOpen(true)}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${theme.surface}`}
                    aria-label="Show QR code"
                  >
                    <QrCode className="h-4 w-4" />
                  </button>
                )}
                {toggles.showShare && (
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${theme.surface}`}
                    aria-label="Share profile"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-bold leading-tight">{business.name}</h1>
              {business.isVerified && <BadgeCheck className="h-5 w-5 shrink-0" style={{ color: accent }} />}
            </div>

            <p className={`mt-1 text-xs ${theme.sub}`}>
              {business.category}
              {business.city ? ` · ${business.city}` : ''}
            </p>

            {business.description && (
              <p className={`mt-2.5 text-sm leading-relaxed ${theme.sub}`}>{business.description}</p>
            )}

            {(business.address || (toggles.showWorkingHours && business.workingHours)) && (
              <div className={`mt-3 space-y-1.5 text-xs ${theme.sub}`}>
                {business.address && (
                  <p className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{[business.address, business.city, business.state].filter(Boolean).join(', ')}</span>
                  </p>
                )}
                {toggles.showWorkingHours && business.workingHours && (
                  <p className="flex items-start gap-2">
                    <Clock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{business.workingHours}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </header>

        {/* 5-Star Google Review Booster Card */}
        {toggles.showReviews && isSafeHttpUrl(business.googleReviewUrl) && (
          <section className="px-5 pb-4">
            <a
              href={business.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('REVIEW_CLICK')}
              className="group block rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/30 p-3.5 transition-all hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="h-4 w-4 fill-amber-400 text-amber-500" />
                    ))}
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-amber-100">
                    Loved our service? Leave a quick review
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-amber-200/80">
                    Takes 10 seconds on Google · helps us grow
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 group-hover:bg-amber-400 transition-colors">
                  Rate Us
                </span>
              </div>
            </a>
          </section>
        )}

        {/* Primary Quick Actions */}
        {(hasQuickActions || (toggles.showEmail && business.email) || (toggles.showWebsite && isSafeHttpUrl(business.website))) && (
          <section className="px-5 pb-5 space-y-2.5">
            {hasQuickActions && (
              <div className="grid grid-cols-4 gap-2">
                {toggles.showWhatsapp && waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('WHATSAPP')}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors ${theme.surface}`}
                  >
                    <MessageCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {toggles.showCall && business.phone && (
                  <a
                    href={`tel:${business.phone}`}
                    onClick={() => track('PHONE')}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors ${theme.surface}`}
                  >
                    <Phone className="h-5 w-5" />
                    <span>Call</span>
                  </a>
                )}
                {toggles.showMap && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [business.name, business.address, business.city].filter(Boolean).join(' '),
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('MAP')}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors ${theme.surface}`}
                  >
                    <Navigation className="h-5 w-5" />
                    <span>Map</span>
                  </a>
                )}
                {toggles.showVcard && (
                  <button
                    type="button"
                    onClick={() => void handleSaveContact()}
                    className={`flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors ${theme.surface}`}
                  >
                    <UserPlus className="h-5 w-5" />
                    <span>Save</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {toggles.showEmail && business.email && (
                <a
                  href={`mailto:${business.email}`}
                  onClick={() => track('EMAIL')}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${theme.surface}`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  {business.email}
                </a>
              )}
              {toggles.showWebsite && isSafeHttpUrl(business.website) && (
                <a
                  href={business.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('WEBSITE')}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${theme.surface}`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Website
                </a>
              )}
            </div>
          </section>
        )}

        {/* Dynamic Business-Type Details */}
        {toggles.showBusinessDetails && filledDetails.length > 0 && (
          <section className="px-5 pb-5">
            <div className={`rounded-xl border p-4 space-y-2.5 ${theme.surface}`}>
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${theme.sub}`}>
                {business.category} Details
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filledDetails.map((field) => (
                  <div key={field.key} className="min-w-0">
                    <p className={`text-[11px] ${theme.sub}`}>{field.label}</p>
                    {field.type === 'url' && isSafeHttpUrl(field.value) ? (
                      <a
                        href={field.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold underline truncate"
                        style={{ color: accent }}
                      >
                        Open link <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <p className="text-xs font-semibold break-words">{field.value}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Tabs */}
        {showAnyTab && (
          <section className="flex-1 px-5 pb-6 space-y-4">
            {showBothTabs && (
              <div className="grid grid-cols-2 rounded-xl p-1 border border-current/10 bg-black/5">
                <button
                  type="button"
                  onClick={() => setActiveTab('links')}
                  className="rounded-lg py-2 text-sm font-semibold transition-colors"
                  style={activeTab === 'links' ? { backgroundColor: accent, color: '#0F172A' } : undefined}
                >
                  Links
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('catalogue')}
                  className="rounded-lg py-2 text-sm font-semibold transition-colors"
                  style={activeTab === 'catalogue' ? { backgroundColor: accent, color: '#0F172A' } : undefined}
                >
                  Work & Catalogue
                </button>
              </div>
            )}

            {currentTab === 'links' ? (
              <div className="space-y-2.5">
                {links.length === 0 ? (
                  <p className={`py-8 text-center text-sm ${theme.sub}`}>No custom links published yet.</p>
                ) : (
                  links.map((link) => (
                    <a
                      key={link.id}
                      href={isSafeHttpUrl(link.url) ? link.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('LINK_CLICK', link.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${theme.surface}`}
                    >
                      <span className="truncate text-sm font-semibold">{link.title}</span>
                      <ExternalLink className="h-4 w-4 shrink-0 opacity-60" />
                    </a>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {categories.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    <button
                      type="button"
                      onClick={() => setActiveCategory('all')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap border ${
                        activeCategory === 'all' ? 'border-transparent text-slate-950' : theme.surface
                      }`}
                      style={activeCategory === 'all' ? { backgroundColor: accent } : undefined}
                    >
                      All
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap border ${
                          activeCategory === cat ? 'border-transparent text-slate-950' : theme.surface
                        }`}
                        style={activeCategory === cat ? { backgroundColor: accent } : undefined}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {visibleItems.length === 0 ? (
                  <p className={`py-8 text-center text-sm ${theme.sub}`}>No work photos or items published yet.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {visibleItems.map((item) => {
                      const canShowPrice = toggles.showPrices && item.showPrice !== false;
                      const effectivePrice = item.discountPrice ?? item.price;
                      const priceText = canShowPrice ? formatCurrency(effectivePrice) : '';
                      const enquiryMsg = encodeURIComponent(
                        `Hi ${business.name}, I am interested in ${item.name}${priceText ? ` (${priceText})` : ''}.`,
                      );
                      return (
                        <div key={item.id} className={`rounded-xl border overflow-hidden flex flex-col ${theme.surface}`}>
                          <div className="aspect-square bg-slate-200/30 overflow-hidden">
                            {isSafeHttpUrl(item.image) ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs opacity-50">
                                {item.name.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="p-3 flex flex-1 flex-col gap-1.5">
                            <h3 className="text-xs font-semibold leading-snug line-clamp-2">{item.name}</h3>
                            {item.description && (
                              <p className={`text-[11px] line-clamp-2 ${theme.sub}`}>{item.description}</p>
                            )}
                            {item.availability !== 'IN_STOCK' && (
                              <p className="text-[11px] opacity-75">
                                {item.availability === 'OUT_OF_STOCK' ? 'Out of stock' : 'On order'}
                              </p>
                            )}
                            {priceText && (
                              <div className="flex items-baseline gap-1.5 tabular-nums">
                                <span className="text-sm font-bold">{priceText}</span>
                                {item.discountPrice != null && item.price != null && (
                                  <span className="text-[11px] line-through opacity-50">
                                    {formatCurrency(item.price)}
                                  </span>
                                )}
                              </div>
                            )}
                            {toggles.showWhatsapp && waDigits && (
                              <a
                                href={`https://wa.me/${waDigits}?text=${enquiryMsg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => track('ENQUIRY')}
                                className="mt-auto rounded-lg bg-emerald-600 hover:bg-emerald-500 py-1.5 text-center text-[11px] font-semibold text-white transition-colors"
                              >
                                Enquire
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <footer className={`border-t py-4 flex items-center justify-center gap-2 text-xs ${theme.divider} ${theme.sub}`}>
          <img src={DAKSHYAM_LOGO_URL} alt="Dakshyam Innovations" className="h-5 w-5 object-contain" />
          <span>
            Powered by{' '}
            <Link to="/" className="font-semibold underline">
              DI NFC · Dakshyam Innovations
            </Link>
          </span>
        </footer>
      </main>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent title={business.name} description="Scan to open this digital business card">
          <QRCodePanel value={profileUrl} filename={`${business.slug}-qr`} size={220} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
