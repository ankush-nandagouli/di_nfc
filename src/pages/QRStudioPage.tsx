import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Label, NativeSelect } from '@/components/ui/primitives.tsx';
import { QRCodePanel } from '@/components/QRCodePanel.tsx';
import { listBusinesses, listNFCCards } from '@/services/dataService.ts';
import { DAKSHYAM_LOGO_URL } from '../../packages/shared/constants/index.ts';

export function QRStudioPage() {
  const { profile } = useAuth();
  const [mode, setMode] = useState<'business' | 'card'>('business');
  const [selectedId, setSelectedId] = useState('');

  const businessesQuery = useQuery({
    queryKey: ['businesses', profile?.id, profile?.role],
    queryFn: listBusinesses,
    enabled: Boolean(profile),
  });

  const cardsQuery = useQuery({
    queryKey: ['cards', profile?.id, profile?.role],
    queryFn: listNFCCards,
    enabled: Boolean(profile),
  });

  const businesses = businessesQuery.data ?? [];
  const cards = cardsQuery.data ?? [];

  const { targetUrl, title, subtitle, filename } = useMemo(() => {
    if (mode === 'card') {
      const card = cards.find((c) => c.id === selectedId) || cards[0];
      if (!card) return { targetUrl: '', title: 'Select a card', subtitle: '', filename: 'di-nfc-card' };
      return {
        targetUrl: `${window.location.origin}/c/${card.redirectToken}?src=q`,
        title: card.businessName || card.serialNumber,
        subtitle: `Card ${card.serialNumber} · Permanent redirect`,
        filename: `${card.serialNumber}-qr`,
      };
    }
    const biz = businesses.find((b) => b.id === selectedId) || businesses[0];
    if (!biz) return { targetUrl: '', title: 'Select a business', subtitle: '', filename: 'di-nfc-profile' };
    return {
      targetUrl: `${window.location.origin}/${biz.slug}?via=qr`,
      title: biz.name,
      subtitle: `${biz.category}${biz.city ? ` · ${biz.city}` : ''}`,
      filename: `${biz.slug}-qr`,
    };
  }, [mode, selectedId, businesses, cards]);

  return (
    <DashboardLayout
      title="QR Studio"
      breadcrumb="Workspace"
      actions={
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Print Standee
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-6 space-y-5 h-fit print:hidden">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">QR Code Studio</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Export high-correction PNG/SVG QR codes or print table standees.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Target type</Label>
            <NativeSelect
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as 'business' | 'card');
                setSelectedId('');
              }}
            >
              <option value="business">Business Profile URL</option>
              <option value="card">Permanent NFC Card Token</option>
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label>{mode === 'business' ? 'Business' : 'NFC Card'}</Label>
            <NativeSelect value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              {mode === 'business'
                ? businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (/{b.slug})
                    </option>
                  ))
                : cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.serialNumber} · {c.businessName || 'Unassigned'}
                    </option>
                  ))}
            </NativeSelect>
          </div>

          {targetUrl && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <p className="text-[11px] font-medium text-slate-500">Encoded URL</p>
              <p className="mt-1 break-all font-mono text-xs text-slate-800 dark:text-slate-200">
                {targetUrl}
              </p>
            </div>
          )}
        </Card>

        <Card className="p-8 lg:col-span-2 flex flex-col items-center justify-center text-center bg-white text-slate-900 border-slate-200">
          {targetUrl ? (
            <div className="max-w-sm w-full space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">
                  Scan or Tap
                </p>
                <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
                {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
              </div>
              <QRCodePanel value={targetUrl} filename={filename} size={240} />
              <div className="flex items-center justify-center gap-2 pt-2 border-t border-slate-100">
                <img src={DAKSHYAM_LOGO_URL} alt="Dakshyam Innovations" className="h-6 w-6 object-contain" />
                <p className="text-[11px] font-medium text-slate-500">
                  Powered by DI NFC · Dakshyam Innovations
                </p>
              </div>
            </div>
          ) : (
            <p className="py-12 text-sm text-slate-500">
              Create a business or register an NFC card first to generate QR codes.
            </p>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
