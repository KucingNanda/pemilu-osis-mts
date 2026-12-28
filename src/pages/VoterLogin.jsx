import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Vote, User, School, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export default function VoterLogin() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Pastikan sesi pemilih sebelumnya dibersihkan saat kembali ke halaman login
    sessionStorage.removeItem('osisVoter');

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase
      .from('osis_settings')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data, error: err }) => {
        if (err) {
          setError('Gagal memuat pengaturan pemilu. Pastikan script supabase_setup.sql sudah dijalankan.');
        } else if (data) {
          setSettings(data);
          if (data.daftar_kelas?.length > 0) {
            setKelas(data.daftar_kelas[0]);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!nama.trim() || !kelas) {
      setError('Nama lengkap dan kelas wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc('check_osis_voter', {
        p_nama: nama.trim(),
        p_kelas: kelas,
      });

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      if (!data?.ok) {
        setError(data?.error || 'Tidak dapat melanjutkan ke bilik suara.');
        return;
      }

      sessionStorage.setItem(
        'osisVoter',
        JSON.stringify({ nama: nama.trim(), kelas, mode: data.mode })
      );
      navigate('/vote');
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan koneksi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-2xl border border-amber-200 p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-amber-600 font-bold">
            <AlertCircle className="w-5 h-5" />
            <span>Konfigurasi Supabase Belum Diisi</span>
          </div>
          <p className="text-sm text-slate-600">
            Isi <code className="bg-slate-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code> dan{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code> di file{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> lalu jalankan ulang dev server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-madrasah-900 via-madrasah-800 to-emerald-700 flex flex-col items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-madrasah-800 px-6 py-8 text-center text-white">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-madrasah-500/30 border border-emerald-400/40 flex items-center justify-center">
            <Vote className="w-8 h-8 text-emerald-200" />
          </div>
          <p className="text-xs uppercase tracking-widest text-emerald-200 font-semibold">
            {settings?.nama_sekolah || 'Madrasah Tsanawiyah'}
          </p>
          <h1 className="text-xl font-bold mt-1">
            {settings?.judul_pemilu || 'Pemilihan Ketua OSIS'}
          </h1>
          {settings && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25">
                Mode: {settings.mode === 'pasangan' ? 'Pasangan (Ketua & Wakil)' : 'Calon Tunggal (Sendiri)'}
              </span>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                  settings.is_open ? 'bg-emerald-400/25 text-emerald-100' : 'bg-red-500/40 text-red-100'
                }`}
              >
                {settings.is_open ? 'Dibuka' : 'Ditutup'}
              </span>
            </div>
          )}
        </div>

        {/* Form Login Pemilih */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {loading ? (
            <p className="text-center text-sm text-slate-500 py-6">Memuat data pemilihan...</p>
          ) : (
            <>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Lengkap Siswa
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    disabled={!settings?.is_open}
                    placeholder="Ketik nama lengkap Anda"
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-madrasah-500 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Pilih Kelas
                </label>
                <div className="relative">
                  <School className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    required
                    disabled={!settings?.is_open}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-madrasah-500 disabled:bg-slate-100"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {(settings?.daftar_kelas || []).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !settings?.is_open}
                className="w-full bg-madrasah-600 hover:bg-madrasah-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
              >
                <span>{submitting ? 'Memeriksa...' : 'Masuk Bilik Suara'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
        </form>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span>1 Siswa = 1 Hak Suara</span>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-slate-500 hover:text-madrasah-700 font-medium"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Panitia
          </Link>
        </div>
      </div>
    </div>
  );
}
