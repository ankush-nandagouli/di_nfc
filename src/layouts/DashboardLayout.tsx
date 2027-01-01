import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Briefcase,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Nfc,
  QrCode,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton.tsx';
import { cn } from '@/lib/utils.ts';
import { DAKSHYAM_LOGO_URL } from '../../packages/shared/constants/index.ts';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: ('SUPER_ADMIN' | 'STAFF' | 'BUSINESS_OWNER')[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/businesses', label: 'Businesses', icon: Briefcase },
  { to: '/cards', label: 'NFC Inventory', icon: CreditCard },
  { to: '/nfc-writer', label: 'NFC Writer', icon: Nfc, roles: ['SUPER_ADMIN', 'STAFF'] },
  { to: '/qr', label: 'QR Studio', icon: QrCode },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['SUPER_ADMIN'] },
  { to: '/admin/audit', label: 'Audit Logs', icon: ShieldAlert, roles: ['SUPER_ADMIN'] },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('di_nfc_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('di_nfc_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('di_nfc_theme', 'light');
    }
  }, [dark]);

  return { dark, toggle: () => setDark((d) => !d) };
}

export function DashboardLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { profile, signOutUser } = useAuth();
  const { dark, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.roles) return true;
    return profile ? item.roles.includes(profile.role) : false;
  });

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/');
  };

  const roleLabel =
    profile?.role === 'SUPER_ADMIN'
      ? 'Super Admin'
      : profile?.role === 'STAFF'
        ? 'Staff'
        : 'Business Owner';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1117] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1622]">
        <div className="flex h-16 items-center px-5 border-b border-slate-200 dark:border-slate-800">
          <Link to="/" className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            <img src={DAKSHYAM_LOGO_URL} alt="Dakshyam Innovations" className="h-8 w-8 rounded-md object-contain shrink-0" />
            <span>DI NFC</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800 space-y-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {profile?.name || 'User'}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {roleLabel}
            </p>
          </div>
          <Button variant="outline" size="sm" className="w-full justify-start" onClick={() => void handleSignOut()}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 bg-white dark:bg-[#0F1622] border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <img src={DAKSHYAM_LOGO_URL} alt="Dakshyam Innovations" className="h-7 w-7 rounded-md object-contain shrink-0" />
                <span className="text-base font-bold">DI NFC</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                        isActive
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-400',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              <Button variant="outline" size="sm" className="w-full" onClick={() => void handleSignOut()}>
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1117]/90 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">
              <span>{breadcrumb || 'Workspace'}</span>
              <span className="mx-2 opacity-50">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{title}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggle}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {actions}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8 max-w-7xl w-full mx-auto" key={location.pathname}>
          {children}
        </main>
      </div>
    </div>
  );
}
