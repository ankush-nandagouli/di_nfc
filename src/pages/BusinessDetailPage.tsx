import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Input, Label, NativeSelect, Skeleton, Textarea } from '@/components/ui/primitives.tsx';
import { QRCodePanel } from '@/components/QRCodePanel.tsx';
import { CountdownBadge } from '@/components/CountdownBadge.tsx';
import { ImageUploadField } from '@/components/ImageUploadField.tsx';
import {
  addBusinessLink,
  addCatalogueItem,
  assignStaffToBusiness,
  deleteBusinessLink,
  deleteCatalogueItem,
  getBusinessById,
  listAllUsers,
  listBusinessLinks,
  listCatalogueItems,
  listNFCCards,
  publishBusiness,
  removeStaffFromBusiness,
  resetBusinessTest,
  updateBusiness,
  updateCatalogueItemFlags,
} from '@/services/dataService.ts';
import {
  AVAILABILITY_STATUSES,
  BUSINESS_CATEGORIES,
  BUSINESS_STATUSES,
  BUSINESS_TYPE_FIELDS,
  DEFAULT_FEATURE_TOGGLES,
  FEATURE_TOGGLE_ITEMS,
  LINK_ICONS,
  THEME_PRESETS,
  type FeatureToggles,
} from '../../packages/shared/constants/index.ts';
import {
  businessFormSchema,
  businessLinkSchema,
  catalogueItemSchema,
} from '../../packages/shared/schemas/index.ts';
import type {
  BusinessFormValues,
  BusinessLinkValues,
  CatalogueItemValues,
} from '@/types/forms.ts';
import { formatCurrency, isSafeHttpUrl } from '@/lib/utils.ts';

type TabKey = 'profile' | 'features' | 'catalogue' | 'links' | 'cards' | 'staff';

