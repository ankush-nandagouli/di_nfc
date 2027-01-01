import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ExternalLink, Plus, Settings2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { DataTable, type SimpleColumn } from '@/components/ui/data-table.tsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.tsx';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/primitives.tsx';
import { CountdownBadge } from '@/components/CountdownBadge.tsx';
import {
  createBusiness,
  deleteBusiness,
  listAllUsers,
  listBusinesses,
  publishBusiness,
} from '@/services/dataService.ts';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_STATUSES,
  BUSINESS_TYPE_FIELDS,
  THEME_PRESETS,
} from '../../packages/shared/constants/index.ts';
import { businessFormSchema } from '../../packages/shared/schemas/index.ts';
import type { Business } from '../../packages/shared/types/index.ts';
import type { BusinessFormValues } from '@/types/forms.ts';
import { formatDate, slugify } from '@/lib/utils.ts';

export function BusinessesPage() {
  const { profile, isAdmin, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ownerOverride, setOwnerOverride] = useState('');
  const [typeDetails, setTypeDetails] = useState<Record<string, string>>({});

  const businessesQuery = useQuery({
    queryKey: ['businesses', profile?.id, profile?.role],
    queryFn: listBusinesses,
    enabled: Boolean(profile),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: listAllUsers,
    enabled: Boolean(isAdmin && createOpen),
  });

  const form = useForm<BusinessFormValues>({
    resolver: zodResolver(businessFormSchema) as never,
    defaultValues: {
      name: '',
      slug: '',
      category: BUSINESS_CATEGORIES[0],
      description: '',
      logo: '',
      coverImage: '',
      phone: '',
      whatsapp: '',
      email: '',
      website: '',
      googleReviewUrl: '',
      address: '',
      city: 'Waraseoni',
      state: 'Madhya Pradesh',
      country: 'India',
      workingHours: 'Mon–Sat, 10:00 AM – 8:00 PM',
      themePreset: 'light',
      accentColor: '#D97706',
      status: 'ACTIVE',
    },
  });

  const selectedCategory = form.watch('category');
  const dynamicFields = BUSINESS_TYPE_FIELDS[selectedCategory] || BUSINESS_TYPE_FIELDS.Other;

  const createMutation = useMutation({
    mutationFn: (values: BusinessFormValues) =>
      createBusiness({ ...values, businessDetails: typeDetails }, ownerOverride || undefined),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success(`${created.name} created with a 10-minute test window`);
      setCreateOpen(false);
      setOwnerOverride('');
      setTypeDetails({});
      form.reset();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to create business');
    },
  });

  const publishMutation = useMutation({
    mutationFn: (biz: Business) => publishBusiness(biz.id, true),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success(`${updated.name} is now published live`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to publish'),
  });

  const deleteMutation = useMutation({
    mutationFn: (biz: Business) => deleteBusiness(biz.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success('Business deleted');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete business');
    },
  });

  const rows = (businessesQuery.data ?? []).filter((b) =>
    statusFilter === 'ALL' ? true : b.status === statusFilter,
  );

  const columns: SimpleColumn<Business>[] = [
    {
      key: 'name',
      header: 'Business',
      sortValue: (b) => b.name,
      render: (b) => (
        <div className="min-w-[180px]">
          <Link
            to={`/businesses/${b.id}`}
            className="font-semibold text-slate-900 hover:text-amber-600 dark:text-slate-100 dark:hover:text-amber-400"
          >
            {b.name}
          </Link>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">/{b.slug}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (b) => b.category,
      render: (b) => <span className="text-slate-700 dark:text-slate-300">{b.category}</span>,
    },
    {
      key: 'publish',
      header: 'Live State',
      sortValue: (b) => (b.isPublished ? 'Published' : 'Testing'),
      render: (b) =>
        b.isPublished ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
            <CheckCircle2 className="h-3 w-3" />
            Published
          </span>
        ) : (
          <CountdownBadge expiresAt={b.testExpiresAt} />
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (b) => b.status,
      render: (b) => (
        <span
          className={`text-xs font-semibold ${
            b.status === 'ACTIVE'
              ? 'text-emerald-700 dark:text-emerald-400'
              : b.status === 'SUSPENDED'
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {b.status}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (b) => (
        <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {formatDate(b.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (b) => (
        <div className="inline-flex items-center gap-1.5">
          {isStaff && !b.isPublished && (
            <Button
              size="sm"
              disabled={publishMutation.isPending}
              onClick={() => publishMutation.mutate(b)}
            >
              Publish
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <Link to={`/businesses/${b.id}`}>
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <a href={`/${b.slug}`} target="_blank" rel="noopener noreferrer" aria-label="Open public card">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
          {(isAdmin || b.ownerId === profile?.id) && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Delete ${b.name}`}
              onClick={() => {
                if (window.confirm(`Delete business "${b.name}"? This cannot be undone.`)) {
                  deleteMutation.mutate(b);
                }
              }}
            >
              <Trash2 className="h-3.5 w-3.5 text-red-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      title="Businesses"
      breadcrumb="Workspace"
      actions={
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Business
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Business Profiles
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              New businesses start with a 10-minute test timer until Admin or Staff publishes them online.
            </p>
          </div>
          <div className="w-44">
            <NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              {BUSINESS_STATUSES.map((s) => (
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
          searchPlaceholder="Search by name, slug, or city..."
          searchText={(b) => `${b.name} ${b.slug} ${b.category} ${b.city || ''}`}
          emptyTitle="No business profiles found"
          emptyDescription="Create a business profile to start issuing NFC cards and QR codes."
        />
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          title="Create business profile"
          description="Starts a 10-minute live testing window. Admin/Staff confirms publish to keep it permanently online."
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          <form
            onSubmit={form.handleSubmit((vals) => createMutation.mutate(vals))}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-name">Business name</Label>
                <Input
                  id="biz-name"
                  placeholder="Dakshyam Roast House"
                  {...form.register('name', {
                    onChange: (e) => {
                      const slug = slugify(e.target.value);
                      if (!form.getFieldState('slug').isDirty) {
                        form.setValue('slug', slug, { shouldValidate: true });
                      }
                    },
                  })}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-red-500">{form.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-slug">Public slug</Label>
                <Input id="biz-slug" placeholder="dakshyam-roast" {...form.register('slug')} />
                {form.formState.errors.slug && (
                  <p className="text-xs text-red-500">{form.formState.errors.slug.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-cat">Business type</Label>
                <NativeSelect
                  id="biz-cat"
                  {...form.register('category', {
                    onChange: () => setTypeDetails({}),
                  })}
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="biz-theme">Theme preset</Label>
                <NativeSelect id="biz-theme" {...form.register('themePreset')}>
                  {THEME_PRESETS.map((t) => (
                    <option key={t} value={t}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {isAdmin && (usersQuery.data?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="biz-owner">Assign owner (optional)</Label>
                <NativeSelect
                  id="biz-owner"
                  value={ownerOverride}
                  onChange={(e) => setOwnerOverride(e.target.value)}
                >
                  <option value="">Myself ({profile?.email})</option>
                  {usersQuery.data?.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="biz-desc">Short description</Label>
              <Textarea
                id="biz-desc"
                placeholder="Tell visitors what your business offers..."
                {...form.register('description')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-phone">Phone</Label>
                <Input id="biz-phone" placeholder="+91 9876543210" {...form.register('phone')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="biz-wa">WhatsApp number</Label>
                <Input id="biz-wa" placeholder="+91 9876543210" {...form.register('whatsapp')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-review">Google Review Link (optional)</Label>
              <Input
                id="biz-review"
                placeholder="https://g.page/r/.../review"
                {...form.register('googleReviewUrl')}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="biz-city">City</Label>
                <Input id="biz-city" {...form.register('city')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="biz-state">State</Label>
                <Input id="biz-state" {...form.register('state')} />
              </div>
            </div>

            {/* Dynamic Business-Type Specific Fields */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {selectedCategory} — Specific Fields
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {dynamicFields.map((field) => (
                  <div
                    key={field.key}
                    className={field.type === 'textarea' ? 'space-y-1 sm:col-span-2' : 'space-y-1'}
                  >
                    <Label>{field.label}</Label>
                    {field.type === 'textarea' ? (
                      <Textarea
                        className="min-h-[60px]"
                        placeholder={field.placeholder}
                        value={typeDetails[field.key] || ''}
                        onChange={(e) =>
                          setTypeDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                      />
                    ) : (
                      <Input
                        type={field.type === 'url' ? 'url' : 'text'}
                        placeholder={field.placeholder}
                        value={typeDetails[field.key] || ''}
                        onChange={(e) =>
                          setTypeDetails((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create (10-min Test)'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
