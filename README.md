# KasKeluarga v7.1 (Bukti Nota, Notifikasi Real-Time & Telegram)

## Pembaruan pada v7.1
1. **Perbaikan Error Template 50/20/20/10**: Menambahkan kolom `user_id` (opsional) beserta trigger `family_id` pada tabel `buckets` dan mengembalikan tombol **Gunakan Template 50/20/20/10** di menu **Atur Pos**.
2. **Format Titik Pemisah Ribuan Otomatis (`2.790.000`)**: Input nominal pada form **Pemasukan** dan **Pengeluaran** otomatis memformat titik ribuan saat diketik, lengkap dengan **Simulasi Pembagian Dana Otomatis**.
3. **Tombol Lihat Sandi (`Eye` / `EyeOff`)**: Tersedia pada kolom password saat **Login** maupun **Daftar**.
4. **Foto Bukti Nota Opsional**: Kompresi otomatis di browser sebelum diunggah ke private bucket `receipts`.
5. **Notifikasi Real-Time & Telegram**: Notifikasi langsung di aplikasi, browser/HP, serta grup Telegram saat aplikasi ditutup.

## Cara Pemasangan Cepat
1. Jalankan isi file `supabase/fix_buckets_v7_1.sql` di **SQL Editor** Supabase (atau `supabase/schema_v7.sql` jika instalasi baru).
2. Ekstrak seluruh isi ZIP ini ke folder repositori GitHub `dodiy3.github.io` Anda (timpa file lama).
3. Jalankan `git add .`, `git commit -m "Update KasKeluarga v7.1"`, dan `git push origin main` agar GitHub Actions otomatis mempublikasikan versi terbaru.
