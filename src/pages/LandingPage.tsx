import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Coffee,
  Flower2,
  GraduationCap,
  Image as ImageIcon,
  MessageCircle,
  Nfc,
  Phone,
  QrCode,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Store,
  Timer,
  ToggleRight,
} from 'lucide-react';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton.tsx';
import { DAKSHYAM_LOGO_URL } from '../../packages/shared/constants/index.ts';
import heroNfcCard from '@/assets/images/hero_nfc_card_1798716755832.jpg';

type PreviewTab = 'profile' | 'gallery' | 'review';

const BUSINESS_TYPES = [
  { icon: Coffee, title: 'Cafes & Restaurants', fields: 'Cuisine, FSSAI, Menu link, Reservations' },
  { icon: Stethoscope, title: 'Clinics & Healthcare', fields: 'Doctor profile, Reg no., Emergency line' },
  { icon: GraduationCap, title: 'Coaching & Education', fields: 'Courses, Batches, Faculty, Admissions' },
  { icon: Scissors, title: 'Salons & Wellness', fields: 'Services, Stylist, Booking policy' },
  { icon: Flower2, title: 'Florists & Events', fields: 'Event types, Delivery zones, Portfolio' },
  { icon: Store, title: 'Retail & Stores', fields: 'Product lines, UPI/Payments, Returns' },
  { icon: Briefcase, title: 'Professional Services', fields: 'Expertise, Credentials, Consultation' },
  { icon: Sparkles, title: 'Custom Businesses', fields: 'Flexible overview & service offerings' },
];

