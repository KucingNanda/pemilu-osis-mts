-- =====================================================================
-- SETUP DATABASE PEMILIHAN OSIS MTs (SUPABASE)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor
-- =====================================================================

-- 1. Tabel Pengaturan Pemilu (hanya 1 baris: id = 1)
CREATE TABLE IF NOT EXISTS public.osis_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nama_sekolah TEXT NOT NULL DEFAULT 'MTs Al-Hikmah',
  judul_pemilu TEXT NOT NULL DEFAULT 'Pemilihan Ketua OSIS Masa Bakti 2026/2027',
  mode TEXT NOT NULL DEFAULT 'pasangan' CHECK (mode IN ('pasangan', 'sendiri')),
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  daftar_kelas TEXT[] NOT NULL DEFAULT ARRAY['7A','7B','7C','8A','8B','8C','9A','9B','9C'],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Kandidat (mendukung mode 'pasangan' & 'sendiri')
CREATE TABLE IF NOT EXISTS public.osis_kandidat (
  id BIGSERIAL PRIMARY KEY,
  nomor_urut INT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'pasangan' CHECK (mode IN ('pasangan', 'sendiri')),
  nama_ketua TEXT NOT NULL,
  kelas_ketua TEXT DEFAULT '',
  nama_wakil TEXT DEFAULT '',
  kelas_wakil TEXT DEFAULT '',
  foto_url TEXT DEFAULT '',
  visi TEXT DEFAULT '',
  misi TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Suara Masuk
CREATE TABLE IF NOT EXISTS public.osis_suara (
  id BIGSERIAL PRIMARY KEY,
  nama_pemilih TEXT NOT NULL,
  nama_normalized TEXT GENERATED ALWAYS AS (LOWER(TRIM(nama_pemilih))) STORED,
  kelas TEXT NOT NULL,
  kandidat_id BIGINT NOT NULL REFERENCES public.osis_kandidat(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('pasangan', 'sendiri')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (nama_normalized, kelas, mode)
);

-- 4. Aktifkan Row Level Security (RLS) agar aman & tidak berlabel Unrestricted
ALTER TABLE public.osis_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osis_kandidat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.osis_suara ENABLE ROW LEVEL SECURITY;

-- Policy osis_settings: publik boleh baca, hanya admin (authenticated) boleh ubah
DROP POLICY IF EXISTS "Public can read osis_settings" ON public.osis_settings;
CREATE POLICY "Public can read osis_settings" ON public.osis_settings
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "Admin can manage osis_settings" ON public.osis_settings;
CREATE POLICY "Admin can manage osis_settings" ON public.osis_settings
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

-- Policy osis_kandidat: publik boleh baca, hanya admin (authenticated) boleh kelola
DROP POLICY IF EXISTS "Public can read osis_kandidat" ON public.osis_kandidat;
CREATE POLICY "Public can read osis_kandidat" ON public.osis_kandidat
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "Admin can manage osis_kandidat" ON public.osis_kandidat;
CREATE POLICY "Admin can manage osis_kandidat" ON public.osis_kandidat
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

-- Policy osis_suara: hanya admin (authenticated) yang boleh melihat/hapus suara
-- Pemilih (anon) mengirim suara lewat fungsi RPC submit_osis_vote di bawah agar privasi terjaga
DROP POLICY IF EXISTS "Admin can manage osis_suara" ON public.osis_suara;
CREATE POLICY "Admin can manage osis_suara" ON public.osis_suara
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

-- 5. Fungsi RPC untuk Cek Pemilih (saat login pemilih)
CREATE OR REPLACE FUNCTION public.check_osis_voter(p_nama TEXT, p_kelas TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings RECORD;
  v_exists BOOLEAN;
BEGIN
  SELECT * INTO v_settings FROM public.osis_settings WHERE id = 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pengaturan pemilu belum siap.');
  END IF;

  IF NOT v_settings.is_open THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Sesi pemilihan saat ini sedang ditutup oleh panitia.');
  END IF;

  IF LENGTH(TRIM(COALESCE(p_nama, ''))) < 2 OR LENGTH(TRIM(COALESCE(p_nama, ''))) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Nama lengkap harus antara 2 sampai 100 karakter.');
  END IF;

  IF NOT (p_kelas = ANY(v_settings.daftar_kelas)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pilihan kelas tidak valid.');
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.osis_suara
    WHERE nama_normalized = LOWER(TRIM(p_nama))
      AND kelas = p_kelas
      AND mode = v_settings.mode
  ) INTO v_exists;

  IF v_exists THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Nama dan kelas ini sudah menggunakan hak suara.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'mode', v_settings.mode);
END;
$$;

-- 6. Fungsi RPC untuk Menyimpan Suara
CREATE OR REPLACE FUNCTION public.submit_osis_vote(p_nama TEXT, p_kelas TEXT, p_kandidat_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings RECORD;
  v_kandidat RECORD;
BEGIN
  IF LENGTH(TRIM(COALESCE(p_nama, ''))) < 2 OR LENGTH(TRIM(COALESCE(p_nama, ''))) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Nama lengkap harus antara 2 sampai 100 karakter.');
  END IF;

  SELECT * INTO v_settings FROM public.osis_settings WHERE id = 1;
  IF NOT FOUND OR NOT v_settings.is_open THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Sesi pemilihan sedang ditutup.');
  END IF;

  IF NOT (p_kelas = ANY(v_settings.daftar_kelas)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Pilihan kelas tidak valid.');
  END IF;

  SELECT * INTO v_kandidat FROM public.osis_kandidat WHERE id = p_kandidat_id AND mode = v_settings.mode;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Kandidat tidak valid untuk mode pemilihan saat ini.');
  END IF;

  INSERT INTO public.osis_suara (nama_pemilih, kelas, kandidat_id, mode)
  VALUES (TRIM(p_nama), p_kelas, p_kandidat_id, v_settings.mode);

  RETURN jsonb_build_object('ok', true, 'message', 'Terima kasih! Suara Anda berhasil dicatat.');
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Anda sudah menggunakan hak suara sebelumnya.');
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_osis_voter(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_osis_vote(TEXT, TEXT, BIGINT) TO anon, authenticated;

-- 7. Seeder Awal (Pengaturan + Contoh Kandidat Mode Pasangan & Mode Sendiri)
INSERT INTO public.osis_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.osis_kandidat (nomor_urut, mode, nama_ketua, kelas_ketua, nama_wakil, kelas_wakil, visi, misi)
SELECT * FROM (VALUES
  (1, 'pasangan', 'Ahmad Zaki', '8A', 'Siti Rahmawati', '8B',
   'Mewujudkan OSIS MTs yang aktif, religius, dan kreatif.',
   '1. Mengadakan kajian rutin dan lomba islami.\n2. Meningkatkan kegiatan ekstrakurikuler siswa.'),
  (2, 'pasangan', 'Muhammad Rizky', '8C', 'Nadia Putri', '8A',
   'Membangun madrasah berprestasi, disiplin, dan berakhlak mulia.',
   '1. Membentuk program literasi dan kebersihan kelas.\n2. Menjadi jembatan aspirasi siswa dan guru.'),
  (1, 'sendiri', 'Ahmad Zaki', '8A', '', '',
   'Mewujudkan OSIS MTs yang aktif, religius, dan kreatif.',
   '1. Mengadakan kajian rutin dan lomba islami.\n2. Meningkatkan kegiatan ekstrakurikuler siswa.'),
  (2, 'sendiri', 'Nadia Putri', '8B', '', '',
   'Menjadikan OSIS wadah kreativitas, prestasi, dan akhlak mulia.',
   '1. Mengoptimalkan kegiatan ekstrakurikuler.\n2. Membangun budaya disiplin dan peduli lingkungan.')
) AS v(nomor_urut, mode, nama_ketua, kelas_ketua, nama_wakil, kelas_wakil, visi, misi)
WHERE NOT EXISTS (SELECT 1 FROM public.osis_kandidat);
