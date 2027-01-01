import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from '@/stores/authContext.tsx';
import { ErrorBoundary } from '@/components/ErrorBoundary.tsx';
import { OfflineIndicator, PWAUpdatePrompt } from '@/components/pwa/PWABanners.tsx';
import { LandingPage } from '@/pages/LandingPage.tsx';
import { LoginPage } from '@/pages/LoginPage.tsx';
import { DashboardPage } from '@/pages/DashboardPage.tsx';
import { BusinessesPage } from '@/pages/BusinessesPage.tsx';
import { BusinessDetailPage } from '@/pages/BusinessDetailPage.tsx';
import { CardsPage } from '@/pages/CardsPage.tsx';
import { NFCWriterPage } from '@/pages/NFCWriterPage.tsx';
import { QRStudioPage } from '@/pages/QRStudioPage.tsx';
import { AnalyticsPage } from '@/pages/AnalyticsPage.tsx';
import { NotificationsPage } from '@/pages/NotificationsPage.tsx';
import { AdminUsersPage } from '@/pages/AdminUsersPage.tsx';
import { AuditLogsPage } from '@/pages/AuditLogsPage.tsx';
import { SettingsPage } from '@/pages/SettingsPage.tsx';
import { RedirectResolverPage } from '@/pages/RedirectResolverPage.tsx';
import { PublicCardPage } from '@/pages/PublicCardPage.tsx';
import { NotFoundPage } from '@/pages/NotFoundPage.tsx';
import type { UserRole } from '../packages/shared/constants/index.ts';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, profile, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1117]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (!profile.isActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1117] p-6">
        <div className="max-w-sm text-center space-y-2">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Account suspended</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Contact your DI NFC administrator to reactivate your account.
          </p>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <OfflineIndicator />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/c/:redirectToken" element={<RedirectResolverPage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/businesses"
                element={
                  <ProtectedRoute>
                    <BusinessesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/businesses/:id"
                element={
                  <ProtectedRoute>
                    <BusinessDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cards"
                element={
                  <ProtectedRoute>
                    <CardsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/nfc-writer"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'STAFF']}>
                    <NFCWriterPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/qr"
                element={
                  <ProtectedRoute>
                    <QRStudioPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <AdminUsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/audit"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="/404" element={<NotFoundPage />} />
              <Route path="/:slug" element={<PublicCardPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <PWAUpdatePrompt />
            <Toaster position="top-right" richColors />
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
