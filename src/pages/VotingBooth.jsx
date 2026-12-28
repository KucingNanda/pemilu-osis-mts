import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { Vote, LogOut, CheckCircle2, Users, User, Eye, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function VotingBooth() {
  const navigate = useNavigate();
  const [voter, setVoter] = useState(null);
  const [settings, setSettings] = useState(null);
  const [kandidat, setKandidat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [detailKandidat, setDetailKandidat] = useState(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('osisVoter');
    if (!raw) {
      navigate('/', { replace: true });
      return;
    }
    const parsed = JSON.parse(raw);
    setVoter(parsed);

    async function loadBooth() {
      const { data: setData } = await supabase
        .from('osis_settings')
        .select('*')
        .eq('id', 1)
        .single();

      if (!setData || !setData.is_open) {
        sessionStorage.removeItem('osisVoter');
        navigate('/', { replace: true });
        return;
      }

      setSettings(setData);

      const { data: kandData } = await supabase
        .from('osis_kandidat')
        .select('*')
        .eq('mode', setData.mode)
        .order('nomor_urut', { ascending: true });

      setKandidat(kandData || []);
      setLoading(false);
    }

    loadBooth();
  }, [navigate]);

  const handleLogout = () => {
    sessionStorage.removeItem('osisVoter');
    navigate('/', { replace: true });
  };

  const handleVote = async (k) => {
    const isPasangan = settings?.mode === 'pasangan';
    const safeKetua = escapeHtml(k.nama_ketua);
    const safeWakil = escapeHtml(k.nama_wakil);
    const labelKandidat = isPasangan
      ? `Pasangan No. ${k.nomor_urut}: ${safeKetua} &amp; ${safeWakil}`
      : `Calon No. ${k.nomor_urut}: ${safeKetua}`;

    const confirm = await Swal.fire({
      title: 'Konfirmasi Pilihan Anda',
      html: `<p class="text-sm text-slate-600">Anda akan memilih:</p><p class="font-bold text-emerald-700 mt-2">${labelKandidat}</p><p class="text-xs text-slate-400 mt-2">Pilihan tidak dapat diubah setelah dikirim.</p>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      confirmButtonText: 'Ya, Saya Pilih Ini',
      cancelButtonText: 'Batal',
    });

    if (!confirm.isConfirmed) return;

    setDetailKandidat(null);
    setSubmittingId(k.id);
    try {
      const { data, error } = await supabase.rpc('submit_osis_vote', {
        p_nama: voter.nama,
        p_kelas: voter.kelas,
        p_kandidat_id: k.id,
      });

      if (error || !data?.ok) {
        Swal.fire('Gagal', error?.message || data?.error || 'Suara gagal disimpan', 'error');
        setSubmittingId(null);
        return;
      }

      sessionStorage.removeItem('osisVoter');
      await Swal.fire({
        title: 'Suara Tercatat!',
        text: 'Terima kasih sudah berpartisipasi. Halaman akan kembali ke Login untuk pemilih berikutnya.',
        icon: 'success',
        timer: 2200,
        showConfirmButton: false,
      });
      navigate('/', { replace: true });
    } catch (err) {
      Swal.fire('Gagal', err.message, 'error');
      setSubmittingId(null);
    }
  };

  const isPasangan = settings?.mode === 'pasangan';

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Topbar */}
      <header className="bg-madrasah-900 text-white shadow-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-madrasah-600 flex items-center justify-center shrink-0">
              <Vote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm leading-tight truncate">
                {settings?.judul_pemilu || 'Bilik Suara OSIS'}
              </p>
              <p className="text-xs text-emerald-200 truncate">
                <strong className="text-white">{voter?.nama}</strong> • Kelas{' '}
                <strong className="text-white">{voter?.kelas}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="shrink-0 text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </header>

      {/* Main Bilik Suara */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            {isPasangan ? <Users className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
            {isPasangan ? 'Mode Pasangan (Ketua & Wakil Ketua OSIS)' : 'Mode Calon Tunggal (Ketua OSIS)'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Surat Suara Pemilihan OSIS
          </h1>
          <p className="text-sm text-slate-500">
            Klik <strong>Lihat Visi &amp; Misi</strong> untuk membaca profil lengkap, lalu klik{' '}
            <strong>Pilih</strong> pada kandidat pilihan Anda.
          </p>
        </div>

        {loading ? (
          <div className="text-center py-16 text-slate-500 text-sm">Memuat surat suara...</div>
        ) : kandidat.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Belum ada kandidat yang didaftarkan untuk mode{' '}
            <strong>{isPasangan ? 'Pasangan' : 'Sendiri'}</strong>. Hubungi panitia.
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-6 items-stretch ${
              kandidat.length === 2
                ? 'md:grid-cols-2 max-w-3xl mx-auto'
                : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {kandidat.map((k) => (
              <div
                key={k.id}
                className="bg-white rounded-2xl border-2 border-slate-200 hover:border-madrasah-500 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col"
              >
                {/* Header Nomor Urut layaknya Surat Suara */}
                <div className="bg-madrasah-800 text-white px-5 py-3 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest font-semibold text-emerald-200">
                    {isPasangan ? 'Pasangan Calon' : 'Calon Ketua OSIS'}
                  </span>
                  <span className="w-9 h-9 rounded-xl bg-white text-madrasah-900 font-extrabold text-lg flex items-center justify-center shadow">
                    {k.nomor_urut}
                  </span>
                </div>

                {/* Foto 1:1 Seragam */}
                <div className="p-5 pb-3">
                  <div className="w-full aspect-square max-w-[240px] mx-auto rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                    {k.foto_url ? (
                      <img
                        src={k.foto_url}
                        alt={k.nama_ketua}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center text-slate-400">
                        {isPasangan ? (
                          <Users className="w-16 h-16 mx-auto opacity-40" />
                        ) : (
                          <User className="w-16 h-16 mx-auto opacity-40" />
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Nama & Ringkasan Visi (tinggi seragam) */}
                <div className="px-5 pb-4 flex-1 flex flex-col justify-between text-center space-y-3">
                  {isPasangan ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-left">
                      <div className="min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-madrasah-700 font-bold">
                          Calon Ketua
                        </p>
                        <p className="font-bold text-sm text-slate-900 break-words leading-snug">
                          {k.nama_ketua}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {k.kelas_ketua ? `Kelas ${k.kelas_ketua}` : '-'}
                        </p>
                      </div>
                      <div className="border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-2.5 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-madrasah-700 font-bold">
                          Calon Wakil
                        </p>
                        <p className="font-bold text-sm text-slate-900 break-words leading-snug">
                          {k.nama_wakil || '-'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {k.kelas_wakil ? `Kelas ${k.kelas_wakil}` : '-'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-[10px] uppercase tracking-wider text-madrasah-700 font-bold">
                        Calon Ketua OSIS
                      </p>
                      <h2 className="text-base font-extrabold text-slate-900 break-words leading-snug mt-0.5">
                        {k.nama_ketua}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {k.kelas_ketua ? `Kelas ${k.kelas_ketua}` : '-'}
                      </p>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 line-clamp-2 min-h-[2rem]">
                    {k.visi ? `"${k.visi}"` : 'Lihat visi dan misi lengkap kandidat.'}
                  </p>
                </div>

                {/* Tombol Aksi Sejajar di Bawah */}
                <div className="p-4 pt-0 space-y-2">
                  <button
                    type="button"
                    onClick={() => setDetailKandidat(k)}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Eye className="w-4 h-4" /> Lihat Visi &amp; Misi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVote(k)}
                    disabled={submittingId !== null}
                    className="w-full bg-madrasah-600 hover:bg-madrasah-700 disabled:opacity-50 text-white font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {submittingId === k.id
                        ? 'Menyimpan Suara...'
                        : isPasangan
                        ? `Pilih Pasangan No. ${k.nomor_urut}`
                        : `Pilih Calon No. ${k.nomor_urut}`}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal Detail Visi & Misi */}
      {detailKandidat && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDetailKandidat(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-madrasah-800 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-white text-madrasah-900 font-extrabold flex items-center justify-center">
                  {detailKandidat.nomor_urut}
                </span>
                <div>
                  <p className="text-[11px] text-emerald-200 uppercase font-semibold">
                    Detail Visi &amp; Misi
                  </p>
                  <h3 className="font-bold text-sm">
                    {isPasangan
                      ? `${detailKandidat.nama_ketua} & ${detailKandidat.nama_wakil}`
                      : detailKandidat.nama_ketua}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailKandidat(null)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {detailKandidat.foto_url && (
                <img
                  src={detailKandidat.foto_url}
                  alt={detailKandidat.nama_ketua}
                  className="w-40 h-40 mx-auto rounded-2xl object-cover border border-slate-200 aspect-square shadow-sm"
                />
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                <p>
                  <span className="text-slate-500">Calon Ketua:</span>{' '}
                  <strong className="text-slate-800">{detailKandidat.nama_ketua}</strong>
                  {detailKandidat.kelas_ketua ? ` (Kelas ${detailKandidat.kelas_ketua})` : ''}
                </p>
                {isPasangan && (
                  <p>
                    <span className="text-slate-500">Calon Wakil:</span>{' '}
                    <strong className="text-slate-800">{detailKandidat.nama_wakil || '-'}</strong>
                    {detailKandidat.kelas_wakil ? ` (Kelas ${detailKandidat.kelas_wakil})` : ''}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-madrasah-700 mb-1">
                  Visi
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed bg-madrasah-50/60 p-3 rounded-xl border border-madrasah-100">
                  {detailKandidat.visi || '-'}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-madrasah-700 mb-1">
                  Misi
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {detailKandidat.misi || '-'}
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailKandidat(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => handleVote(detailKandidat)}
                disabled={submittingId !== null}
                className="bg-madrasah-600 hover:bg-madrasah-700 text-white text-xs font-bold px-4 py-2 rounded-lg inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" /> Pilih Kandidat Ini
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
