import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let envBootstrapped = false;

const PLACEHOLDER_PATTERNS = [
  'YOUR_SUPABASE_SECRET_KEY',
  'isi_service_role_key',
  'PROJECT_ID',
];

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isPlaceholder(val: string): boolean {
  if (!val) return true;
  return PLACEHOLDER_PATTERNS.some((p) => val.includes(p));
}

/**
 * Memuat .env.local / .env pada lingkungan pengembangan lokal (mis. `npx vercel dev`),
 * tanpa pernah menimpa environment variables yang sudah disetel di Vercel Production.
 */
export function ensureServerEnvLoaded(): void {
  if (envBootstrapped) return;
  envBootstrapped = true;

  const hasCoreVars =
    Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) &&
    Boolean(process.env.MIDTRANS_SERVER_KEY);

  if (hasCoreVars) return;

  const candidateDirs = new Set<string>([process.cwd()]);

  // Walk up up to 3 levels in case Vercel dev invokes the function from a nested cache dir
  let dir = process.cwd();
  for (let i = 0; i < 3; i += 1) {
    const parent = path.dirname(dir);
    if (parent === dir) break;
    candidateDirs.add(parent);
    dir = parent;
  }

  for (const baseDir of candidateDirs) {
    for (const filename of ['.env.local', '.env']) {
      const envPath = path.join(baseDir, filename);
      if (fs.existsSync(envPath)) {
        dotenv.config({ path: envPath, override: false, quiet: true });
      }
    }
  }
}

export interface ServerEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceKey: string;
  midtransServerKey: string;
  midtransIsProduction: boolean;
  missingSupabaseVars: string[];
}

export function getServerEnv(): ServerEnvConfig {
  ensureServerEnvLoaded();

  const supabaseUrl = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  const supabaseAnonKey = cleanEnvValue(
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  );
  const supabaseServiceKey = cleanEnvValue(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  );
  const midtransServerKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
  const midtransIsProduction = cleanEnvValue(process.env.MIDTRANS_IS_PRODUCTION) === 'true';

  const missingSupabaseVars: string[] = [];
  if (isPlaceholder(supabaseUrl) || !supabaseUrl.startsWith('https://')) {
    missingSupabaseVars.push('SUPABASE_URL');
  }
  // Mendukung format baru Supabase (`sb_secret_...`) maupun format legacy JWT (`eyJ...`)
  if (isPlaceholder(supabaseServiceKey)) {
    missingSupabaseVars.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceKey,
    midtransServerKey,
    midtransIsProduction,
    missingSupabaseVars,
  };
}

export function createSupabaseAdmin(env?: ServerEnvConfig): SupabaseClient {
  const cfg = env || getServerEnv();
  return createClient(cfg.supabaseUrl, cfg.supabaseServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Klien Supabase berbasis JWT pengguna (terikat RLS) sebagai fallback baca
 * apabila role `service_role` belum diberi GRANT SELECT di PostgreSQL.
 */
export function createSupabaseUserClient(
  accessToken: string,
  env?: ServerEnvConfig
): SupabaseClient | null {
  const cfg = env || getServerEnv();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
  return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}
