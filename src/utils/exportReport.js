import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Mencegah CSV Formula Injection saat dibuka di Microsoft Excel
function sanitizeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportDaftarPemilihCSV({ suara, settings, activeMode }) {
  const headers = ['No', 'Nama Pemilih', 'Kelas', 'Mode Pemilihan', 'Waktu Memilih'];
  const rows = suara.map((s, idx) => [
    idx + 1,
    s.nama_pemilih,
    s.kelas,
    activeMode === 'pasangan' ? 'Pasangan' : 'Sendiri',
    new Date(s.created_at).toLocaleString('id-ID'),
  ]);

  const csvLines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ];

  // UTF-8 BOM agar karakter Indonesia & pemisah kolom langsung rapi di Excel
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (settings?.nama_sekolah || 'MTs').replace(/[^a-zA-Z0-9]+/g, '_');
  a.href = url;
  a.download = `Daftar_Pemilih_OSIS_${slug}_${activeMode}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBeritaAcaraPDF({ settings, activeMode, kandidat, suara }) {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  const totalSuara = suara.length;
  const namaSekolah = settings?.nama_sekolah || 'Madrasah Tsanawiyah';
  const judulPemilu = settings?.judul_pemilu || 'Pemilihan Ketua OSIS';
  const modeLabel =
    activeMode === 'pasangan'
      ? 'Mode Pasangan (Ketua & Wakil Ketua OSIS)'
      : 'Mode Sendiri (Calon Tunggal Ketua OSIS)';
  const tanggalCetak = new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Kop Surat Resmi
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('BERITA ACARA HASIL PEMILIHAN OSIS', pageWidth / 2, 18, { align: 'center' });

  doc.setFontSize(12);
  doc.text(namaSekolah.toUpperCase(), pageWidth / 2, 25, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(judulPemilu, pageWidth / 2, 31, { align: 'center' });

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.7);
  doc.line(14, 35, pageWidth - 14, 35);

  // Informasi Umum
  doc.setFontSize(9.5);
  doc.text(`Mode Pemilihan : ${modeLabel}`, 14, 43);
  doc.text(`Total Suara Masuk : ${totalSuara} siswa`, 14, 49);
  doc.text(`Tanggal Cetak : ${tanggalCetak} WIB`, 14, 55);

  // 1. Tabel Perolehan Suara
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('A. Rekapitulasi Perolehan Suara', 14, 65);

  const hasilRows = kandidat.map((k) => {
    const count = suara.filter((s) => s.kandidat_id === k.id).length;
    const pct = totalSuara > 0 ? ((count / totalSuara) * 100).toFixed(1) : '0.0';
    const nama =
      activeMode === 'pasangan'
        ? `${k.nama_ketua} (${k.kelas_ketua || '-'}) & ${k.nama_wakil} (${k.kelas_wakil || '-'})`
        : `${k.nama_ketua} (${k.kelas_ketua || '-'})`;
    return [k.nomor_urut, nama, count, `${pct}%`];
  });

  autoTable(doc, {
    startY: 69,
    head: [['No. Urut', 'Nama Kandidat', 'Jumlah Suara', 'Persentase']],
    body: hasilRows.length > 0 ? hasilRows : [['-', 'Belum ada kandidat', 0, '0%']],
    theme: 'grid',
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 20 },
      2: { halign: 'center', cellWidth: 30 },
      3: { halign: 'center', cellWidth: 28 },
    },
  });

  // 2. Tabel Partisipasi per Kelas
  const kelasMap = {};
  (settings?.daftar_kelas || []).forEach((kls) => {
    kelasMap[kls] = 0;
  });
  suara.forEach((s) => {
    kelasMap[s.kelas] = (kelasMap[s.kelas] || 0) + 1;
  });

  const kelasRows = Object.entries(kelasMap).map(([kls, jml], idx) => [
    idx + 1,
    `Kelas ${kls}`,
    `${jml} siswa`,
  ]);

  const afterFirstTableY = doc.lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('B. Rekapitulasi Partisipasi Pemilih per Kelas', 14, afterFirstTableY);

  autoTable(doc, {
    startY: afterFirstTableY + 4,
    head: [['No', 'Kelas', 'Jumlah Pemilih']],
    body: kelasRows.length > 0 ? kelasRows : [['-', 'Belum ada data kelas', '0 siswa']],
    foot: [['', 'TOTAL PEMILIH', `${totalSuara} siswa`]],
    theme: 'grid',
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontSize: 9.5 },
    footStyles: { fillColor: [236, 253, 245], textColor: [6, 78, 59], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 16 },
      2: { halign: 'center', cellWidth: 45 },
    },
  });

  // 3. Blok Tanda Tangan
  let sigY = doc.lastAutoTable.finalY + 18;
  if (sigY > 250) {
    doc.addPage();
    sigY = 25;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Mengetahui,', 45, sigY, { align: 'center' });
  doc.text('Kepala Madrasah', 45, sigY + 5, { align: 'center' });
  doc.text('( ........................................ )', 45, sigY + 28, { align: 'center' });

  doc.text('Ditetapkan oleh,', pageWidth - 45, sigY, { align: 'center' });
  doc.text('Ketua Panitia Pemilihan OSIS', pageWidth - 45, sigY + 5, { align: 'center' });
  doc.text('( ........................................ )', pageWidth - 45, sigY + 28, { align: 'center' });

  const slug = namaSekolah.replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Berita_Acara_Pemilu_OSIS_${slug}_${activeMode}.pdf`);
}
