import type { UserRole } from '../types/database';
import { deleteCookie, getCookie, listCookieNames, setCookie } from './cookie';

export const AUTH_COOKIE_KEYS = {
  AUTH_TOKEN: 'desalink_auth_token',
  SESSION_ACTIVE: 'desalink_session_active',
  USER_ROLE: 'desalink_user_role',
  USER_ID: 'desalink_user_id',
  USER_EMAIL: 'desalink_user_email',
  DEMO_LOGIN: 'desalink_demo_login',
} as const;

const STORAGE_KEYS = {
  DEMO_LOGIN: 'desalink_demo_login',
  SESSION_META: 'desalink_session_meta',
} as const;

export interface DemoSessionMeta {
  isDemo: boolean;
  email: string;
  role: UserRole;
  label: string;
  loggedInAt: string;
}

export interface SyncSessionInput {
  userId: string;
  role: UserRole;
  email?: string;
}

function safeSetStorage(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Abaikan jika browser memblokir storage (mis. private mode ketat)
  }
}

function safeGetStorage(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function clearStorageByPrefixes(storage: Storage | undefined, prefixes: string[]): void {
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && prefixes.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      storage.removeItem(k);
    }
  } catch {
    // Abaikan error akses storage
  }
}

/**
 * Menyinkronkan status sesi autentikasi aktif ke cookie dan storage browser
 * agar tetap konsisten saat halaman di-refresh sebelum logout.
 */
export function syncAuthSessionToCookies(input: SyncSessionInput): void {
  const cookieOpts = { days: 7, path: '/', sameSite: 'Lax' as const };

  setCookie(AUTH_COOKIE_KEYS.SESSION_ACTIVE, '1', cookieOpts);
  setCookie(AUTH_COOKIE_KEYS.USER_ROLE, input.role, cookieOpts);
  setCookie(AUTH_COOKIE_KEYS.USER_ID, input.userId, cookieOpts);

  if (input.email) {
    setCookie(AUTH_COOKIE_KEYS.USER_EMAIL, input.email, cookieOpts);
  }

  // Jangan pernah menyimpan access token di cookie yang dapat dibaca
  // JavaScript. Sesi autentikasi dikelola Supabase Auth; cookie di sini
  // hanya penanda non-sensitif. Hapus cookie token lama dari versi
  // sebelumnya bila masih ada di browser pengguna.
  deleteCookie(AUTH_COOKIE_KEYS.AUTH_TOKEN, '/');

  if (typeof window !== 'undefined') {
    const metaPayload = JSON.stringify({
      userId: input.userId,
      role: input.role,
      email: input.email || '',
      updatedAt: new Date().toISOString(),
    });
    safeSetStorage(window.localStorage, STORAGE_KEYS.SESSION_META, metaPayload);
    safeSetStorage(window.sessionStorage, STORAGE_KEYS.SESSION_META, metaPayload);
  }
}

/**
 * Menyimpan penanda bahwa sesi saat ini berasal dari fitur 1-Klik Akun Demo.
 */
export function markDemoLoginState(meta: Omit<DemoSessionMeta, 'isDemo' | 'loggedInAt'>): void {
  const payload: DemoSessionMeta = {
    isDemo: true,
    email: meta.email,
    role: meta.role,
    label: meta.label,
    loggedInAt: new Date().toISOString(),
  };

  setCookie(AUTH_COOKIE_KEYS.DEMO_LOGIN, meta.email, {
    days: 7,
    path: '/',
    sameSite: 'Lax',
  });

  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(payload);
    safeSetStorage(window.localStorage, STORAGE_KEYS.DEMO_LOGIN, serialized);
    safeSetStorage(window.sessionStorage, STORAGE_KEYS.DEMO_LOGIN, serialized);
  }
}

/**
 * Mengambil informasi akun demo yang sedang aktif (jika login lewat Akun Demo).
 */
export function getActiveDemoLoginState(): DemoSessionMeta | null {
  const cookieVal = getCookie(AUTH_COOKIE_KEYS.DEMO_LOGIN);
  if (typeof window === 'undefined') return null;

  const raw =
    safeGetStorage(window.sessionStorage, STORAGE_KEYS.DEMO_LOGIN) ||
    safeGetStorage(window.localStorage, STORAGE_KEYS.DEMO_LOGIN);

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DemoSessionMeta;
      if (parsed?.isDemo && parsed.email) return parsed;
    } catch {
      // Lanjut fallback cookie
    }
  }

  if (cookieVal) {
    return {
      isDemo: true,
      email: cookieVal,
      role: (getCookie(AUTH_COOKIE_KEYS.USER_ROLE) as UserRole) || 'warga',
      label: cookieVal,
      loggedInAt: '',
    };
  }

  return null;
}

/**
 * Menghapus seluruh cookie autentikasi serta membersihkan localStorage & sessionStorage
 * yang menyimpan sesi user (termasuk status demo login dan token Supabase).
 */
export function clearAllAuthSessionData(): void {
  Object.values(AUTH_COOKIE_KEYS).forEach((cookieKey) => {
    deleteCookie(cookieKey, '/');
  });

  // Bersihkan sisa cookie lain berawalan desalink_ atau sb-
  for (const name of listCookieNames()) {
    if (name.startsWith('desalink_') || name.startsWith('sb-')) {
      deleteCookie(name, '/');
    }
  }

  if (typeof window !== 'undefined') {
    const prefixes = ['desalink_', 'sb-'];
    clearStorageByPrefixes(window.localStorage, prefixes);
    clearStorageByPrefixes(window.sessionStorage, prefixes);
  }
}
