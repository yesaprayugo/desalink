import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { requireSupabase, supabase } from '../lib/supabase';
import type { Profile, UserRole } from '../types/database';
import {
  clearAllAuthSessionData,
  markDemoLoginState,
  syncAuthSessionToCookies,
} from '../utils/authSession';

export interface SignInOptions {
  isDemo?: boolean;
  demoLabel?: string;
}

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signIn: (
    email: string,
    password: string,
    allowedRoles?: UserRole[],
    options?: SignInOptions
  ) => Promise<Profile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return '/super-admin';
    case 'admin_desa':
      return '/admin';
    case 'petugas':
      return '/petugas';
    case 'warga':
    default:
      return '/warga';
  }
}

export function getLoginPathForRole(role?: UserRole | null): string {
  switch (role) {
    case 'super_admin':
      return '/super-admin/login';
    case 'admin_desa':
      return '/admin/login';
    case 'petugas':
      return '/petugas/login';
    case 'warga':
    default:
      return '/login';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const loadSupabaseProfile = useCallback(
    async (userId: string, email?: string): Promise<Profile | null> => {
      if (!supabase) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, village_id, role, full_name, phone, created_at, villages(name)')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) return null;
      const row = data as Record<string, unknown>;
      const vObj = Array.isArray(row.villages)
        ? row.villages[0]
        : (row.villages as { name?: string } | null);

      return {
        id: String(row.id),
        village_id: (row.village_id as string | null) ?? null,
        role: row.role as UserRole,
        full_name: String(row.full_name),
        phone: (row.phone as string | null) ?? null,
        email,
        village_name: vObj?.name,
        created_at: String(row.created_at),
      };
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!supabase) {
      setProfile(null);
      return;
    }
    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) {
      clearAllAuthSessionData();
      setProfile(null);
      return;
    }
    const loaded = await loadSupabaseProfile(userRes.user.id, userRes.user.email || undefined);
    if (loaded) {
      syncAuthSessionToCookies({
        userId: loaded.id,
        role: loaded.role,
        email: loaded.email,
      });
    }
    setProfile(loaded);
  }, [loadSupabaseProfile]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        if (data.session?.user) {
          const loaded = await loadSupabaseProfile(
            data.session.user.id,
            data.session.user.email || undefined
          );
          if (!active) return;
          if (loaded) {
            syncAuthSessionToCookies({
              userId: loaded.id,
              role: loaded.role,
              email: loaded.email,
            });
          }
          setProfile(loaded);
        } else if (active) {
          clearAllAuthSessionData();
          setProfile(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!active) return;
      if (session?.user) {
        const loaded = await loadSupabaseProfile(
          session.user.id,
          session.user.email || undefined
        );
        if (!active) return;
        if (loaded) {
          syncAuthSessionToCookies({
            userId: loaded.id,
            role: loaded.role,
            email: loaded.email,
          });
        }
        setProfile(loaded);
      } else if (active) {
        if (event === 'SIGNED_OUT') {
          clearAllAuthSessionData();
        }
        setProfile(null);
      }
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadSupabaseProfile]);

  const signIn = useCallback(
    async (
      email: string,
      password: string,
      allowedRoles?: UserRole[],
      options?: SignInOptions
    ): Promise<Profile> => {
      const client = requireSupabase();
      const normalizedEmail = email.trim().toLowerCase();

      const { data, error } = await client.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error || !data.user) {
        throw new Error(
          !error || error.code === 'invalid_credentials'
            ? 'Email atau kata sandi salah.'
            : error.message
        );
      }

      const loaded = await loadSupabaseProfile(data.user.id, data.user.email || undefined);
      if (!loaded) {
        await client.auth.signOut();
        clearAllAuthSessionData();
        throw new Error('Profil akun belum terdaftar di tabel profiles DesaLink.');
      }

      if (allowedRoles && !allowedRoles.includes(loaded.role)) {
        await client.auth.signOut();
        clearAllAuthSessionData();
        const roleLabelMap: Record<UserRole, string> = {
          super_admin: 'Super Admin',
          admin_desa: 'Admin Desa',
          petugas: 'Petugas Lapangan',
          warga: 'Warga',
        };
        const targetLoginPath = getLoginPathForRole(loaded.role);
        throw new Error(
          `Akun ini terdaftar sebagai ${roleLabelMap[loaded.role]}. Masuk melalui halaman ${targetLoginPath}.`
        );
      }

      syncAuthSessionToCookies({
        userId: loaded.id,
        role: loaded.role,
        email: loaded.email,
      });

      if (options?.isDemo) {
        markDemoLoginState({
          email: loaded.email || normalizedEmail,
          role: loaded.role,
          label: options.demoLabel || loaded.full_name,
        });
      }

      setProfile(loaded);
      return loaded;
    },
    [loadSupabaseProfile]
  );

  const signOut = useCallback(async () => {
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      clearAllAuthSessionData();
      setProfile(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
