import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  claimInitialAdmin,
  fetchAuthStatus,
  fetchCurrentUser,
  loginWithPassword,
  logoutSession,
  registerOwnerAccount,
} from '@/services/dataService.ts';
import type { AppUser } from '../../packages/shared/types/index.ts';

interface AuthContextValue {
  user: AppUser | null;
  profile: AppUser | null;
  authReady: boolean;
  needsSetup: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isOwner: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; phone?: string; password: string }) => Promise<void>;
  setupAdmin: (input: { name: string; email: string; phone?: string; password: string }) => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const queryClient = useQueryClient();

  const refreshProfile = useCallback(async () => {
    const [status, currentUser] = await Promise.all([
      fetchAuthStatus().catch(() => ({ needsSetup: false })),
      fetchCurrentUser(),
    ]);
    setNeedsSetup(status.needsSetup);
    setUser(currentUser);
  }, []);

  useEffect(() => {
    let active = true;
    refreshProfile()
      .catch(() => undefined)
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const nextUser = await loginWithPassword(email, password);
    setUser(nextUser);
    queryClient.clear();
  };

  const register = async (input: { name: string; email: string; phone?: string; password: string }) => {
    const nextUser = await registerOwnerAccount(input);
    setUser(nextUser);
    queryClient.clear();
  };

  const setupAdmin = async (input: { name: string; email: string; phone?: string; password: string }) => {
    const nextUser = await claimInitialAdmin(input);
    setNeedsSetup(false);
    setUser(nextUser);
    queryClient.clear();
  };

  const signOutUser = async () => {
    await logoutSession().catch(() => undefined);
    setUser(null);
    queryClient.clear();
  };

  const isAdmin = user?.role === 'SUPER_ADMIN' && Boolean(user?.isActive);
  const isStaff = (user?.role === 'STAFF' || user?.role === 'SUPER_ADMIN') && Boolean(user?.isActive);
  const isOwner = Boolean(user?.isActive);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: user,
        authReady,
        needsSetup,
        isAdmin,
        isStaff,
        isOwner,
        login,
        register,
        setupAdmin,
        signOutUser,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
