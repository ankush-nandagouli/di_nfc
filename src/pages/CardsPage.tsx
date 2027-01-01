import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Copy, Download, Nfc, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { DataTable, type SimpleColumn } from '@/components/ui/data-table.tsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.tsx';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/primitives.tsx';
import { CountdownBadge } from '@/components/CountdownBadge.tsx';
import {
  assignCardToBusiness,
  bulkImportNFCCards,
  deleteNFCCard,
  listBusinesses,
  listNFCCards,
  publishCard,
  registerNFCCard,
  updateCardStatus,
  updateCardValidity,
} from '@/services/dataService.ts';
import { CARD_STATUSES, CARD_TYPES, type CardStatus, type CardType } from '../../packages/shared/constants/index.ts';
import type { NFCCard } from '../../packages/shared/types/index.ts';
import { csvCell, downloadTextFile, formatDate, isExpiredDate } from '@/lib/utils.ts';

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function ValidityPresets({ onPick }: { onPick: (dateStr: string) => void }) {
  const presets = [
    { label: '30d', days: 30 },
    { label: '90d', days: 90 },
    { label: '6m', days: 180 },
    { label: '1y', days: 365 },
    { label: '2y', days: 730 },
  ];
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {presets.map((p) => (
        <button
          key={p.label}
          type="button"
          onClick={() => onPick(addDaysIso(p.days))}
          className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          +{p.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onPick('')}
        className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        No expiry
      </button>
    </div>
  );
}

export function CardsPage() {
  const { profile, isAdmin, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [assignCard, setAssignCard] = useState<NFCCard | null>(null);
  const [validityCard, setValidityCard] = useState<NFCCard | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [serialNumber, setSerialNumber] = useState('');
  const [cardType, setCardType] = useState<CardType>('NTAG213');
  const [nfcUid, setNfcUid] = useState('');
  const [targetBusinessId, setTargetBusinessId] = useState('');
  const [validUntilDate, setValidUntilDate] = useState('');
  const [bulkCsv, setBulkCsv] = useState('');
  const [bulkType, setBulkType] = useState<CardType>('NTAG213');

  const cardsQuery = useQuery({
    queryKey: ['cards', profile?.id, profile?.role],
    queryFn: listNFCCards,
    enabled: Boolean(profile),
  });

  const businessesQuery = useQuery({
    queryKey: ['businesses', profile?.id, profile?.role],
    queryFn: listBusinesses,
    enabled: Boolean(profile),
  });

  const businesses = businessesQuery.data ?? [];

  const toEndOfDayIso = (dateStr: string): string | null => {
    if (!dateStr) return null;
    const d = new Date(`${dateStr}T23:59:59.999Z`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };

  const registerMutation = useMutation({
    mutationFn: () =>
      registerNFCCard({
        serialNumber,
        cardType,
        nfcUid,
        businessId: targetBusinessId || undefined,
        validUntil: toEndOfDayIso(validUntilDate),
      }),
    onSuccess: (card) => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success(`Registered ${card.serialNumber}`);
      setCreateOpen(false);
      setSerialNumber('');
      setNfcUid('');
      setTargetBusinessId('');
      setValidUntilDate('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Registration failed'),
  });

  const bulkMutation = useMutation({
    mutationFn: async () => {
      const serials = bulkCsv
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter((s) => /^[a-zA-Z0-9_-]{3,40}$/.test(s))
        .slice(0, 50);
      if (serials.length === 0) throw new Error('Enter valid serial numbers (one per line).');
      const res = await bulkImportNFCCards(serials, bulkType);
      return res.createdCount;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success(`Registered ${count} NFC cards`);
      setBulkOpen(false);
      setBulkCsv('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Bulk import failed'),
  });

  const assignMutation = useMutation({
    mutationFn: async () => {
      if (!assignCard || !targetBusinessId) throw new Error('Select a business');
      await assignCardToBusiness(assignCard.id, targetBusinessId, toEndOfDayIso(validUntilDate));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success('Card assigned with 10-minute test timer');
      setAssignCard(null);
      setTargetBusinessId('');
      setValidUntilDate('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Assignment failed'),
  });

  const publishMutation = useMutation({
    mutationFn: (cardId: string) => publishCard(cardId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success('Card confirmed & published online');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Publish failed'),
  });

  const validityMutation = useMutation({
    mutationFn: async () => {
      if (!validityCard) return;
      await updateCardValidity(validityCard.id, toEndOfDayIso(validUntilDate));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success('Card validity date updated');
      setValidityCard(null);
      setValidUntilDate('');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to update validity'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ cardId, status }: { cardId: string; status: CardStatus }) =>
      updateCardStatus(cardId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success('Card status updated');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (c: NFCCard) => deleteNFCCard(c.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      toast.success('Card deleted');
    },
  });

  const rows = (cardsQuery.data ?? []).filter((c) =>
    statusFilter === 'ALL' ? true : c.status === statusFilter,
  );

  const exportCsv = () => {
    const header = ['Serial', 'Type', 'Status', 'Published', 'ValidUntil', 'Redirect URL', 'Business', 'UID', 'Writes'].join(',');
    const lines = rows.map((c) =>
      [
        csvCell(c.serialNumber),
        csvCell(c.cardType),
        csvCell(c.status),
        csvCell(c.isPublished ? 'YES' : 'NO'),
        csvCell(c.validUntil ? formatDate(c.validUntil) : 'No expiry'),
        csvCell(`${window.location.origin}/c/${c.redirectToken}`),
        csvCell(c.businessName || ''),
        csvCell(c.nfcUid || ''),
        csvCell(c.writeCount || 0),
      ].join(','),
    );
    downloadTextFile([header, ...lines].join('\n'), 'di-nfc-inventory.csv', 'text/csv;charset=utf-8');
  };

  const columns: SimpleColumn<NFCCard>[] = [
    {
      key: 'serialNumber',
      header: 'Serial',
      sortValue: (c) => c.serialNumber,
      render: (c) => (
        <div>
          <p className="font-mono font-semibold text-slate-900 dark:text-white">{c.serialNumber}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{c.cardType}</p>
        </div>
      ),
    },
    {
      key: 'token',
      header: 'Permanent URL',
      render: (c) => (
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(`${window.location.origin}/c/${c.redirectToken}`);
            toast.success('Redirect URL copied');
          }}
          className="inline-flex items-center gap-1.5 font-mono text-xs text-amber-700 hover:underline dark:text-amber-400"
        >
          /c/{c.redirectToken}
          <Copy className="h-3 w-3" />
        </button>
      ),
    },
    {
      key: 'businessName',
      header: 'Assigned Business',
      sortValue: (c) => c.businessName || '',
      render: (c) =>
        c.businessName ? (
          <Link to={`/businesses/${c.businessId}`} className="text-sm font-medium hover:underline">
            {c.businessName}
          </Link>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'publish',
      header: 'Live / Timer',
      render: (c) =>
        c.businessId ? (
          c.isPublished ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              Live
            </span>
          ) : (
            <CountdownBadge expiresAt={c.testExpiresAt} />
          )
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'validUntil',
      header: 'Valid Until',
      sortValue: (c) => c.validUntil || '9999-12-31',
      render: (c) => {
        if (!c.validUntil) return <span className="text-xs text-slate-400">No expiry</span>;
        const expired = isExpiredDate(c.validUntil);
        return (
          <span
            className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
              expired ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {expired ? `Expired (${formatDate(c.validUntil)})` : formatDate(c.validUntil)}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (c) => c.status,
      render: (c) =>
        isStaff ? (
          <NativeSelect
            className="h-8 w-32 text-xs"
            value={c.status}
            onChange={(e) => statusMutation.mutate({ cardId: c.id, status: e.target.value as CardStatus })}
          >
            {CARD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.status}</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1">
          {isStaff && (
            <>
              {c.businessId && !c.isPublished && (
                <Button
                  size="sm"
                  disabled={publishMutation.isPending}
                  onClick={() => publishMutation.mutate(c.id)}
                >
                  Confirm
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setValidityCard(c);
                  setValidUntilDate(toDateInputValue(c.validUntil));
                }}
                aria-label="Set validity date"
                title="Set validity date"
              >
                <Calendar className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAssignCard(c);
                  setTargetBusinessId(c.businessId || '');
                  setValidUntilDate(toDateInputValue(c.validUntil));
                }}
              >
                Assign
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link to={`/nfc-writer?card=${encodeURIComponent(c.redirectToken)}`} aria-label="Write NFC tag">
                  <Nfc className="h-4 w-4 text-amber-500" />
                </Link>
              </Button>
            </>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (window.confirm(`Delete NFC card ${c.serialNumber}?`)) deleteMutation.mutate(c);
              }}
              aria-label={`Delete ${c.serialNumber}`}
            >
              <Trash2 className="h-4 w-4 text-red-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="NFC Inventory"
      breadcrumb="Workspace"
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          {isStaff && (
            <>
              <Button size="sm" variant="outline" onClick={() => setBulkOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Bulk Import
              </Button>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Register Card
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              NFC Card Inventory
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Assign cards with a 10-minute test timer, confirm online, and set card validity dates. Expired cards display Dakshyam Innovations contact details only.
            </p>
          </div>
          <div className="w-44">
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              {CARD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search serial, token, or business..."
          searchText={(c) => `${c.serialNumber} ${c.redirectToken} ${c.businessName || ''} ${c.nfcUid || ''}`}
          emptyTitle="No NFC cards registered"
          emptyDescription="Register physical NFC cards to generate permanent redirect tokens."
        />
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent title="Register NFC card" description="Generates a unique permanent /c/{token} redirect URL.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              registerMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Serial number</Label>
              <Input
                required
                placeholder="DI-2026-0001"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Card type</Label>
                <NativeSelect value={cardType} onChange={(e) => setCardType(e.target.value as CardType)}>
                  {CARD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Hardware UID (optional)</Label>
                <Input placeholder="04:A1:22:..." value={nfcUid} onChange={(e) => setNfcUid(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Assign to business (optional)</Label>
              <NativeSelect value={targetBusinessId} onChange={(e) => setTargetBusinessId(e.target.value)}>
                <option value="">Leave unassigned</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (/{b.slug})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label>Card valid until (optional)</Label>
              <Input type="date" value={validUntilDate} onChange={(e) => setValidUntilDate(e.target.value)} />
              <ValidityPresets onPick={setValidUntilDate} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={registerMutation.isPending}>
                Register Card
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent title="Bulk import NFC serials" description="Paste up to 50 serial numbers separated by newlines or commas.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bulkMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Card type</Label>
              <NativeSelect value={bulkType} onChange={(e) => setBulkType(e.target.value as CardType)}>
                {CARD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label>Serial numbers</Label>
              <Textarea
                rows={6}
                placeholder={'DI-2026-0101\nDI-2026-0102\nDI-2026-0103'}
                value={bulkCsv}
                onChange={(e) => setBulkCsv(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={bulkMutation.isPending}>
                {bulkMutation.isPending ? 'Importing...' : 'Import Cards'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(assignCard)} onOpenChange={(o) => !o && setAssignCard(null)}>
        <DialogContent
          title={`Assign ${assignCard?.serialNumber || ''}`}
          description="Starts a 10-minute testing timer until Admin/Staff clicks Confirm to publish online."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              assignMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Target business</Label>
              <NativeSelect
                required
                value={targetBusinessId}
                onChange={(e) => setTargetBusinessId(e.target.value)}
              >
                <option value="">Choose business...</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (/{b.slug})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label>Card valid until (optional)</Label>
              <Input type="date" value={validUntilDate} onChange={(e) => setValidUntilDate(e.target.value)} />
              <ValidityPresets onPick={setValidUntilDate} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAssignCard(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={assignMutation.isPending}>
                Save Assignment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(validityCard)} onOpenChange={(o) => !o && setValidityCard(null)}>
        <DialogContent
          title={`Set Validity — ${validityCard?.serialNumber || ''}`}
          description="After this date, tapping this card shows only Dakshyam Innovations contact details for activation."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              validityMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Valid until date</Label>
              <Input type="date" value={validUntilDate} onChange={(e) => setValidUntilDate(e.target.value)} />
              <ValidityPresets onPick={setValidUntilDate} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setValidityCard(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={validityMutation.isPending}>
                Save Validity
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
