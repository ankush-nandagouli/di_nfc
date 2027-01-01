import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as echarts from 'echarts';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, NativeSelect } from '@/components/ui/primitives.tsx';
import { DataTable, type SimpleColumn } from '@/components/ui/data-table.tsx';
import { listBusinesses, listTapEvents } from '@/services/dataService.ts';
import type { TapEvent } from '../../packages/shared/types/index.ts';
import { csvCell, downloadTextFile, formatDateTime, timestampToDate } from '@/lib/utils.ts';

type RangeKey = '1' | '7' | '30' | '90' | 'all';

function EChartBox({ option }: { option: echarts.EChartsCoreOption }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current);
    instanceRef.current = chart;
    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    instanceRef.current?.setOption(option, true);
  }, [option]);

  return <div ref={containerRef} className="h-64 w-full" />;
}

export function AnalyticsPage() {
  const { profile } = useAuth();
  const [range, setRange] = useState<RangeKey>('30');
  const [businessFilter, setBusinessFilter] = useState('ALL');

  const eventsQuery = useQuery({
    queryKey: ['events', profile?.id, profile?.role, 'analytics'],
    queryFn: () => listTapEvents(500),
    enabled: Boolean(profile),
  });

  const businessesQuery = useQuery({
    queryKey: ['businesses', profile?.id, profile?.role],
    queryFn: listBusinesses,
    enabled: Boolean(profile),
  });

  const businesses = businessesQuery.data ?? [];
  const bizNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of businesses) m.set(b.id, b.name);
    return m;
  }, [businesses]);

  const filtered = useMemo(() => {
    const all = eventsQuery.data ?? [];
    const nowMs = Date.now();
    const maxAgeMs = range === 'all' ? Infinity : Number(range) * 86400_000;
    return all.filter((e) => {
      if (businessFilter !== 'ALL' && e.businessId !== businessFilter) return false;
      const dt = timestampToDate(e.createdAt);
      if (maxAgeMs !== Infinity && dt && nowMs - dt.getTime() > maxAgeMs) return false;
      return true;
    });
  }, [eventsQuery.data, range, businessFilter]);

  const kpis = useMemo(() => {
    const uniqueVisitors = new Set(filtered.map((e) => e.visitorHash).filter(Boolean)).size;
    return {
      total: filtered.length,
      views: filtered.filter((e) => e.eventType === 'VIEW').length,
      nfc: filtered.filter((e) => e.source === 'NFC').length,
      qr: filtered.filter((e) => e.source === 'QR').length,
      uniqueVisitors,
    };
  }, [filtered]);

  const eventBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of filtered) {
      counts.set(e.eventType, (counts.get(e.eventType) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const sourceChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const nfc = filtered.filter((e) => e.source === 'NFC').length;
    const qr = filtered.filter((e) => e.source === 'QR').length;
    const direct = filtered.filter((e) => e.source === 'DIRECT').length;
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: '#64748B' } },
      series: [
        {
          name: 'Source',
          type: 'pie',
          radius: ['46%', '72%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#FFFFFF', borderWidth: 2 },
          label: { show: false },
          data: [
            { value: nfc, name: 'NFC Tap', itemStyle: { color: '#D97706' } },
            { value: qr, name: 'QR Scan', itemStyle: { color: '#0EA5E9' } },
            { value: direct, name: 'Direct Link', itemStyle: { color: '#475569' } },
          ],
        },
      ],
    };
  }, [filtered]);

  const hourlyChartOption = useMemo<echarts.EChartsCoreOption>(() => {
    const buckets = new Array<number>(24).fill(0);
    for (const e of filtered) {
      const dt = timestampToDate(e.createdAt);
      if (dt) buckets[dt.getHours()] += 1;
    }
    return {
      tooltip: { trigger: 'axis' },
      grid: { top: 18, left: 32, right: 12, bottom: 26 },
      xAxis: {
        type: 'category',
        data: buckets.map((_, h) => `${String(h).padStart(2, '0')}h`),
        axisLabel: { color: '#64748B', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#64748B', fontSize: 10 },
      },
      series: [
        {
          name: 'Events',
          type: 'bar',
          data: buckets,
          itemStyle: { color: '#F59E0B', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [filtered]);

  const exportCsv = () => {
    const header = ['Timestamp', 'Business', 'Event', 'Source', 'Device', 'Card ID'].join(',');
    const lines = filtered.map((e) =>
      [
        csvCell(formatDateTime(e.createdAt)),
        csvCell(bizNameMap.get(e.businessId) || e.businessId),
        csvCell(e.eventType),
        csvCell(e.source),
        csvCell(e.deviceType),
        csvCell(e.cardId || ''),
      ].join(','),
    );
    downloadTextFile([header, ...lines].join('\n'), 'di-nfc-analytics.csv', 'text/csv;charset=utf-8');
  };

  const columns: SimpleColumn<TapEvent>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      render: (e) => (
        <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {formatDateTime(e.createdAt)}
        </span>
      ),
    },
    {
      key: 'business',
      header: 'Business',
      sortValue: (e) => bizNameMap.get(e.businessId) || e.businessId,
      render: (e) => (
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {bizNameMap.get(e.businessId) || e.businessId}
        </span>
      ),
    },
    {
      key: 'eventType',
      header: 'Event',
      sortValue: (e) => e.eventType,
      render: (e) => <span className="font-mono text-xs">{e.eventType}</span>,
    },
    {
      key: 'source',
      header: 'Source',
      sortValue: (e) => e.source,
      render: (e) => <span className="text-xs text-slate-600 dark:text-slate-400">{e.source}</span>,
    },
    {
      key: 'device',
      header: 'Device',
      sortValue: (e) => e.deviceType,
      render: (e) => <span className="text-xs text-slate-600 dark:text-slate-400">{e.deviceType}</span>,
    },
  ];

  return (
    <DashboardLayout
      title="Analytics"
      breadcrumb="Workspace"
      actions={
        <Button size="sm" variant="outline" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tap & Engagement Analytics
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Track NFC taps, QR scans, unique visitors, peak hours, and conversion actions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              className="w-40"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeKey)}
            >
              <option value="1">Today (24h)</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="all">All time</option>
            </NativeSelect>
            <NativeSelect
              className="w-48"
              value={businessFilter}
              onChange={(e) => setBusinessFilter(e.target.value)}
            >
              <option value="ALL">All businesses</option>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            { label: 'Total Events', value: kpis.total },
            { label: 'Profile Views', value: kpis.views },
            { label: 'Unique Visitors', value: kpis.uniqueVisitors },
            { label: 'NFC Taps', value: kpis.nfc },
            { label: 'QR Scans', value: kpis.qr },
          ].map((item) => (
            <Card key={item.label} className="p-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {item.value}
              </p>
            </Card>
          ))}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
              Traffic Source Split (ECharts)
            </h2>
            <EChartBox option={sourceChartOption} />
          </Card>

          <Card className="p-5 lg:col-span-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
              Hourly Activity Profile (ECharts)
            </h2>
            <EChartBox option={hourlyChartOption} />
          </Card>
        </div>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Action Breakdown (Recharts)
          </h2>
          {eventBreakdown.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No events recorded for this date range yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eventBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94A3B8" />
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
                  <Bar dataKey="count" name="Count" fill="#D97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Event Logs</h2>
          <DataTable
            rows={filtered}
            columns={columns}
            searchPlaceholder="Search events, source, or device..."
            searchText={(e) => `${e.eventType} ${e.source} ${e.deviceType} ${bizNameMap.get(e.businessId) || ''}`}
            emptyTitle="No tap events found"
            emptyDescription="Events appear automatically when visitors open a business profile or tap an NFC card."
            pageSize={12}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
