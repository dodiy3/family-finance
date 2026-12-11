# KasKeluarga - Aplikasi Keuangan Keluarga & Alokasi Persentase (Mobile & Desktop)

Aplikasi manajemen keuangan rumah tangga berbasis **React + TypeScript + Tailwind CSS + Supabase** dengan tampilan responsif khusus **Mobile (Navigasi Bawah)** dan **Desktop**, siap di-publish secara gratis menggunakan **GitHub Pages**.

## Cara Publish Langsung di GitHub Pages (100% Gratis)

### Langkah 1: Siapkan Database di Supabase
1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor** -> **New Query**, salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
3. Buka **Authentication -> Providers -> Email**, matikan opsi **Confirm email** (agar akun keluarga bisa langsung dipakai login setelah daftar).
4. Buka **Project Settings -> API**, salin **Project URL** dan **anon public key**.

### Langkah 2: Upload Kode ke Repository GitHub
1. Buat repository baru di GitHub (misalnya bernama `kas-keluarga`).
2. Upload seluruh isi folder proyek ini ke repository tersebut (pastikan folder tersembunyi `.github/workflows/deploy.yml` ikut ter-upload).

### Langkah 3: Masukkan Kunci Supabase ke GitHub Secrets
1. Di repository GitHub Anda, buka tab **Settings** -> **Secrets and variables** -> **Actions**.
2. Klik **New repository secret**, lalu tambahkan 2 secret berikut:
   - Name: `VITE_SUPABASE_URL` | Secret: *(isi Project URL Supabase Anda)*
   - Name: `VITE_SUPABASE_ANON_KEY` | Secret: *(isi anon public key Supabase Anda)*

### Langkah 4: Aktifkan GitHub Pages
1. Masih di tab **Settings** repository GitHub Anda, pilih menu **Pages** di sidebar kiri.
2. Pada bagian **Build and deployment -> Source**, ubah dari *Deploy from a branch* menjadi **GitHub Actions**.
3. Buka tab **Actions** di repository Anda (jika workflow belum berjalan otomatis, klik **Deploy ke GitHub Pages** -> **Run workflow**).
4. Setelah proses selesai (centang hijau), aplikasi Anda langsung online di alamat:
   `https://<username-github-anda>.github.io/<nama-repository>/`