export function BusinessDetailPage() {
  const { id = '' } = useParams();
  const { profile, isAdmin, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('profile');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [typeDetails, setTypeDetails] = useState<Record<string, string>>({});
  const [featureToggles, setFeatureToggles] = useState<FeatureToggles>(DEFAULT_FEATURE_TOGGLES);

  const businessQuery = useQuery({
    queryKey: ['business', id],
    queryFn: () => getBusinessById(id),
    enabled: Boolean(id),
  });

  const catalogueQuery = useQuery({
    queryKey: ['catalogue', id],
    queryFn: () => listCatalogueItems(id),
    enabled: Boolean(id),
  });

  const linksQuery = useQuery({
    queryKey: ['links', id],
    queryFn: () => listBusinessLinks(id),
    enabled: Boolean(id),
  });

  const cardsQuery = useQuery({
    queryKey: ['cards', profile?.id, profile?.role],
    queryFn: listNFCCards,
    enabled: Boolean(profile),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: listAllUsers,
    enabled: Boolean(isAdmin && tab === 'staff'),
  });

  const business = businessQuery.data;

  const profileForm = useForm<BusinessFormValues>({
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
      city: '',
      state: '',
      country: 'India',
      workingHours: '',
      themePreset: 'light',
      accentColor: '#D97706',
      status: 'ACTIVE',
    },
  });

  useEffect(() => {
    if (!business) return;
    profileForm.reset({
      name: business.name,
      slug: business.slug,
      category: business.category,
      description: business.description || '',
      logo: business.logo || '',
      coverImage: business.coverImage || '',
      phone: business.phone || '',
      whatsapp: business.whatsapp || '',
      email: business.email || '',
      website: business.website || '',
      googleReviewUrl: business.googleReviewUrl || '',
      address: business.address || '',
      city: business.city || '',
      state: business.state || '',
      country: business.country || 'India',
      workingHours: business.workingHours || '',
      themePreset: business.themePreset || 'light',
      accentColor: business.accentColor || '#D97706',
      status: business.status,
    });
    setTypeDetails(business.businessDetails || {});
    setFeatureToggles({ ...DEFAULT_FEATURE_TOGGLES, ...(business.featureToggles || {}) });
  }, [business, profileForm]);

  const itemForm = useForm<CatalogueItemValues>({
    resolver: zodResolver(catalogueItemSchema) as never,
    defaultValues: {
      name: '',
      description: '',
      price: undefined,
      discountPrice: undefined,
      showPrice: true,
      image: '',
      category: '',
      availability: 'IN_STOCK',
      displayOrder: 0,
      isActive: true,
    },
  });

  const linkForm = useForm<BusinessLinkValues>({
    resolver: zodResolver(businessLinkSchema) as never,
    defaultValues: {
      title: '',
      url: '',
      icon: 'link',
      displayOrder: 0,
      isActive: true,
    },
  });

  const selectedCategory = profileForm.watch('category');
  const dynamicFields = BUSINESS_TYPE_FIELDS[selectedCategory] || BUSINESS_TYPE_FIELDS.Other;
  const logoValue = profileForm.watch('logo') || '';
  const coverValue = profileForm.watch('coverImage') || '';
  const itemImageValue = itemForm.watch('image') || '';
  const itemShowPrice = itemForm.watch('showPrice') !== false;

  const saveProfileMutation = useMutation({
    mutationFn: (values: BusinessFormValues) =>
      updateBusiness(id, { ...values, businessDetails: typeDetails, featureToggles }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
  });

  const saveTogglesMutation = useMutation({
    mutationFn: (nextToggles: FeatureToggles) => updateBusiness(id, { featureToggles: nextToggles }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      toast.success('Feature settings saved');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to save toggle'),
  });

  const publishMutation = useMutation({
    mutationFn: (publish: boolean) => publishBusiness(id, publish),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success(updated.isPublished ? 'Business published online' : 'Moved to unpublished state');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Publish update failed'),
  });

  const resetTestMutation = useMutation({
    mutationFn: () => resetBusinessTest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      queryClient.invalidateQueries({ queryKey: ['businesses'] });
      toast.success('10-minute testing timer restarted');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to restart timer'),
  });

  const toggleVerifiedMutation = useMutation({
    mutationFn: (next: boolean) => updateBusiness(id, { isVerified: next }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      toast.success('Verification status updated');
    },
  });

  const addItemMutation = useMutation({
    mutationFn: (values: CatalogueItemValues) => addCatalogueItem(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalogue', id] });
      itemForm.reset({
        name: '',
        description: '',
        price: undefined,
        discountPrice: undefined,
        showPrice: true,
        image: '',
        category: '',
        availability: 'IN_STOCK',
        displayOrder: 0,
        isActive: true,
      });
      toast.success('Catalogue work photo added');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to add item'),
  });

  const toggleItemPriceMutation = useMutation({
    mutationFn: ({ itemId, showPrice }: { itemId: string; showPrice: boolean }) =>
      updateCatalogueItemFlags(id, itemId, { showPrice }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalogue', id] });
      toast.success('Price visibility updated');
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => deleteCatalogueItem(id, itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalogue', id] });
      toast.success('Item removed');
    },
  });

  const addLinkMutation = useMutation({
    mutationFn: (values: BusinessLinkValues) => addBusinessLink(id, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['links', id] });
      linkForm.reset();
      toast.success('Link added');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to add link'),
  });

  const deleteLinkMutation = useMutation({
    mutationFn: (linkId: string) => deleteBusinessLink(id, linkId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['links', id] });
      toast.success('Link deleted');
    },
  });

  const assignStaffMutation = useMutation({
    mutationFn: (staffId: string) => assignStaffToBusiness(id, staffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      setSelectedStaffId('');
      toast.success('Staff assigned');
    },
  });

  const removeStaffMutation = useMutation({
    mutationFn: (staffId: string) => removeStaffFromBusiness(id, staffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business', id] });
      toast.success('Staff removed');
    },
  });

  if (businessQuery.isLoading) {
    return (
      <DashboardLayout title="Loading..." breadcrumb="Businesses">
        <Skeleton className="h-96 rounded-xl" />
      </DashboardLayout>
    );
  }

  if (!business) {
    return (
      <DashboardLayout title="Not Found" breadcrumb="Businesses">
        <Card className="p-8 text-center space-y-3">
          <p className="font-semibold text-slate-900 dark:text-white">Business not found</p>
          <Button asChild variant="outline">
            <Link to="/businesses">Back to businesses</Link>
          </Button>
        </Card>
      </DashboardLayout>
    );
  }

  const publicUrl = `${window.location.origin}/${business.slug}`;
  const assignedCards = (cardsQuery.data ?? []).filter((c) => c.businessId === business.id);
  const staffCandidates = (usersQuery.data ?? []).filter((u) => u.role === 'STAFF' && u.isActive);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'profile', label: 'Profile & Fields' },
    { key: 'features', label: 'Feature Toggles' },
    { key: 'catalogue', label: `Work & Catalogue (${catalogueQuery.data?.length ?? 0})` },
    { key: 'links', label: `Links (${linksQuery.data?.length ?? 0})` },
    { key: 'cards', label: `Cards & QR (${assignedCards.length})` },
    ...(isAdmin ? [{ key: 'staff' as TabKey, label: 'Staff Access' }] : []),
  ];

  const handleToggleSwitch = (key: keyof FeatureToggles) => {
    const next = { ...featureToggles, [key]: !featureToggles[key] };
    setFeatureToggles(next);
    saveTogglesMutation.mutate(next);
  };

  return (
    <DashboardLayout
      title={business.name}
      breadcrumb="Businesses"
      actions={
        <Button asChild size="sm" variant="outline">
          <a href={`/${business.slug}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
            Live Card
          </a>
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Publish Status & 10-minute Test Timer Banner */}
        <Card
          className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            business.isPublished
              ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'
              : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/25'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {business.isPublished ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Published Online
              </span>
            ) : (
              <CountdownBadge expiresAt={business.testExpiresAt} />
            )}
            <span className="text-xs text-slate-700 dark:text-slate-300">
              {business.isPublished
                ? 'This digital card is live for visitors and assigned NFC cards.'
                : 'Visitors can preview during the 10-minute test window. Confirm publish to stay live permanently.'}
            </span>
          </div>
          {isStaff && (
            <div className="flex items-center gap-2 shrink-0">
              {!business.isPublished && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resetTestMutation.isPending}
                    onClick={() => resetTestMutation.mutate()}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restart 10m Test
                  </Button>
                  <Button
                    size="sm"
                    disabled={publishMutation.isPending}
                    onClick={() => publishMutation.mutate(true)}
                  >
                    Publish Online
                  </Button>
                </>
              )}
              {business.isPublished && isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={publishMutation.isPending}
                  onClick={() => publishMutation.mutate(false)}
                >
                  Unpublish
                </Button>
              )}
            </div>
          )}
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/businesses"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            All businesses
          </Link>
          {isAdmin && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => toggleVerifiedMutation.mutate(!business.isVerified)}
            >
              {business.isVerified ? 'Revoke Verified Badge' : 'Mark as Verified'}
            </Button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                tab === t.key
                  ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <Card className="p-6">
            <form
              onSubmit={profileForm.handleSubmit((vals) => saveProfileMutation.mutate(vals))}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Business name</Label>
                  <Input {...profileForm.register('name')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug</Label>
                  <Input {...profileForm.register('slug')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Business type</Label>
                  <NativeSelect {...profileForm.register('category')}>
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input {...profileForm.register('phone')} />
                </div>
                <div className="space-y-1.5">
                  <Label>WhatsApp</Label>
                  <Input {...profileForm.register('whatsapp')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" {...profileForm.register('email')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Website</Label>
                  <Input placeholder="https://example.com" {...profileForm.register('website')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Google Review Link</Label>
                  <Input placeholder="https://g.page/r/.../review" {...profileForm.register('googleReviewUrl')} />
                </div>
                <div className="space-y-1.5">
                  <Label>Working hours</Label>
                  <Input {...profileForm.register('workingHours')} />
                </div>
                {isStaff && (
                  <div className="space-y-1.5">
                    <Label>Status</Label>
                    <NativeSelect {...profileForm.register('status')}>
                      {BUSINESS_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea {...profileForm.register('description')} />
              </div>

              {/* Dynamic Business-Type Specific Fields */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedCategory} — Business-Specific Fields
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tailored details displayed on the public card for this business category.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dynamicFields.map((field) => (
                    <div
                      key={field.key}
                      className={field.type === 'textarea' ? 'space-y-1 sm:col-span-2' : 'space-y-1'}
                    >
                      <Label>{field.label}</Label>
                      {field.type === 'textarea' ? (
                        <Textarea
                          className="min-h-[68px]"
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Address</Label>
                  <Input {...profileForm.register('address')} />
                </div>
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input {...profileForm.register('city')} />
                </div>
                <div className="space-y-1.5">
                  <Label>State</Label>
                  <Input {...profileForm.register('state')} />
                </div>
              </div>

              {/* WebP Image Uploads for Logo & Cover */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ImageUploadField
                  label="Business Logo"
                  folder="di_nfc/logos"
                  maxDimension={600}
                  value={logoValue}
                  onChange={(url) => profileForm.setValue('logo', url, { shouldDirty: true })}
                  helperText="Square logo · auto-converted to WebP"
                />
                <ImageUploadField
                  label="Cover Banner"
                  folder="di_nfc/banners"
                  maxDimension={1600}
                  value={coverValue}
                  onChange={(url) => profileForm.setValue('coverImage', url, { shouldDirty: true })}
                  helperText="Wide banner · auto-converted to WebP"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Theme preset</Label>
                  <NativeSelect {...profileForm.register('themePreset')}>
                    {THEME_PRESETS.map((t) => (
                      <option key={t} value={t}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label>Accent color</Label>
                  <div className="flex gap-2">
                    <Input type="color" className="w-12 p-1" {...profileForm.register('accentColor')} />
                    <Input {...profileForm.register('accentColor')} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2">
                <Button type="submit" disabled={saveProfileMutation.isPending}>
                  {saveProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {tab === 'features' && (
          <Card className="p-6 space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Public Card Feature Toggles
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Turn individual buttons and sections on or off instantly for this business card.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FEATURE_TOGGLE_ITEMS.map((item) => {
                const enabled = featureToggles[item.key] !== false;
                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => handleToggleSwitch(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors ${
                        enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                          enabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {tab === 'catalogue' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-1 h-fit">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Add Work Photo / Item
              </h3>
              <form
                onSubmit={itemForm.handleSubmit((vals) => addItemMutation.mutate(vals))}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Title / Work Name</Label>
                  <Input placeholder="Bridal Makeup Look" {...itemForm.register('name')} />
                </div>

                <ImageUploadField
                  label="Work Photo"
                  folder="di_nfc/catalogue"
                  maxDimension={1400}
                  value={itemImageValue}
                  onChange={(url) => itemForm.setValue('image', url, { shouldDirty: true })}
                  helperText="Converted to WebP before upload"
                />

                <div className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Show price on card
                    </p>
                    <p className="text-[11px] text-slate-500">Turn off to display photo only</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={itemShowPrice}
                    onClick={() => itemForm.setValue('showPrice', !itemShowPrice)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      itemShowPrice ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        itemShowPrice ? 'translate-x-4' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {itemShowPrice && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Price (optional)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Optional"
                        {...itemForm.register('price', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Offer Price</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Optional"
                        {...itemForm.register('discountPrice', { setValueAs: (v) => (v === '' ? undefined : Number(v)) })}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <Input placeholder="Portfolio" {...itemForm.register('category')} />
                  </div>
                  <div className="space-y-1">
                    <Label>Availability</Label>
                    <NativeSelect {...itemForm.register('availability')}>
                      {AVAILABILITY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Description</Label>
                  <Textarea className="min-h-[64px]" {...itemForm.register('description')} />
                </div>
                <Button type="submit" className="w-full" disabled={addItemMutation.isPending}>
                  <Plus className="h-4 w-4" />
                  Add to Gallery
                </Button>
              </form>
            </Card>

            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
              {(catalogueQuery.data ?? []).length === 0 ? (
                <Card className="p-8 text-center sm:col-span-2 space-y-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    No work photos or items yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Upload work photos (automatically compressed to WebP) with optional pricing.
                  </p>
                </Card>
              ) : (
                catalogueQuery.data!.map((item) => {
                  const priceShown = item.showPrice !== false;
                  return (
                    <Card key={item.id} className="overflow-hidden flex flex-col">
                      <div className="aspect-video bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        {isSafeHttpUrl(item.image) ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-lg font-bold text-slate-400">
                            {item.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex flex-1 flex-col gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                            {item.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => deleteItemMutation.mutate(item.id)}
                            className="text-slate-400 hover:text-red-500"
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.category || 'Portfolio'} · {item.availability.replace(/_/g, ' ')}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                          <div>
                            {priceShown && (item.discountPrice != null || item.price != null) ? (
                              <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                                {formatCurrency(item.discountPrice ?? item.price)}
                                {item.discountPrice != null && item.price != null && (
                                  <span className="ml-1.5 text-xs font-normal line-through text-slate-400">
                                    {formatCurrency(item.price)}
                                  </span>
                                )}
                              </p>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {priceShown ? 'No price set' : 'Price hidden'}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              toggleItemPriceMutation.mutate({ itemId: item.id, showPrice: !priceShown })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {priceShown ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {priceShown ? 'Price On' : 'Price Off'}
                          </button>
                        </div>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'links' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="p-5 h-fit">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Add Custom Link
              </h3>
              <form
                onSubmit={linkForm.handleSubmit((vals) => addLinkMutation.mutate(vals))}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <Label>Title</Label>
                  <Input placeholder="Instagram Profile" {...linkForm.register('title')} />
                </div>
                <div className="space-y-1">
                  <Label>URL</Label>
                  <Input placeholder="https://..." {...linkForm.register('url')} />
                  {linkForm.formState.errors.url && (
                    <p className="text-xs text-red-500">{linkForm.formState.errors.url.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label>Icon</Label>
                  <NativeSelect {...linkForm.register('icon')}>
                    {LINK_ICONS.map((ic) => (
                      <option key={ic.value} value={ic.value}>
                        {ic.label}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <Button type="submit" className="w-full" disabled={addLinkMutation.isPending}>
                  <Plus className="h-4 w-4" />
                  Add Link
                </Button>
              </form>
            </Card>

            <Card className="p-5 lg:col-span-2">
              {(linksQuery.data ?? []).length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No custom links yet. Add social profiles, menus, or booking links.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {linksQuery.data!.map((lnk) => (
                    <div key={lnk.id} className="flex items-center justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {lnk.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                          {lnk.url}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteLinkMutation.mutate(lnk.id)}
                        aria-label={`Delete ${lnk.title}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'cards' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="p-6 flex flex-col items-center gap-3 text-center">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Public Profile QR Code
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono break-all">{publicUrl}</p>
              <QRCodePanel value={`${publicUrl}?via=qr`} filename={`${business.slug}-qr`} size={220} />
            </Card>

            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Assigned NFC Cards
                </h3>
                <Button asChild size="sm" variant="outline">
                  <Link to="/cards">Inventory</Link>
                </Button>
              </div>
              {assignedCards.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No physical NFC cards are assigned to this business yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {assignedCards.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-mono font-semibold text-slate-900 dark:text-white">
                          {c.serialNumber}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {c.cardType} · {c.status}
                        </p>
                      </div>
                      <Link
                        to={`/c/${c.redirectToken}`}
                        className="font-mono text-xs text-amber-600 hover:underline dark:text-amber-400"
                      >
                        /c/{c.redirectToken}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'staff' && isAdmin && (
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Staff Assignments
            </h3>
            <div className="flex flex-wrap gap-2">
              <div className="w-72">
                <NativeSelect
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                >
                  <option value="">Select staff member...</option>
                  {staffCandidates.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button
                disabled={!selectedStaffId || assignStaffMutation.isPending}
                onClick={() => assignStaffMutation.mutate(selectedStaffId)}
              >
                <UserPlus className="h-4 w-4" />
                Assign
              </Button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(business.staffIds ?? []).length === 0 ? (
                <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                  No staff members assigned to this business yet.
                </p>
              ) : (
                business.staffIds!.map((sid) => {
                  const u = usersQuery.data?.find((x) => x.id === sid);
                  return (
                    <div key={sid} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">
                          {u ? u.name : sid}
                        </p>
                        {u && <p className="text-xs text-slate-500">{u.email}</p>}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeStaffMutation.mutate(sid)}
                      >
                        <UserMinus className="h-4 w-4 text-red-500" />
                        Remove
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
