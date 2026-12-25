import type { VercelRequest, VercelResponse } from './_types.js';
import { createSupabaseAdmin, getServerEnv } from './_env.js';

type AllowedCreateRole = 'admin_desa' | 'petugas' | 'warga';

/**
 * Endpoint Vercel Serverless: POST /api/manage-user
 * Khusus Super Admin (membuat akun admin_desa) dan Admin Desa (membuat akun petugas atau warga)
 * menggunakan supabaseAdmin.auth.admin.createUser() tanpa memutus sesi pengelola.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  const env = getServerEnv();

  if (env.missingSupabaseVars.length > 0) {
    console.error(
      '[Desalink API] manage-user missing Supabase env vars:',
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

    const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !authData.user) {
      return res.status(401).json({ error: 'Token sesi tidak valid.' });
    }

    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, village_id')
      .eq('id', authData.user.id)
      .single();

    if (profileError || !callerProfile) {
      return res.status(403).json({ error: 'Profil pemanggil tidak ditemukan.' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const fullName = typeof body?.full_name === 'string' ? body.full_name.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : null;
    const targetRole = body?.role as AllowedCreateRole;

    if (!email || !email.includes('@') || password.length < 8 || !fullName) {
      return res.status(400).json({
        error: 'Email valid, nama lengkap, dan kata sandi minimal 8 karakter wajib diisi.',
      });
    }

    // Validasi ketat hak akses peran & isolasi village_id
    let targetVillageId: string | null = null;

    if (callerProfile.role === 'super_admin') {
      if (targetRole !== 'admin_desa') {
        return res.status(403).json({
          error: 'Super Admin hanya membuat akun admin_desa melalui endpoint ini.',
        });
      }
      targetVillageId = typeof body?.village_id === 'string' ? body.village_id.trim() : null;
      if (!targetVillageId) {
        return res.status(400).json({ error: 'Desa tujuan (village_id) wajib dipilih.' });
      }
    } else if (callerProfile.role === 'admin_desa') {
      if (targetRole !== 'petugas' && targetRole !== 'warga') {
        return res.status(403).json({
          error: 'Admin Desa hanya dapat membuat akun petugas atau warga di desanya.',
        });
      }
      if (!callerProfile.village_id) {
        return res.status(403).json({ error: 'Akun Admin Desa belum terhubung ke desa.' });
      }
      // Paksa isolasi ke desa milik Admin Desa sendiri
      targetVillageId = callerProfile.village_id;
    } else {
      return res.status(403).json({ error: 'Peran Anda tidak memiliki izin membuat akun.' });
    }

    const { data: createdAuth, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: targetRole,
        village_id: targetVillageId,
      },
    });

    if (createError || !createdAuth.user) {
      return res.status(400).json({
        error: createError?.message || 'Gagal membuat akun pengguna baru.',
      });
    }

    const newUserId = createdAuth.user.id;

    const { error: insertProfileErr } = await supabaseAdmin.from('profiles').insert({
      id: newUserId,
      village_id: targetVillageId,
      role: targetRole,
      full_name: fullName,
      phone,
    });

    if (insertProfileErr) {
      await supabaseAdmin.auth.admin.deleteUser(newUserId);
      return res.status(500).json({ error: 'Gagal menyimpan profil pengguna.' });
    }

    // Jika Admin Desa menambahkan warga secara manual, langsung buat record customers aktif
    if (targetRole === 'warga') {
      const address = typeof body?.address === 'string' ? body.address.trim() : '-';
      const rtRw = typeof body?.rt_rw === 'string' ? body.rt_rw.trim() : null;
      const tariffId = typeof body?.tariff_id === 'string' && body.tariff_id ? body.tariff_id : null;
      const latitude = typeof body?.latitude === 'number' ? body.latitude : null;
      const longitude = typeof body?.longitude === 'number' ? body.longitude : null;

      const { error: customerErr } = await supabaseAdmin.from('customers').insert({
        user_id: newUserId,
        village_id: targetVillageId,
        tariff_id: tariffId,
        address,
        rt_rw: rtRw,
        latitude,
        longitude,
        status: 'active',
      });

      if (customerErr) {
        await supabaseAdmin.auth.admin.deleteUser(newUserId);
        return res.status(500).json({ error: 'Gagal menyimpan data pelanggan warga.' });
      }
    }

    return res.status(201).json({
      id: newUserId,
      email,
      full_name: fullName,
      role: targetRole,
      village_id: targetVillageId,
    });
  } catch (err) {
    console.error('[Desalink API] manage-user error:', err instanceof Error ? err.message : err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat membuat akun pengguna.' });
  }
}