export function LandingPage() {
  const { user } = useAuth();
  const [previewTab, setPreviewTab] = useState<PreviewTab>('review');

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 dark:bg-[#0B1117] dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1117]/90">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6 gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={DAKSHYAM_LOGO_URL}
              alt="Dakshyam Innovations"
              className="h-9 w-9 rounded-md object-contain"
            />
            <div className="leading-none">
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">DI NFC</p>
              <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                by Dakshyam Innovations
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#preview" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Live Preview
            </a>
            <a href="#reviews" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Google Reviews
            </a>
            <a href="#categories" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Business Types
            </a>
            <a href="#controls" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Controls
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <Button asChild size="sm">
              <Link to={user ? '/dashboard' : '/login'}>
                {user ? 'Open Dashboard' : 'Sign In'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12 pb-16 lg:pt-18 lg:pb-22">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
              <Nfc className="h-3.5 w-3.5" />
              Tap once · Profile · Work Gallery · 5-Star Reviews
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
              Smart NFC business cards that turn every tap into trust.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
              Give every customer one effortless tap to call, WhatsApp, explore your work photos in fast WebP, and drop a 5-star Google review — powered by permanent{' '}
              <span className="font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">/c/token</span>{' '}
              hardware redirects.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <Link to={user ? '/dashboard' : '/login'}>
                  Launch Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#preview">Explore Interactive Preview</a>
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 max-w-md">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Auto WebP</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Fast work gallery</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">10m Test Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Publish on confirm</p>
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">14 Toggles</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Full card control</p>
              </div>
            </div>
          </div>

          {/* Visual Right Column: Hardware Card + Interactive Preview */}
          <div className="lg:col-span-6 relative">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-2xl">
              <img
                src={heroNfcCard}
                alt="DI NFC physical smart card by Dakshyam Innovations"
                className="h-[320px] sm:h-[400px] w-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div className="text-white">
                  <div className="flex items-center gap-2 mb-1">
                    <img
                      src={DAKSHYAM_LOGO_URL}
                      alt="Dakshyam Innovations"
                      className="h-6 w-6 rounded object-contain bg-white/95 p-0.5"
                    />
                    <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Permanent Hardware Chip
                    </span>
                  </div>
                  <p className="text-lg font-bold leading-snug">Update your profile anytime without re-writing the card.</p>
                </div>
                <div className="hidden sm:flex flex-col items-center rounded-xl bg-white/95 p-2.5 text-slate-900 shadow-lg shrink-0">
                  <QrCode className="h-7 w-7 text-slate-900" />
                  <span className="mt-1 text-[10px] font-bold">NFC + QR</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Live Card Preview Switcher */}
      <section id="preview" className="border-y border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1622] py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Interactive Card Preview
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                See what customers experience the instant they tap.
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1 self-start">
              {[
                { key: 'review', label: 'Review Booster' },
                { key: 'profile', label: 'Digital Profile' },
                { key: 'gallery', label: 'Work Gallery' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setPreviewTab(t.key as PreviewTab)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    previewTab === t.key
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Phone Mockup Preview */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-[340px] rounded-[2.2rem] border-8 border-slate-900 bg-white dark:bg-[#11161D] shadow-2xl overflow-hidden">
                <div className="h-24 bg-gradient-to-br from-slate-900 via-slate-800 to-amber-700 relative">
                  <div className="absolute -bottom-8 left-5 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white dark:border-[#11161D] bg-white shadow-md overflow-hidden">
                    <img
                      src={DAKSHYAM_LOGO_URL}
                      alt="Sample preview"
                      className="h-11 w-11 object-contain"
                    />
                  </div>
                </div>

                <div className="px-5 pt-11 pb-5 space-y-4">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Your Business Name
                      </h3>
                      <BadgeCheck className="h-4 w-4 text-amber-500" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tailored Category · Your City
                    </p>
                  </div>

                  {previewTab === 'review' && (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/30 p-4 space-y-2">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star key={n} className="h-5 w-5 fill-amber-400 text-amber-500" />
                          ))}
                        </div>
                        <p className="text-sm font-bold text-slate-900 dark:text-amber-100">
                          Loved your experience today?
                        </p>
                        <p className="text-xs text-slate-600 dark:text-amber-200/80">
                          One tap opens your Google review form directly — no searching, no friction.
                        </p>
                        <div className="pt-1">
                          <span className="inline-flex w-full items-center justify-center rounded-lg bg-amber-500 py-2 text-xs font-bold text-slate-950">
                            Write a 5-Star Review →
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-center text-slate-400">
                        Tracked live as <span className="font-mono">REVIEW_CLICK</span> in your analytics dashboard
                      </p>
                    </div>
                  )}

                  {previewTab === 'profile' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 py-3 text-xs font-medium">
                          <MessageCircle className="h-4 w-4 text-emerald-600 mb-1" />
                          WhatsApp
                        </div>
                        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 py-3 text-xs font-medium">
                          <Phone className="h-4 w-4 text-slate-700 dark:text-slate-300 mb-1" />
                          Call
                        </div>
                        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 py-3 text-xs font-medium">
                          <QrCode className="h-4 w-4 text-slate-700 dark:text-slate-300 mb-1" />
                          QR
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 space-y-1.5 text-xs">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          Category-Specific Fields
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Menu / Doctor / Courses / Services — every card adapts to what the business actually does.
                        </p>
                      </div>
                    </div>
                  )}

                  {previewTab === 'gallery' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        {['Work Sample 1', 'Work Sample 2'].map((label, idx) => (
                          <div key={label} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="h-24 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-700 flex items-center justify-center">
                              <ImageIcon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                            </div>
                            <div className="p-2">
                              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                                {label}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {idx === 0 ? 'Price shown · WebP' : 'Price hidden · WebP'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                        Show or hide prices per photo or globally with a single toggle.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Feature Breakdown beside preview */}
            <div className="lg:col-span-7 space-y-5">
              {[
                {
                  icon: Star,
                  title: 'Designed to invite 5-star reviews naturally',
                  desc: 'Happy customers tap your NFC standee at the counter and immediately see a warm, high-contrast review card linked directly to your Google review page.',
                },
                {
                  icon: ImageIcon,
                  title: 'Instant WebP work galleries with optional pricing',
                  desc: 'Upload real photos of finished work, dishes, bridal looks, or products. Every upload converts to crisp WebP automatically before storage, and price display is optional per item.',
                },
                {
                  icon: ToggleRight,
                  title: 'Turn every feature on or off per business',
                  desc: 'Need a minimal contact card without catalogue or prices? Or a full showcase with links, map, WhatsApp, and review booster? Switch any of the 14 feature toggles anytime.',
                },
                {
                  icon: Timer,
                  title: '10-minute testing timer & card validity dates',
                  desc: 'New cards open a 10-minute testing window before Admin or Staff confirms publishing. Set card validity dates so expired cards display only Dakshyam Innovations activation details.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="flex gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {feat.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Google Review Temptation Callout Band */}
      <section id="reviews" className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <div className="rounded-3xl bg-slate-900 dark:bg-slate-900 border border-slate-800 px-6 py-12 sm:px-12 text-center text-white relative overflow-hidden">
          <div className="mx-auto max-w-2xl space-y-5 relative z-10">
            <div className="flex items-center justify-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className="h-7 w-7 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Make leaving a 5-star review feel effortless.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Customers rarely search for your Google listing after they leave. Put a DI NFC card at your billing desk and give them a one-tap review prompt right when they are smiling — every click is measured live in your workspace analytics.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold">
                <Link to={user ? '/dashboard' : '/login'}>
                  Set Up Your Review Card
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Business-Type Tailored Cards Grid */}
      <section id="categories" className="mx-auto max-w-6xl px-4 sm:px-6 pb-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Built For Every Industry
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Custom fields tailored to what your business actually does.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BUSINESS_TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1622] p-5 hover:border-amber-300 dark:hover:border-amber-800 transition-colors"
              >
                <Icon className="h-5 w-5 text-amber-600 dark:text-amber-400 mb-3" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {item.fields}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Admin Controls & Security Band */}
      <section id="controls" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1622] py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Role-Based Access Control
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Dedicated permissions for Super Admin, Staff, and Business Owners with PostgreSQL-backed sessions and strict audit logging.
            </p>
          </div>
          <div className="space-y-2">
            <Timer className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Card Validity Lifecycle
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Assign exact validity dates to every card. Once expired, visitors only see Dakshyam Innovations contact details for activation.
            </p>
          </div>
          <div className="space-y-2">
            <Nfc className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Android & Web Ready API
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Full REST API with mobile Bearer authentication ready to power a native Android NFC writer app without another backend.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src={DAKSHYAM_LOGO_URL}
              alt="Dakshyam Innovations"
              className="h-7 w-7 rounded object-contain"
            />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              DI NFC · Dakshyam Innovations
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
            <a href="#preview" className="hover:text-slate-900 dark:hover:text-white">
              Preview
            </a>
            <a href="#reviews" className="hover:text-slate-900 dark:hover:text-white">
              Reviews
            </a>
            <Link to="/login" className="font-semibold text-slate-800 dark:text-slate-200 hover:underline">
              Dashboard Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
