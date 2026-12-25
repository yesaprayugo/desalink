import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, getServerEnv } from './_env.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Endpoint Vercel Serverless: POST /api/reset-password
 * Manajemen reset kata sandi hierarkis dengan isolasi multi-desa ketat:
 * - super_admin -> boleh mereset admin_desa (serta petugas / warga)
 * - admin_desa  -> HANYA boleh mereset warga / petugas di village_id yang sama
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();
  if (env.missingSupabaseVars.length > 0) {
    console.error(
      '[Desalink API] reset-password missing Supabase env vars:',
      env.missingSupabaseVars.join(', ')
    );
    return res.status(500).json({
      error: `Konfigurasi server Supabase belum lengkap (${env.missingSupabaseVars.join(', ')}).`,
    });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
    }

    const token = authHeader.slice(7).trim();
    const supabaseAdmin = createSupabaseAdmin(env);

    // 1. Verifikasi JWT peminta
    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) {
      return res.status(401).json({ error: 'Sesi pengguna tidak valid atau kedaluwarsa.' });
    }

    const requesterId = authData.user.id;
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const targetUserId = typeof body?.targetUserId === 'string' ? body.targetUserId.trim() : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!UUID_REGEX.test(targetUserId)) {
      return res.status(400).json({ error: 'Format targetUserId tidak valid.' });
    }

    // 3. Validasi panjang kata sandi baru (minimal 6 karakter)
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
    }

    // 2. Ambil profil peminta dan profil target dari public.profiles
    const [requesterRes, targetRes] = await Promise.all([
      supabaseAdmin.from('profiles').select('id, role, village_id').eq('id', requesterId).maybeSingle(),
      supabaseAdmin.from('profiles').select('id, role, village_id').eq('id', targetUserId).maybeSingle(),
    ]);

    if (requesterRes.error) {
      console.error('[Desalink API] reset-password requester query error:', requesterRes.error.message);
      return res.status(500).json({ error: 'Gagal memverifikasi profil peminta.' });
    }

    if (targetRes.error) {
      console.error('[Desalink API] reset-password target query error:', targetRes.error.message);
      return res.status(500).json({ error: 'Gagal memverifikasi profil target.' });
    }

    const requester = requesterRes.data;
    const target = targetRes.data;

    if (!requester) {
      return res.status(403).json({ error: 'Profil peminta tidak ditemukan.' });
    }

    if (!target) {
      return res.status(404).json({ error: 'Akun target tidak ditemukan.' });
    }

    // 4. Pemeriksaan hak akses hierarkis & isolasi multi-desa
    let allowed = false;

    if (requester.role === 'super_admin') {
      allowed =
        target.role === 'admin_desa' || target.role === 'petugas' || target.role === 'warga';
    } else if (requester.role === 'admin_desa') {
      const sameVillage =
        Boolean(requester.village_id) &&
        Boolean(target.village_id) &&
        requester.village_id === target.village_id;
      const targetRoleAllowed = target.role === 'warga' || target.role === 'petugas';
      allowed = sameVillage && targetRoleAllowed;
    }

    if (!allowed) {
      return res.status(403).json({
        error: 'Anda tidak memiliki izin untuk mereset kata sandi akun ini.',
      });
    }

    // 5. Reset kata sandi melalui Supabase Auth Admin API
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
      password: newPassword,
    });

    if (updateError) {
      console.error('[Desalink API] reset-password updateUserById error:', updateError.message);
      return res.status(500).json({
        error: updateError.message || 'Gagal memperbarui kata sandi pengguna.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Password berhasil direset',
    });
  } catch (err) {
    console.error('[Desalink API] reset-password error:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat mereset kata sandi.' });
  }
}
