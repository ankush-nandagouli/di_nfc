import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { Button } from '@/components/ui/button.tsx';
import { DataTable, type SimpleColumn } from '@/components/ui/data-table.tsx';
import { listAuditLogs } from '@/services/dataService.ts';
import type { AuditLog } from '../../packages/shared/types/index.ts';
import { csvCell, downloadTextFile, formatDateTime } from '@/lib/utils.ts';

export function AuditLogsPage() {
  const logsQuery = useQuery({
    queryKey: ['audit-logs'],
    queryFn: listAuditLogs,
  });

  const rows = logsQuery.data ?? [];

  const exportCsv = () => {
    const header = ['Timestamp', 'Actor', 'Action', 'Entity Type', 'Entity ID', 'Metadata'].join(',');
    const lines = rows.map((l) =>
      [
        csvCell(formatDateTime(l.createdAt)),
        csvCell(l.userEmail || l.userId),
        csvCell(l.action),
        csvCell(l.entityType),
        csvCell(l.entityId),
        csvCell(l.metadata || ''),
      ].join(','),
    );
    downloadTextFile([header, ...lines].join('\n'), 'di-nfc-audit-logs.csv', 'text/csv;charset=utf-8');
  };

  const columns: SimpleColumn<AuditLog>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      render: (l) => (
        <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
          {formatDateTime(l.createdAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      sortValue: (l) => l.userEmail || l.userId,
      render: (l) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">{l.userEmail || l.userId}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      sortValue: (l) => l.action,
      render: (l) => <span className="font-mono text-xs font-semibold">{l.action}</span>,
    },
    {
      key: 'entity',
      header: 'Target',
      sortValue: (l) => `${l.entityType}:${l.entityId}`,
      render: (l) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {l.entityType} / {l.entityId}
        </span>
      ),
    },
    {
      key: 'metadata',
      header: 'Details',
      render: (l) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">{l.metadata || '—'}</span>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Audit Logs"
      breadcrumb="Administration"
      actions={
        <Button size="sm" variant="outline" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Immutable Audit Trail
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Security-relevant actions across roles, businesses, NFC cards, and platform settings.
          </p>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search actor, action, or target..."
          searchText={(l) => `${l.userEmail || ''} ${l.action} ${l.entityType} ${l.entityId} ${l.metadata || ''}`}
          emptyTitle="No audit entries yet"
          emptyDescription="Actions taken by authenticated users are recorded automatically."
          pageSize={15}
        />
      </div>
    </DashboardLayout>
  );
}
