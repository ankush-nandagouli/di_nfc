import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { recordTapEvent, resolveRedirectToken } from '@/services/dataService.ts';
import { Button } from '@/components/ui/button.tsx';
import { Card } from '@/components/ui/primitives.tsx';
import { NeedsAttentionPage } from '@/components/NeedsAttentionPage.tsx';

export function RedirectResolverPage() {
  const { redirectToken = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const sourceParam = (searchParams.get('src') || searchParams.get('s') || '').toLowerCase();
  const source = sourceParam === 'q' || sourceParam === 'qr' ? 'QR' : 'NFC';

  const cardQuery = useQuery({
    queryKey: ['resolve-card', redirectToken],
    queryFn: () => resolveRedirectToken(redirectToken),
    enabled: Boolean(redirectToken),
    retry: false,
  });

  useEffect(() => {
    const res = cardQuery.data;
    if (!res || res.state !== 'ACTIVE' || !res.business?.slug || !res.card) return;
    void recordTapEvent({
      businessId: res.business.id,
      cardId: res.card.id,
      source,
      eventType: 'VIEW',
      deduplicateView: true,
    }).finally(() => {
      navigate(`/${res.business!.slug}?via=${source.toLowerCase()}&card=${encodeURIComponent(res.card!.id)}`, {
        replace: true,
      });
    });
  }, [cardQuery.data, navigate, source]);

  if (cardQuery.isLoading || cardQuery.data?.state === 'ACTIVE') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] flex flex-col items-center justify-center p-6 text-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-amber-500" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Opening digital business profile...</p>
      </div>
    );
  }

  const state = cardQuery.data?.state || 'NOT_FOUND';

  if (state === 'EXPIRED') {
    return <NeedsAttentionPage reason="expired" />;
  }
  if (state === 'NEEDS_ACTIVATION' || state === 'CARD_BLOCKED' || state === 'BUSINESS_INACTIVE') {
    return <NeedsAttentionPage reason="activation" />;
  }

  const copy =
    state === 'UNASSIGNED'
      ? {
          title: 'Card awaiting assignment',
          desc: 'This physical NFC card is registered in inventory but has not yet been assigned to a business profile.',
        }
      : {
          title: 'Card token not found',
          desc: 'This NFC card link does not match any registered card in the DI NFC inventory.',
        };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] flex items-center justify-center p-5">
      <Card className="w-full max-w-md p-8 text-center space-y-4">
        <AlertTriangle className="mx-auto h-9 w-9 text-amber-500" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{copy.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{copy.desc}</p>
        <div className="pt-2">
          <Button asChild variant="outline">
            <Link to="/">Return to DI NFC</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
