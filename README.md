# KasKeluarga v7.2 (Edit/Hapus Transaksi, Siklus Periode Gajian Tgl 25 & Telegram)

## Pembaruan Utama v7.2
1. **Siklus Periode Gajian Fleksibel (Default Tanggal 25)**:
   - Periode bulan otomatis dihitung dari **tanggal 25 bulan sebelumnya s/d tanggal 24 bulan berjalan** (contoh: Periode **Desember 2026** = `25 Nov 2026 – 24 Des 2026`), sehingga gaji tanggal 25 November langsung terbaca masuk ke periode Desember.
   - Tanggal mulai siklus (*cutoff date*, misalnya tanggal `25` atau `1`) dapat diubah kapan saja di tab **Atur Pos** dan otomatis tersinkronisasi untuk Suami & Istri.
2. **Edit & Hapus Transaksi (Pemasukan & Pengeluaran)**:
   - Tersedia tombol **Edit (ikon pensil)** dan **Hapus (ikon tempat sampah)** di halaman **Dashboard** maupun tabel **Riwayat & Laporan**.
   - Saat **Pemasukan** diedit, sistem otomatis menghitung ulang alokasi pos anggaran (`income_allocations`).
   - Saat transaksi dihapus atau foto notanya diganti, file gambar lama di bucket `receipts` otomatis dibersihkan.
3. **Notifikasi Koreksi / Penghapusan ke Telegram**:
   - Edge Function `telegram-notify` kini juga mengirim pemberitahuan singkat ke grup Telegram jika ada transaksi yang diedit (`UPDATE`) atau dihapus (`DELETE`).

## Langkah Pemasangan
1. Jalankan isi file `supabase/upgrade_v7_2.sql` di **SQL Editor** Supabase.
2. Perbarui kode Edge Function `telegram-notify` di Supabase dengan isi `supabase/functions/telegram-notify/index.ts`.
3. Ekstrak dan unggah isi paket v7.2 ini ke repositori GitHub `dodiy3/family-finance`.
