import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DashboardLayout } from '@/layouts/DashboardLayout.tsx';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Input, Label } from '@/components/ui/primitives.tsx';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton.tsx';
import {
  changeOwnPassword,
  getPlatformSettings,
  savePlatformSettings,
  updateOwnProfile,
} from '@/services/dataService.ts';

export function SettingsPage() {
  const { profile, isAdmin, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['platform-settings'],
    queryFn: getPlatformSettings,
    enabled: Boolean(isAdmin),
  });

  const [siteName, setSiteName] = useState('DI NFC');
  const [tapBaseUrl, setTapBaseUrl] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [defaultCountry, setDefaultCountry] = useState('India');

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (settingsQuery.data) {
      setSiteName(settingsQuery.data.siteName);
      setTapBaseUrl(settingsQuery.data.tapBaseUrl);
      setSupportWhatsapp(settingsQuery.data.supportWhatsapp || '');
      setSupportPhone(settingsQuery.data.supportPhone || '');
      setSupportEmail(settingsQuery.data.supportEmail || '');
      setDefaultCountry(settingsQuery.data.defaultCountry || 'India');
    }
  }, [settingsQuery.data]);

  const profileMutation = useMutation({
    mutationFn: () => updateOwnProfile(name, phone),
    onSuccess: async () => {
      await refreshProfile();
      toast.success('Account profile saved');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Save failed'),
  });

  const passwordMutation = useMutation({
    mutationFn: () => changeOwnPassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated. Other sessions have been signed out.');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to update password'),
  });

  const platformMutation = useMutation({
    mutationFn: () =>
      savePlatformSettings({
        siteName,
        tapBaseUrl,
        supportWhatsapp,
        supportPhone,
        supportEmail,
        defaultCountry,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform-settings'] });
      toast.success('Platform settings saved');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Save failed'),
  });

  return (
    <DashboardLayout title="Settings" breadcrumb="Workspace">
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Update your account profile, password, install the app for offline access, and manage platform defaults.
          </p>
        </div>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Account Profile</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              profileMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Display name</Label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input disabled value={profile?.email || ''} />
              </div>
              <div className="space-y-1.5">
                <Label>Assigned role</Label>
                <Input disabled value={profile?.role || ''} />
              </div>
            </div>
            <Button type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending ? 'Saving...' : 'Save Account'}
            </Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Change Password</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              passwordMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Current password</Label>
                <Input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>New password</Label>
                <Input
                  required
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </Card>

        {isAdmin && (
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Platform Settings (Super Admin)
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                platformMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Site name</Label>
                  <Input required value={siteName} onChange={(e) => setSiteName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Default country</Label>
                  <Input value={defaultCountry} onChange={(e) => setDefaultCountry(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Permanent tap base URL</Label>
                <Input
                  required
                  type="url"
                  placeholder="https://tap.dakshyaminnovations.in"
                  value={tapBaseUrl}
                  onChange={(e) => setTapBaseUrl(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Support WhatsApp number</Label>
                  <Input
                    placeholder="+91 9876543210"
                    value={supportWhatsapp}
                    onChange={(e) => setSupportWhatsapp(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Support phone number</Label>
                  <Input
                    placeholder="+91 9876543210"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Support email address</Label>
                <Input
                  type="email"
                  placeholder="support@dakshyaminnovations.in"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                />
                <p className="text-[11px] text-slate-500">
                  Shown on the Card Needs Attention / Expired page so customers can contact Dakshyam Innovations directly.
                </p>
              </div>
              <Button type="submit" disabled={platformMutation.isPending}>
                {platformMutation.isPending ? 'Saving...' : 'Save Platform Settings'}
              </Button>
            </form>
          </Card>
        )}

        <Card className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Progressive Web App
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Install DI NFC on your home screen or desktop for faster launch and offline shell access.
            </p>
          </div>
          <PWAInstallButton />
        </Card>
      </div>
    </DashboardLayout>
  );
}
