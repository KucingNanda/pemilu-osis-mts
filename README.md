# E-Voting Pemilihan OSIS MTs (React + Supabase + GitHub Pages)

Aplikasi web khusus **Pemilihan Ketua/Pengurus OSIS MTs** yang siap di-hosting gratis di **GitHub Pages** dengan database **Supabase** (tanpa perlu server backend terpisah).

## Fitur Utama
- **Login Pemilih (`/`):** Input **Nama Lengkap** + **Dropdown Pilihan Kelas** (otomatis menolak pemilih yang sudah memilih di mode yang sama).
- **Bilik Suara (`/#/vote`):** Mendukung **2 Mode yang diatur Admin**:
  - **Mode Pasangan:** Menampilkan Calon Ketua & Calon Wakil Ketua OSIS.
  - **Mode Sendiri:** Menampilkan Calon Tunggal (Ketua OSIS saja).
- **Auto Logout Setelah Memilih:** Setelah suara tersimpan, pemilih otomatis keluar dan halaman kembali ke Login (siap digunakan pemilih berikutnya).
- **Panel Admin Panitia (`/#/admin`):**
  - Ganti mode **Pasangan / Sendiri** dan **Buka / Tutup** sesi pemilihan secara real-time.
  - Kelola daftar kandidat (tambah/hapus) dan daftar kelas.
  - **Real Count** perolehan suara, daftar pemilih, dan tombol reset suara simulasi.

---

## Langkah Setup

### 1. Setup Database di Supabase
1. Buka **Supabase Dashboard → SQL Editor**.
2. Salin dan jalankan seluruh isi file `supabase_setup.sql`.
   *(Semua tabel otomatis memakai prefix `osis_` dan sudah aktif **RLS** sehingga aman).*
3. Buat akun Admin Panitia:
   - Buka **Supabase Dashboard → Authentication → Users → Add User → Create new user**.
   - Masukkan email & password admin (contoh: `panitia@mts.sch.id`), centang **Auto Confirm User**.

### 2. Isi Environment Variable
1. Buka **Supabase Dashboard → Project Settings → API**.
2. Salin **Project URL** dan **anon / public key** ke file `PemiluOSIS/.env`:
   ```env
   VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

### 3. Jalankan Lokal
```powershell
cd "e:\Jejak Tugas\MTS\PemiluOSIS"
npm install
npm run dev
```
Buka `http://localhost:5174` (halaman pemilih) dan `http://localhost:5174/#/admin` (panel admin).

### 4. Deploy ke GitHub Pages
1. Push folder `PemiluOSIS` ke repository GitHub baru (misalnya `pemilu-osis-mts`).
2. Di GitHub repository → **Settings → Secrets and variables → Actions**, tambahkan 2 secret:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Di **Settings → Pages → Build and deployment**, pilih **Source: GitHub Actions**.
4. Setiap kali push ke branch `main`, workflow `.github/workflows/deploy.yml` akan otomatis membangun dan mempublikasikan web ke GitHub Pages!
