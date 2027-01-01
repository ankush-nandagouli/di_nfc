import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, Nfc, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Input, Label, NativeSelect } from '@/components/ui/primitives.tsx';
import { QRCodePanel } from '@/components/QRCodePanel.tsx';
import { listNFCCards, recordCardWrite } from '@/services/dataService.ts';
import { NTAG213_MAX_SAFE_BYTES } from '../../packages/shared/constants/index.ts';

interface NDEFReaderLike {
  write: (msg: { records: { recordType: string; data: string }[] }) => Promise<void>;
  scan: () => Promise<void>;
  addEventListener: (
    event: 'reading' | 'readingerror',
    cb: (ev: { serialNumber?: string }) => void,
  ) => void;
}

export function NFCWriterPage() {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [selectedToken, setSelectedToken] = useState(searchParams.get('card') || '');
  const [uidInput, setUidInput] = useState('');
  const [statusMessage, setStatusMessage] = useState('Ready to write an NFC tag.');
  const [busy, setBusy] = useState(false);

  const webNfcSupported = typeof window !== 'undefined' && 'NDEFReader' in window;

  const cardsQuery = useQuery({
    queryKey: ['cards', profile?.id, profile?.role],
    queryFn: listNFCCards,
    enabled: Boolean(profile),
  });

  const cards = cardsQuery.data ?? [];
  const selectedCard = cards.find((c) => c.redirectToken === selectedToken) || cards[0] || null;

  useEffect(() => {
    if (!selectedToken && cards.length > 0) {
      setSelectedToken(cards[0].redirectToken);
    }
  }, [cards, selectedToken]);

  const targetUrl = selectedCard ? `${window.location.origin}/c/${selectedCard.redirectToken}` : '';
  const payloadBytes = new TextEncoder().encode(targetUrl).length + 7; // NDEF header + URI prefix overhead
  const fitsNtag213 = payloadBytes <= NTAG213_MAX_SAFE_BYTES;

  const logWriteMutation = useMutation({
    mutationFn: ({ verified, uid }: { verified: boolean; uid?: string }) =>
      recordCardWrite(selectedCard!.id, verified, uid),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success(vars.verified ? 'Card verified and marked ACTIVE' : 'Write recorded');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to log write'),
  });

  const handleWebNfcWrite = async () => {
    if (!selectedCard || !targetUrl) return;
    if (!webNfcSupported) {
      toast.error('Web NFC requires Chrome on Android over HTTPS.');
      return;
    }
    try {
      setBusy(true);
      setStatusMessage('Hold the NFC tag flat against the back of your device...');
      const Ctor = (window as unknown as { NDEFReader: new () => NDEFReaderLike }).NDEFReader;
      const ndef = new Ctor();
      await ndef.write({
        records: [{ recordType: 'url', data: targetUrl }],
      });
      setStatusMessage('Tag written successfully! Recording write event...');
      await logWriteMutation.mutateAsync({ verified: true, uid: uidInput || undefined });
      setStatusMessage(`Verified: ${selectedCard.serialNumber} now points permanently to ${targetUrl}`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? `Write cancelled or failed: ${err.message}` : 'NFC write failed.',
      );
      toast.error('NFC write failed');
    } finally {
      setBusy(false);
    }
  };

  const handleReadUid = async () => {
    if (!webNfcSupported) return;
    try {
      setBusy(true);
      setStatusMessage('Tap an NFC card to read its serial UID...');
      const Ctor = (window as unknown as { NDEFReader: new () => NDEFReaderLike }).NDEFReader;
      const ndef = new Ctor();
      await ndef.scan();
      ndef.addEventListener('reading', (ev) => {
        if (ev.serialNumber) {
          setUidInput(ev.serialNumber);
          setStatusMessage(`UID captured: ${ev.serialNumber}`);
          toast.success('UID read from card');
        }
        setBusy(false);
      });
      ndef.addEventListener('readingerror', () => {
        setStatusMessage('Unable to read card. Try repositioning against the antenna.');
        setBusy(false);
      });
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Scan failed');
      setBusy(false);
    }
  };

  return (
    <DashboardLayout title="NFC Writer" breadcrumb="Workspace">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            NFC Tag Writer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Program physical NTAG213/215/216 chips with permanent <span className="font-mono">/c/token</span> redirect URLs using Web NFC.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2 space-y-5">
            {!webNfcSupported && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200">
                <Smartphone className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Desktop / iOS mode</p>
                  <p className="mt-0.5 text-xs opacity-90">
                    Direct Web NFC writing requires Chrome on Android over HTTPS. You can copy the permanent URL below into NFC Tools or scan the fallback QR code.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Select NFC card</Label>
              <NativeSelect
                value={selectedCard?.redirectToken || ''}
                onChange={(e) => setSelectedToken(e.target.value)}
              >
                {cards.length === 0 ? (
                  <option value="">No cards in inventory</option>
                ) : (
                  cards.map((c) => (
                    <option key={c.id} value={c.redirectToken}>
                      {c.serialNumber} · {c.cardType} · {c.businessName || 'Unassigned'} ({c.status})
                    </option>
                  ))
                )}
              </NativeSelect>
            </div>

            {selectedCard && (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Permanent NDEF URL record</span>
                    <span className={`font-mono tabular-nums ${fitsNtag213 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600'}`}>
                      {payloadBytes} / {NTAG213_MAX_SAFE_BYTES} bytes (NTAG213)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded-lg bg-white px-3 py-2 font-mono text-xs border border-slate-200 dark:bg-slate-950 dark:border-slate-800">
                      {targetUrl}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(targetUrl);
                        toast.success('URL copied');
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Hardware UID (optional)</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="04:A1:B2:C3:..."
                      value={uidInput}
                      onChange={(e) => setUidInput(e.target.value)}
                    />
                    {webNfcSupported && (
                      <Button type="button" variant="outline" onClick={() => void handleReadUid()} disabled={busy}>
                        Read UID
                      </Button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300 flex items-center gap-2.5">
                  <Nfc className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>{statusMessage}</span>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={() => void handleWebNfcWrite()}
                    disabled={!webNfcSupported || busy || !fitsNtag213}
                  >
                    <Nfc className="h-4 w-4" />
                    {busy ? 'Waiting for tag...' : 'Write & Verify Tag'}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={logWriteMutation.isPending}
                    onClick={() => logWriteMutation.mutate({ verified: false, uid: uidInput || undefined })}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Log External Write
                  </Button>
                  <Button
                    variant="outline"
                    disabled={logWriteMutation.isPending}
                    onClick={() => logWriteMutation.mutate({ verified: true, uid: uidInput || undefined })}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Mark Verified Active
                  </Button>
                </div>
              </>
            )}
          </Card>

          <Card className="p-6 flex flex-col items-center gap-3 text-center h-fit">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Fallback QR Code
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scan to test the permanent redirect or copy directly to an external writer app.
            </p>
            {targetUrl ? (
              <QRCodePanel value={targetUrl} filename={selectedCard?.serialNumber || 'nfc-card'} size={200} />
            ) : (
              <p className="py-12 text-xs text-slate-400">Select a card to preview QR.</p>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
