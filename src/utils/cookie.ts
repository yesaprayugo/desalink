export interface CookieOptions {
  /** Masa berlaku cookie dalam hari (default: 7 hari saat tidak memakai session cookie) */
  days?: number;
  /** Masa berlaku cookie dalam detik (prioritas lebih tinggi daripada `days`) */
  maxAgeSeconds?: number;
  /** Path cookie (default: '/') */
  path?: string;
  /** Kebijakan SameSite (default: 'Lax') */
  sameSite?: 'Lax' | 'Strict' | 'None';
  /** Tandai cookie hanya dikirim lewat HTTPS (otomatis true jika protokol halaman https:) */
  secure?: boolean;
}

/**
 * Menyimpan cookie dengan encoding aman dan atribut standar.
 */
export function setCookie(name: string, value: string, options: CookieOptions = {}): void {
  if (typeof document === 'undefined') return;

  const {
    days = 7,
    maxAgeSeconds,
    path = '/',
    sameSite = 'Lax',
    secure = typeof window !== 'undefined' && window.location.protocol === 'https:',
  } = options;

  const parts: string[] = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    `SameSite=${sameSite}`,
  ];

  if (typeof maxAgeSeconds === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  } else if (typeof days === 'number') {
    const expires = new Date(Date.now() + days * 86400 * 1000);
    parts.push(`Expires=${expires.toUTCString()}`);
    parts.push(`Max-Age=${Math.max(0, Math.floor(days * 86400))}`);
  }

  if (secure || sameSite === 'None') {
    parts.push('Secure');
  }

  document.cookie = parts.join('; ');
}

/**
 * Membaca nilai cookie berdasarkan nama, atau mengembalikan null jika tidak ditemukan.
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;

  const encodedTarget = `${encodeURIComponent(name)}=`;
  const cookies = document.cookie.split(';');

  for (const rawItem of cookies) {
    const item = rawItem.trim();
    if (item.startsWith(encodedTarget)) {
      const rawValue = item.slice(encodedTarget.length);
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return null;
}

/**
 * Menghapus cookie secara eksplisit pada path yang ditentukan.
 */
export function deleteCookie(name: string, path = '/'): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=; Path=${path}; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; SameSite=Lax${secureFlag}`;
}

/**
 * Mengembalikan seluruh nama cookie yang aktif pada dokumen saat ini.
 */
export function listCookieNames(): string[] {
  if (typeof document === 'undefined' || !document.cookie) return [];
  return document.cookie
    .split(';')
    .map((entry) => entry.trim().split('=')[0])
    .filter(Boolean)
    .map((rawName) => {
      try {
        return decodeURIComponent(rawName);
      } catch {
        return rawName;
      }
    });
}
