import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CreditCard,
  ExternalLink,
  Nfc,
  QrCode,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/stores/authContext.tsx';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { Card, Skeleton } from '@/components/ui/primitives.tsx';
import { Button } from '@/components/ui/button.tsx';
import {
  listBusinesses,
  listNFCCards,
  listTapEvents,
} from '@/services/dataService.ts';
import { formatDateTime, timestampToDate } from '@/lib/utils.ts';

export function DashboardPage() {
  const { profile, isStaff } = useAuth();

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

  const eventsQuery = useQuery({
    queryKey: ['events', profile?.id, profile?.role],
    queryFn: () => listTapEvents(300),
    enabled: Boolean(profile),
  });

  const businesses = businessesQuery.data ?? [];
  const cards = cardsQuery.data ?? [];
  const events = eventsQuery.data ?? [];

  const stats = useMemo(() => {
    const activeCards = cards.filter((c) => c.status === 'ACTIVE').length;
    const views = events.filter((e) => e.eventType === 'VIEW').length;
    const actions = events.filter((e) => e.eventType !== 'VIEW').length;
    const nfcTaps = events.filter((e) => e.source === 'NFC').length;
    return {
      totalBusinesses: businesses.length,
      activeBusinesses: businesses.filter((b) => b.status === 'ACTIVE').length,
      totalCards: cards.length,
      activeCards,
      views,
      actions,
      nfcTaps,
    };
  }, [businesses, cards, events]);

  const trendData = useMemo(() => {
    const days: { key: string; label: string; nfc: number; qr: number; direct: number }[] = [];
    const now = new Date();
    const map = new Map<string, { nfc: number; qr: number; direct: number }>();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
      const entry = { nfc: 0, qr: 0, direct: 0 };
      map.set(key, entry);
      days.push({ key, label, ...entry });
    }
    for (const evt of events) {
      const dt = timestampToDate(evt.createdAt);
      if (!dt) continue;
      const key = dt.toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (!bucket) continue;
      if (evt.source === 'NFC') bucket.nfc += 1;
      else if (evt.source === 'QR') bucket.qr += 1;
      else bucket.direct += 1;
    }
    return days.map((d) => {
      const bucket = map.get(d.key)!;
      return { label: d.label, ...bucket, total: bucket.nfc + bucket.qr + bucket.direct };
    });
  }, [events]);

  const isLoading = businessesQuery.isLoading || cardsQuery.isLoading || eventsQuery.isLoading;

  return (
    <DashboardLayout
      title="Overview"
      breadcrumb="Workspace"
      actions={
        <Button asChild size="sm">
          <Link to="/businesses">Manage Businesses</Link>
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {profile?.name?.split(' ')[0] || 'User'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Monitor digital card activity, NFC inventory, and visitor engagement across your workspace.
            </p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {profile?.role === 'SUPER_ADMIN'
              ? 'Super Admin Workspace'
              : profile?.role === 'STAFF'
                ? 'Staff Operations'
                : 'Business Owner Portal'}
          </p>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
          ) : (
            <>
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Businesses</p>
                  <Briefcase className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {stats.totalBusinesses}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {stats.activeBusinesses} active profiles
                </p>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">NFC Cards</p>
                  <CreditCard className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {stats.totalCards}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {stats.activeCards} verified & active
                </p>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Profile Views</p>
                  <BarChart3 className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {stats.views}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {stats.nfcTaps} NFC tap events
                </p>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Visitor Actions</p>
                  <ArrowRight className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {stats.actions}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Calls, WhatsApp, saves & clicks
                </p>
              </Card>
            </>
          )}
        </div>

        {/* Chart + Quick Actions */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  14-Day Activity Trend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily visits and interactions across NFC, QR, and direct links
                </p>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-medium text-amber-600 hover:underline dark:text-amber-400"
              >
                Full analytics
              </Link>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="diTotalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#94A3B8" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Events"
                    stroke="#D97706"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#diTotalGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="nfc"
                    name="NFC Taps"
                    stroke="#0EA5E9"
                    strokeWidth={1.5}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 flex flex-col gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quick Actions</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to common deployment and management workflows.
            </p>
            <div className="mt-1 space-y-2">
              <Link
                to="/businesses"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-3 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <Briefcase className="h-4 w-4 text-amber-500" />
                  Create or edit business
                </span>
                <ArrowRight className="h-4 w-4 opacity-50" />
              </Link>
              <Link
                to="/cards"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-3 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <CreditCard className="h-4 w-4 text-amber-500" />
                  Manage NFC inventory
                </span>
                <ArrowRight className="h-4 w-4 opacity-50" />
              </Link>
              {isStaff && (
                <Link
                  to="/nfc-writer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-3 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <span className="flex items-center gap-2.5">
                    <Nfc className="h-4 w-4 text-amber-500" />
                    Write physical NFC tag
                  </span>
                  <ArrowRight className="h-4 w-4 opacity-50" />
                </Link>
              )}
              <Link
                to="/qr"
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-3 text-sm font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2.5">
                  <QrCode className="h-4 w-4 text-amber-500" />
                  Download QR standee
                </span>
                <ArrowRight className="h-4 w-4 opacity-50" />
              </Link>
            </div>
          </Card>
        </div>

        {/* Recent Businesses & Recent Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Businesses
              </h2>
              <Link
                to="/businesses"
                className="text-xs font-medium text-amber-600 hover:underline dark:text-amber-400"
              >
                View all
              </Link>
            </div>
            {businesses.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No businesses created yet. Open Businesses to launch your first profile.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {businesses.slice(0, 5).map((biz) => (
                  <div key={biz.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/businesses/${biz.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-amber-600 dark:text-slate-100 dark:hover:text-amber-400 block"
                      >
                        {biz.name}
                      </Link>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {biz.category}
                        {biz.city ? ` · ${biz.city}` : ''} · {biz.status}
                      </p>
                    </div>
                    <a
                      href={`/${biz.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white shrink-0"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Tap Events
              </h2>
              <Link
                to="/analytics"
                className="text-xs font-medium text-amber-600 hover:underline dark:text-amber-400"
              >
                Inspect logs
              </Link>
            </div>
            {events.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No visitor events recorded yet. Share a card link or scan a QR code to start tracking.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.slice(0, 6).map((evt) => (
                  <div key={evt.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {evt.eventType} <span className="text-xs font-normal text-slate-500">via {evt.source}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {evt.deviceType}
                      </p>
                    </div>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(evt.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
