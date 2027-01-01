import { useEffect, useState } from 'react';
import { Phone, MessageCircle, Mail, AlertCircle } from 'lucide-react';
import { DAKSHYAM_LOGO_URL } from '../../packages/shared/constants/index.ts';
import type { PublicBranding } from '../../packages/shared/types/index.ts';
import { fetchPublicBranding } from '@/services/dataService.ts';
import { cleanDigits } from '@/lib/utils.ts';

interface NeedsAttentionPageProps {
  reason?: 'expired' | 'activation';
}

export function NeedsAttentionPage({ reason = 'activation' }: NeedsAttentionPageProps) {
  const [branding, setBranding] = useState<PublicBranding>({
    siteName: 'Dakshyam Innovations',
    logoUrl: DAKSHYAM_LOGO_URL,
    supportWhatsapp: '',
    supportPhone: '',
    supportEmail: '',
  });

  useEffect(() => {
    fetchPublicBranding()
      .then((res) => setBranding(res))
      .catch(() => {});
  }, []);

  const waDigits = cleanDigits(branding.supportWhatsapp || branding.supportPhone);
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        'Hello Dakshyam Innovations, my DI NFC card needs attention / activation.',
      )}`
    : '';
  const phoneVal = branding.supportPhone || branding.supportWhatsapp;
  const mailHref = branding.supportEmail
    ? `mailto:${branding.supportEmail}?subject=${encodeURIComponent('DI NFC Card Activation Request')}`
    : '';

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1117] flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-xl p-8 text-center">
        <div className="flex justify-center mb-5">
          <img
            src={branding.logoUrl || DAKSHYAM_LOGO_URL}
            alt="Dakshyam Innovations"
            className="h-16 w-auto max-w-[200px] object-contain"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 mb-4">
          <AlertCircle className="h-3.5 w-3.5" />
          Card Needs Attention
        </div>

        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {reason === 'expired'
            ? 'Card Validity Ended'
            : 'Activation Required'}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {reason === 'expired'
            ? 'This NFC business card has reached the end of its active validity date. Please contact Dakshyam Innovations to activate the card.'
            : 'This NFC business card is currently inactive or awaiting confirmation. Please contact Dakshyam Innovations to activate the card.'}
        </p>

        <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-left space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Dakshyam Innovations Support
          </p>

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-2.5 px-4 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Contact on WhatsApp
            </a>
          )}

          {phoneVal && (
            <a
              href={`tel:${phoneVal.replace(/\s+/g, '')}`}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 text-white text-sm font-semibold py-2.5 px-4 transition-colors"
            >
              <Phone className="h-4 w-4" />
              Call {phoneVal}
            </a>
          )}

          {mailHref && (
            <a
              href={mailHref}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold py-2.5 px-4 transition-colors"
            >
              <Mail className="h-4 w-4" />
              {branding.supportEmail}
            </a>
          )}

          {!waHref && !phoneVal && !mailHref && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Please reach out to your Dakshyam Innovations representative to activate this card.
            </p>
          )}
        </div>

        <p className="mt-6 text-[11px] text-slate-400 dark:text-slate-500">
          Powered by Dakshyam Innovations · DI NFC
        </p>
      </div>
    </div>
  );
}
