# Aplikasi Keuangan Keluarga v7 (Bukti Nota & Notifikasi Real-Time + Telegram)

Pembaruan v7 menambahkan:
1. **Foto Bukti Nota Opsional** pada setiap Pemasukan & Pengeluaran (otomatis dikompres di browser sebelum upload ke Supabase Private Storage `receipts`).
2. **Pratinjau & Penampil Nota** langsung dari daftar riwayat transaksi.
3. **Notifikasi Real-Time In-App & Browser/HP** setiap kali suami atau istri mencatat pemasukan/pengeluaran baru.
4. **Ekspor Rekap Excel (.CSV) & PDF (`window.print()`)** lengkap dengan status nota, tautan Signed URL (berlaku 7 hari), dan lampiran foto nota di bagian bawah PDF.
5. **Notifikasi Telegram Otomatis (Saat Aplikasi Ditutup)** melalui Supabase Edge Function (`telegram-notify`) + Database Webhook, lengkap dengan pengiriman foto bukti nota.

---

## Langkah Pemasangan

### 1. Update Database Supabase
- Jika **sudah menggunakan versi v6**: Buka **Supabase Dashboard → SQL Editor**, salin dan jalankan isi file `supabase/migration_v6_to_v7.sql`.
- Jika **instalasi baru dari awal**: Jalankan isi file `supabase/schema_v7.sql`.

### 2. Pasang Kode Frontend
Salin seluruh folder `src/`, `package.json`, dan file konfigurasi ke repositori GitHub Anda (atau timpa file lama), lalu jalankan secara lokal:
```bash
npm install
npm run dev
```

### 3. Aktifkan Notifikasi Telegram (Saat Aplikasi Ditutup)
1. Buat bot di Telegram via `@BotFather` dan dapatkan **Bot Token**.
2. Masukkan bot ke grup keluarga (Suami & Istri) lalu ambil **Chat ID** grup tersebut.
3. Simpan secret di Supabase CLI:
   ```bash
   supabase secrets set \
     TELEGRAM_BOT_TOKEN="TOKEN_BOT_ANDA" \
     TELEGRAM_CHAT_ID="CHAT_ID_GRUP_ANDA" \
     WEBHOOK_SECRET="rahasia-webhook-keluarga-2026"
   ```
4. Deploy Edge Function:
   ```bash
   supabase functions deploy telegram-notify --no-verify-jwt
   ```
5. Buka **Supabase Dashboard → Database → Webhooks** dan buat 2 webhook untuk event **`INSERT`**:
   - Webhook 1: Tabel `public.incomes` → Edge Function `telegram-notify` → Header `x-webhook-secret: rahasia-webhook-keluarga-2026`
   - Webhook 2: Tabel `public.expenses` → Edge Function `telegram-notify` → Header `x-webhook-secret: rahasia-webhook-keluarga-2026`

### 4. Deploy ke GitHub Pages
Push perubahan ke branch `main`. Workflow `.github/workflows/deploy.yml` akan otomatis membangun dan mempublikasikan aplikasi ke GitHub Pages. Pastikan Secrets `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` sudah terpasang di **GitHub Repo → Settings → Secrets and variables → Actions**.
