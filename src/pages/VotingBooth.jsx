import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { Vote, LogOut, CheckCircle2, Users, User } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function VotingBooth() {
  const navigate = useNavigate();
  const [voter, setVoter] = useState(null);
  const [settings, setSettings] = useState(null);
  const [kandidat, setKandidat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);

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
    const labelKandidat = isPasangan
      ? `Pasangan No. ${k.nomor_urut}: ${k.nama_ketua} & ${k.nama_wakil}`
      : `Calon No. ${k.nomor_urut}: ${k.nama_ketua}`;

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

      // Logout otomatis pemilih & kembali ke halaman Login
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Topbar */}
      <header className="bg-madrasah-900 text-white shadow-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-madrasah-600 flex items-center justify-center">
              <Vote className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-sm leading-tight">
                {settings?.judul_pemilu || 'Bilik Suara OSIS'}
              </p>
              <p className="text-xs text-emerald-200">
                Pemilih: <strong className="text-white">{voter?.nama}</strong> • Kelas{' '}
                <strong className="text-white">{voter?.kelas}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition"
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
            Silakan Pilih Kandidat Pilihan Anda
          </h1>
          <p className="text-sm text-slate-500">
            Klik tombol <strong>Pilih</strong> pada salah satu kartu kandidat di bawah ini.
          </p>
        </div>

        {loading ? (
          <div className="text-center py-16 text-slate-500 text-sm">Memuat daftar kandidat...</div>
        ) : kandidat.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Belum ada kandidat yang didaftarkan untuk mode{' '}
            <strong>{isPasangan ? 'Pasangan' : 'Sendiri'}</strong>. Hubungi panitia.
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-6 ${
              kandidat.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {kandidat.map((k) => (
              <div
                key={k.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition overflow-hidden flex flex-col"
              >
                {/* Nomor Urut & Foto */}
                <div className="relative bg-gradient-to-br from-madrasah-800 to-emerald-600 p-6 text-white text-center">
                  <div className="absolute top-3 left-3 w-10 h-10 rounded-xl bg-white text-madrasah-900 font-extrabold text-lg flex items-center justify-center shadow">
                    {k.nomor_urut}
                  </div>

                  {k.foto_url ? (
                    <img
                      src={k.foto_url}
                      alt={k.nama_ketua}
                      className="w-32 h-32 mx-auto rounded-2xl object-cover border-4 border-white/30 shadow-md"
                    />
                  ) : (
                    <div className="w-28 h-28 mx-auto rounded-2xl bg-white/15 border-2 border-white/30 flex items-center justify-center">
                      {isPasangan ? (
                        <Users className="w-12 h-12 text-emerald-100" />
                      ) : (
                        <User className="w-12 h-12 text-emerald-100" />
                      )}
                    </div>
                  )}

                  {/* Nama Kandidat */}
                  {isPasangan ? (
                    <div className="mt-4 grid grid-cols-2 gap-2 text-left bg-black/15 rounded-xl p-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-emerald-200">
                          Calon Ketua
                        </p>
                        <p className="font-bold text-sm leading-snug">{k.nama_ketua}</p>
                        {k.kelas_ketua && (
                          <p className="text-[11px] text-emerald-100">Kelas {k.kelas_ketua}</p>
                        )}
                      </div>
                      <div className="border-l border-white/20 pl-2">
                        <p className="text-[10px] uppercase tracking-wider text-emerald-200">
                          Calon Wakil
                        </p>
                        <p className="font-bold text-sm leading-snug">{k.nama_wakil || '-'}</p>
                        {k.kelas_wakil && (
                          <p className="text-[11px] text-emerald-100">Kelas {k.kelas_wakil}</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4">
                      <p className="text-[11px] uppercase tracking-wider text-emerald-200">
                        Calon Ketua OSIS
                      </p>
                      <h2 className="text-lg font-extrabold">{k.nama_ketua}</h2>
                      {k.kelas_ketua && (
                        <p className="text-xs text-emerald-100">Kelas {k.kelas_ketua}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Visi & Misi */}
                <div className="p-5 flex-1 space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-madrasah-700">
                      Visi
                    </p>
                    <p className="text-slate-700 mt-1 text-xs leading-relaxed">
                      {k.visi || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-madrasah-700">
                      Misi
                    </p>
                    <p className="text-slate-600 mt-1 text-xs leading-relaxed whitespace-pre-line">
                      {k.misi || '-'}
                    </p>
                  </div>
                </div>

                {/* Tombol Pilih */}
                <div className="p-4 pt-0">
                  <button
                    onClick={() => handleVote(k)}
                    disabled={submittingId !== null}
                    className="w-full bg-madrasah-600 hover:bg-madrasah-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-sm"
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
    </div>
  );
}
