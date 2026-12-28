import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
  ShieldCheck,
  LogOut,
  Users,
  User,
  BarChart3,
  Plus,
  Pencil,
  Save,
  X,
  Trash2,
  RefreshCw,
  Settings,
  ArrowLeft,
  RotateCcw,
  Upload,
  FileDown,
  FileSpreadsheet,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import PhotoUploadModal from '../components/PhotoUploadModal';
import { exportBeritaAcaraPDF, exportDaftarPemilihCSV } from '../utils/exportReport';

const ADMIN_EMAIL_DOMAIN = 'mts.sch.id';

export default function AdminPanel() {
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [settings, setSettings] = useState(null);
  const [kelasText, setKelasText] = useState('');
  const [kandidat, setKandidat] = useState([]);
  const [suara, setSuara] = useState([]);
  const [tab, setTab] = useState('hasil'); // hasil | kandidat | pemilih | pengaturan

  const [editingId, setEditingId] = useState(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoFileName, setPhotoFileName] = useState('');
  const [kandForm, setKandForm] = useState({
    nomor_urut: 1,
    nama_ketua: '',
    kelas_ketua: '',
    nama_wakil: '',
    kelas_wakil: '',
    foto_url: '',
    visi: '',
    misi: '',
  });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const getNextNomorUrut = useCallback((kandList, mode) => {
    const nums = (kandList || [])
      .filter((k) => k.mode === mode)
      .map((k) => Number(k.nomor_urut) || 0);
    return nums.length > 0 ? Math.max(...nums) + 1 : 1;
  }, []);

  const loadAllData = useCallback(async () => {
    if (!session) return;
    const [{ data: setData }, { data: kandData }, { data: suaraData }] = await Promise.all([
      supabase.from('osis_settings').select('*').eq('id', 1).single(),
      supabase.from('osis_kandidat').select('*').order('nomor_urut', { ascending: true }),
      supabase.from('osis_suara').select('*').order('created_at', { ascending: false }),
    ]);
    if (setData) {
      setSettings(setData);
      setKelasText((setData.daftar_kelas || []).join(', '));
    }
    const list = kandData || [];
    setKandidat(list);
    setSuara(suaraData || []);
    if (setData) {
      setKandForm((prev) =>
        prev.nama_ketua === '' && prev.visi === ''
          ? { ...prev, nomor_urut: getNextNomorUrut(list, setData.mode) }
          : prev
      );
    }
  }, [session, getNextNomorUrut]);

  useEffect(() => {
    if (session) loadAllData();
  }, [session, loadAllData]);

  // Peringatan bawaan browser jika tidak sengaja refresh / tutup tab saat sedang edit
  useEffect(() => {
    if (!editingId) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [editingId]);

  const confirmLeaveEditing = async (actionLabel = 'pindah') => {
    if (!editingId) return true;
    const res = await Swal.fire({
      title: 'Sedang Mengedit Kandidat',
      text: `Perubahan yang belum disimpan akan hilang jika Anda ${actionLabel}. Yakin ingin melanjutkan?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d97706',
      confirmButtonText: 'Ya, Tinggalkan Edit',
      cancelButtonText: 'Tetap Mengedit',
    });
    if (res.isConfirmed) {
      resetKandForm(getNextNomorUrut(kandidat, settings?.mode || 'pasangan'));
      return true;
    }
    return false;
  };

  const handleChangeTab = async (targetTab) => {
    if (tab === targetTab) return;
    const ok = await confirmLeaveEditing('pindah ke tab lain');
    if (!ok) return;
    setTab(targetTab);
  };

  const handleGoToVoterPage = async () => {
    const ok = await confirmLeaveEditing('kembali ke halaman pemilih');
    if (!ok) return;
    navigate('/');
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    const raw = username.trim().toLowerCase();
    const resolvedEmail = raw.includes('@') ? raw : `${raw}@${ADMIN_EMAIL_DOMAIN}`;
    const { error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });
    if (error) {
      setLoginError('Username atau password salah.');
    }
  };

  const handleLogout = async () => {
    const ok = await confirmLeaveEditing('keluar dari panel admin');
    if (!ok) return;
    await supabase.auth.signOut();
  };

  const handleUpdateSettings = async (patch) => {
    const updated = { ...settings, ...patch, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('osis_settings').update(updated).eq('id', 1);
    if (error) {
      Swal.fire('Gagal', error.message, 'error');
      return;
    }
    setSettings(updated);
    Swal.fire({ title: 'Pengaturan Disimpan', icon: 'success', timer: 1200, showConfirmButton: false });
  };

  const handleSwitchMode = async (targetMode) => {
    if (settings?.mode === targetMode) return;
    const label =
      targetMode === 'pasangan'
        ? 'Mode Pasangan (Ketua & Wakil)'
        : 'Mode Sendiri (Calon Tunggal)';
    const confirm = await Swal.fire({
      title: 'Ganti Mode Pemilihan?',
      html: `<p class="text-sm text-slate-600">Anda akan mengubah mode pemilihan aktif menjadi:</p><p class="font-bold text-emerald-700 mt-2">${label}</p>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      confirmButtonText: 'Ya, Ganti Mode',
      cancelButtonText: 'Batal',
    });
    if (!confirm.isConfirmed) return;
    resetKandForm(getNextNomorUrut(kandidat, targetMode));
    await handleUpdateSettings({ mode: targetMode });
  };

  const handleSaveSettingsForm = async (e) => {
    e.preventDefault();
    const daftar_kelas = kelasText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await handleUpdateSettings({
      nama_sekolah: settings.nama_sekolah,
      judul_pemilu: settings.judul_pemilu,
      mode: settings.mode,
      is_open: settings.is_open,
      daftar_kelas,
    });
  };

  const resetKandForm = (nextNomor = 1) => {
    setEditingId(null);
    setPhotoFileName('');
    setKandForm({
      nomor_urut: nextNomor,
      nama_ketua: '',
      kelas_ketua: '',
      nama_wakil: '',
      kelas_wakil: '',
      foto_url: '',
      visi: '',
      misi: '',
    });
  };

  const handleStartEdit = async (k) => {
    if (editingId && editingId !== k.id) {
      const ok = await confirmLeaveEditing('mengedit kandidat lain');
      if (!ok) return;
    }
    setEditingId(k.id);
    const extractedName = k.foto_url ? k.foto_url.split('/').pop().split('?')[0] : '';
    setPhotoFileName(extractedName);
    setKandForm({
      nomor_urut: k.nomor_urut,
      nama_ketua: k.nama_ketua || '',
      kelas_ketua: k.kelas_ketua || '',
      nama_wakil: k.nama_wakil || '',
      kelas_wakil: k.kelas_wakil || '',
      foto_url: k.foto_url || '',
      visi: k.visi || '',
      misi: k.misi || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveKandidat = async (e) => {
    e.preventDefault();
    const nomorUrut = Number(kandForm.nomor_urut);

    // Validasi agar tidak ada nomor urut ganda dalam mode yang sama
    const duplicate = activeKandidat.find(
      (k) => Number(k.nomor_urut) === nomorUrut && k.id !== editingId
    );
    if (duplicate) {
      Swal.fire(
        'Nomor Urut Sudah Dipakai',
        `Nomor urut ${nomorUrut} sudah digunakan oleh kandidat "${duplicate.nama_ketua}" di mode ini. Silakan pilih nomor urut lain.`,
        'warning'
      );
      return;
    }

    const payload = {
      nomor_urut: nomorUrut,
      nama_ketua: kandForm.nama_ketua.trim(),
      kelas_ketua: kandForm.kelas_ketua.trim(),
      nama_wakil: activeMode === 'pasangan' ? kandForm.nama_wakil.trim() : '',
      kelas_wakil: activeMode === 'pasangan' ? kandForm.kelas_wakil.trim() : '',
      foto_url: kandForm.foto_url.trim(),
      visi: kandForm.visi.trim(),
      misi: kandForm.misi.trim(),
      mode: activeMode,
    };

    if (editingId) {
      const { error } = await supabase
        .from('osis_kandidat')
        .update(payload)
        .eq('id', editingId);
      if (error) {
        Swal.fire('Gagal', error.message, 'error');
        return;
      }
      resetKandForm(getNextNomorUrut(kandidat, activeMode));
      loadAllData();
      Swal.fire('Berhasil', 'Data kandidat berhasil diperbarui', 'success');
      return;
    }

    const { error } = await supabase.from('osis_kandidat').insert(payload);
    if (error) {
      Swal.fire('Gagal', error.message, 'error');
      return;
    }
    resetKandForm(nomorUrut + 1);
    loadAllData();
    Swal.fire('Berhasil', 'Kandidat berhasil ditambahkan', 'success');
  };

  const handleDeleteSuara = async (s) => {
    const res = await Swal.fire({
      title: `Hapus suara dari ${s.nama_pemilih} (${s.kelas})?`,
      text: 'Siswa tersebut akan bisa memilih ulang setelah data ini dihapus.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Hapus',
      cancelButtonText: 'Batal',
    });
    if (!res.isConfirmed) return;
    await supabase.from('osis_suara').delete().eq('id', s.id);
    loadAllData();
  };

  const handleDeleteKandidat = async (k) => {
    const res = await Swal.fire({
      title: `Hapus kandidat No. ${k.nomor_urut}?`,
      text: 'Semua suara untuk kandidat ini juga akan terhapus.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Hapus',
    });
    if (!res.isConfirmed) return;
    await supabase.from('osis_kandidat').delete().eq('id', k.id);
    loadAllData();
  };

  const handleResetSuara = async () => {
    const res = await Swal.fire({
      title: `Reset semua suara mode "${settings?.mode}"?`,
      text: 'Gunakan fitur ini hanya untuk membersihkan data simulasi sebelum hari-H.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Ya, Reset Suara',
    });
    if (!res.isConfirmed) return;
    await supabase.from('osis_suara').delete().eq('mode', settings.mode);
    loadAllData();
    Swal.fire('Direset', 'Semua suara untuk mode aktif telah dibersihkan.', 'success');
  };

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Memuat...</div>;
  }

  // Halaman Login Admin Panitia
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-madrasah-900 p-6 text-white text-center">
            <ShieldCheck className="w-10 h-10 mx-auto mb-2 text-emerald-300" />
            <h1 className="text-lg font-bold">Panel Admin Panitia OSIS</h1>
            <p className="text-xs text-emerald-200 mt-0.5">Masuk menggunakan username &amp; password panitia</p>
          </div>
          <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
            {loginError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2.5 rounded-lg">
                {loginError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Username Admin</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="Contoh: admin atau panitia"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-madrasah-600 hover:bg-madrasah-700 text-white font-semibold py-2.5 rounded-lg text-sm"
            >
              Masuk Panel Admin
            </button>
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-xs text-slate-500 hover:text-madrasah-700 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Halaman Pemilih
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const activeMode = settings?.mode || 'pasangan';
  const activeKandidat = kandidat.filter((k) => k.mode === activeMode);
  const activeSuara = suara.filter((s) => s.mode === activeMode);
  const totalSuara = activeSuara.length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-madrasah-900 text-white sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-300" />
            <div>
              <p className="font-bold text-sm leading-tight">Admin Panel — Pemilihan OSIS</p>
              <p className="text-[11px] text-emerald-200">
                Login sebagai: <strong>{session.user.email?.split('@')[0]}</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGoToVoterPage}
              className="text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Halaman Pemilih
            </button>
            <button
              onClick={handleLogout}
              className="text-xs bg-red-600/80 hover:bg-red-600 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Quick Control Bar: Mode Pasangan vs Sendiri & Buka/Tutup */}
        {settings && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shadow-sm">
            <div className="space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              <span className="block sm:inline text-xs font-semibold text-slate-500 sm:mr-1">
                Mode Pemilu Aktif:
              </span>
              <div className="grid grid-cols-2 sm:flex gap-2">
                <button
                  onClick={() => handleSwitchMode('pasangan')}
                  className={`px-3 py-2.5 sm:py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition ${
                    activeMode === 'pasangan'
                      ? 'bg-madrasah-600 text-white border-madrasah-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" /> <span>Mode Pasangan</span>
                </button>
                <button
                  onClick={() => handleSwitchMode('sendiri')}
                  className={`px-3 py-2.5 sm:py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 border transition ${
                    activeMode === 'sendiri'
                      ? 'bg-madrasah-600 text-white border-madrasah-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" /> <span>Mode Sendiri</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleUpdateSettings({ is_open: !settings.is_open })}
                className={`flex-1 sm:flex-none px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-bold transition ${
                  settings.is_open
                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                    : 'bg-red-100 text-red-800 hover:bg-red-200'
                }`}
              >
                Status: {settings.is_open ? 'Pemilihan DIBUKA' : 'Pemilihan DITUTUP'}
              </button>
              <button
                onClick={loadAllData}
                className="p-2.5 sm:p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
                title="Refresh Data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          {[
            { id: 'hasil', label: `Real Count (${totalSuara})`, icon: BarChart3 },
            { id: 'kandidat', label: `Kandidat (${activeKandidat.length})`, icon: Users },
            { id: 'pemilih', label: `Pemilih (${totalSuara})`, icon: ShieldCheck },
            { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => handleChangeTab(t.id)}
                className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center sm:justify-start gap-2 transition ${
                  tab === t.id
                    ? 'bg-madrasah-700 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" /> <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: REAL COUNT */}
        {tab === 'hasil' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Perolehan Suara Sementara — Mode {activeMode === 'pasangan' ? 'Pasangan' : 'Sendiri'}
                </h2>
                <p className="text-xs text-slate-500">Total suara masuk: {totalSuara} siswa</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    exportBeritaAcaraPDF({
                      settings,
                      activeMode,
                      kandidat: activeKandidat,
                      suara: activeSuara,
                    })
                  }
                  className="text-xs bg-madrasah-600 hover:bg-madrasah-700 text-white px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 font-semibold shadow-sm"
                >
                  <FileDown className="w-4 h-4" /> Unduh Berita Acara (PDF)
                </button>
                {totalSuara > 0 && (
                  <button
                    onClick={handleResetSuara}
                    className="text-xs text-red-600 hover:bg-red-50 border border-red-200 px-3 py-2 rounded-lg inline-flex items-center gap-1.5 font-medium"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset Suara Simulasi
                  </button>
                )}
              </div>
            </div>

            {activeKandidat.length === 0 ? (
              <p className="text-sm text-slate-400">Belum ada kandidat untuk mode ini.</p>
            ) : (
              <div className="space-y-4">
                {activeKandidat.map((k) => {
                  const count = activeSuara.filter((s) => s.kandidat_id === k.id).length;
                  const pct = totalSuara > 0 ? ((count / totalSuara) * 100).toFixed(1) : '0.0';
                  return (
                    <div key={k.id} className="border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-slate-800 text-sm">
                          <span className="inline-block bg-madrasah-100 text-madrasah-800 px-2 py-0.5 rounded mr-2">
                            No. {k.nomor_urut}
                          </span>
                          {activeMode === 'pasangan'
                            ? `${k.nama_ketua} & ${k.nama_wakil}`
                            : k.nama_ketua}
                        </div>
                        <div className="text-sm font-extrabold text-madrasah-700">
                          {count} suara ({pct}%)
                        </div>
                      </div>
                      <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-madrasah-600 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: KELOLA KANDIDAT */}
        {tab === 'kandidat' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveKandidat}
              className={`bg-white rounded-2xl border p-6 space-y-4 ${
                editingId ? 'border-madrasah-500 ring-2 ring-madrasah-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-slate-800 text-sm">
                  {editingId
                    ? `Edit Kandidat No. Urut ${kandForm.nomor_urut} (Mode ${activeMode === 'pasangan' ? 'Pasangan' : 'Sendiri'})`
                    : `Tambah Kandidat Baru (Mode ${activeMode === 'pasangan' ? 'Pasangan' : 'Sendiri'})`}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => resetKandForm(activeKandidat.length + 1)}
                    className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Batal Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nomor Urut *
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Contoh: 1"
                    value={kandForm.nomor_urut}
                    onChange={(e) => setKandForm({ ...kandForm, nomor_urut: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Calon Ketua *
                  </label>
                  <input
                    type="text"
                    placeholder="Nama lengkap calon ketua"
                    value={kandForm.nama_ketua}
                    onChange={(e) => setKandForm({ ...kandForm, nama_ketua: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Kelas Calon Ketua
                  </label>
                  <select
                    value={kandForm.kelas_ketua}
                    onChange={(e) => setKandForm({ ...kandForm, kelas_ketua: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="">-- Pilih Kelas --</option>
                    {(settings?.daftar_kelas || []).map((kls) => (
                      <option key={kls} value={kls}>
                        Kelas {kls}
                      </option>
                    ))}
                  </select>
                </div>
                {activeMode === 'pasangan' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Nama Calon Wakil *
                      </label>
                      <input
                        type="text"
                        placeholder="Nama lengkap calon wakil"
                        value={kandForm.nama_wakil}
                        onChange={(e) => setKandForm({ ...kandForm, nama_wakil: e.target.value })}
                        required
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Kelas Calon Wakil
                      </label>
                      <select
                        value={kandForm.kelas_wakil}
                        onChange={(e) => setKandForm({ ...kandForm, kelas_wakil: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                      >
                        <option value="">-- Pilih Kelas --</option>
                        {(settings?.daftar_kelas || []).map((kls) => (
                          <option key={kls} value={kls}>
                            Kelas {kls}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Foto Kandidat (1:1, opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      placeholder="Belum ada foto dipilih"
                      value={photoFileName || (kandForm.foto_url ? 'Foto tersimpan' : '')}
                      onClick={() => setPhotoModalOpen(true)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-slate-50 cursor-pointer truncate"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoModalOpen(true)}
                      className="shrink-0 bg-madrasah-600 hover:bg-madrasah-700 text-white text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {kandForm.foto_url ? 'Preview' : 'Upload'}
                    </button>
                    {kandForm.foto_url && (
                      <button
                        type="button"
                        onClick={() => {
                          setKandForm({ ...kandForm, foto_url: '' });
                          setPhotoFileName('');
                        }}
                        className="shrink-0 text-slate-400 hover:text-red-600 p-2 rounded-lg border border-slate-200"
                        title="Hapus foto"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Visi</label>
                <textarea
                  rows={2}
                  placeholder="Tuliskan visi kandidat..."
                  value={kandForm.visi}
                  onChange={(e) => setKandForm({ ...kandForm, visi: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Misi (pisahkan tiap poin dengan baris baru)
                </label>
                <textarea
                  rows={3}
                  placeholder="1. Misi pertama..."
                  value={kandForm.misi}
                  onChange={(e) => setKandForm({ ...kandForm, misi: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="bg-madrasah-600 hover:bg-madrasah-700 text-white text-sm font-semibold px-4 py-2 rounded-lg inline-flex items-center gap-2"
                >
                  {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {editingId ? 'Simpan Perubahan' : 'Tambah Kandidat'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => resetKandForm(activeKandidat.length + 1)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 rounded-lg"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeKandidat.map((k) => (
                <div
                  key={k.id}
                  className={`bg-white rounded-xl border p-4 flex justify-between gap-4 ${
                    editingId === k.id ? 'border-madrasah-500 bg-madrasah-50/30' : 'border-slate-200'
                  }`}
                >
                  <div className="flex gap-3 min-w-0">
                    {k.foto_url && (
                      <img
                        src={k.foto_url}
                        alt={k.nama_ketua}
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200 aspect-square"
                      />
                    )}
                    <div className="space-y-1 min-w-0">
                      <span className="text-xs font-bold bg-madrasah-100 text-madrasah-800 px-2 py-0.5 rounded">
                        No. Urut {k.nomor_urut}
                      </span>
                      <h3 className="font-bold text-slate-800 truncate">
                        {activeMode === 'pasangan'
                          ? `${k.nama_ketua} (${k.kelas_ketua || '-'}) & ${k.nama_wakil} (${k.kelas_wakil || '-'})`
                          : `${k.nama_ketua} (${k.kelas_ketua || '-'})`}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2">{k.visi}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-1 shrink-0">
                    <button
                      onClick={() => handleStartEdit(k)}
                      className="text-amber-600 hover:bg-amber-50 p-1.5 rounded-lg"
                      title="Edit Kandidat"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteKandidat(k)}
                      className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
                      title="Hapus Kandidat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <PhotoUploadModal
              isOpen={photoModalOpen}
              onClose={() => setPhotoModalOpen(false)}
              currentUrl={kandForm.foto_url}
              currentFileName={photoFileName}
              onUploaded={({ url, fileName }) => {
                setKandForm((prev) => ({ ...prev, foto_url: url }));
                setPhotoFileName(fileName);
              }}
            />
          </div>
        )}

        {/* TAB 3: DAFTAR PEMILIH */}
        {tab === 'pemilih' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <p className="text-xs font-semibold text-slate-600">
                Total pemilih terdaftar (Mode {activeMode === 'pasangan' ? 'Pasangan' : 'Sendiri'}):{' '}
                <strong className="text-slate-900">{totalSuara} siswa</strong>
              </p>
              <button
                onClick={() =>
                  exportDaftarPemilihCSV({ suara: activeSuara, settings, activeMode })
                }
                disabled={activeSuara.length === 0}
                className="text-xs bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-3.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 font-semibold"
              >
                <FileSpreadsheet className="w-4 h-4" /> Export Excel / CSV
              </button>
            </div>
            <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Pemilih</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Waktu Memilih</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {activeSuara.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                      Belum ada pemilih yang menggunakan hak suara.
                    </td>
                  </tr>
                ) : (
                  activeSuara.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap">{s.nama_pemilih}</td>
                      <td className="px-4 py-2.5 font-semibold text-madrasah-700 whitespace-nowrap">{s.kelas}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(s.created_at).toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleDeleteSuara(s)}
                          className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
                          title="Hapus suara ini"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* TAB 4: PENGATURAN SEKOLAH & KELAS */}
        {tab === 'pengaturan' && settings && (
          <form onSubmit={handleSaveSettingsForm} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
            <h2 className="font-bold text-slate-800">Pengaturan Umum & Daftar Kelas</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Sekolah / Madrasah</label>
              <input
                type="text"
                value={settings.nama_sekolah}
                onChange={(e) => setSettings({ ...settings, nama_sekolah: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Judul Pemilihan</label>
              <input
                type="text"
                value={settings.judul_pemilu}
                onChange={(e) => setSettings({ ...settings, judul_pemilu: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Daftar Pilihan Kelas (pisahkan dengan koma)
              </label>
              <input
                type="text"
                value={kelasText}
                onChange={(e) => setKelasText(e.target.value)}
                placeholder="7A, 7B, 7C, 8A, 8B, 8C, 9A, 9B, 9C"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-madrasah-600 hover:bg-madrasah-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
            >
              Simpan Pengaturan
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
