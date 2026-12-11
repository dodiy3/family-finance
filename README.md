# KasKeluarga v7.3 (Mode Alokasi Pemasukan Fleksibel, Donut Chart Cerah, Siklus Tgl 25)

## Pembaruan Utama v7.3
1. **3 Mode Alokasi pada Form Pemasukan**:
   - **Bagi Otomatis (Persentase Pos)**: Membagi pemasukan sesuai persentase pos aktif (misal 50/20/20/10 untuk gaji bulanan).
   - **Masuk 100% ke 1 Pos Pilihan**: Mengarahkan seluruh pemasukan tidak menentu (BSU, bonus, THR, freelance) 100% ke satu pos saja (misal *Tabungan & Dana Darurat*) tanpa menambah jatah pos lain.
   - **Atur Nominal Custom**: Mengisi pembagian nominal secara manual ke masing-masing pos anggaran.
2. **Perhitungan Saldo Pos Berbasis `income_allocations` Nyata**:
   - Saldo masing-masing pos di Dashboard dihitung langsung dari catatan `income_allocations` di database, sehingga pemasukan yang dialokasikan 100% ke Tabungan atau Custom langsung terbaca akurat pada diagram donat dan rincian pos.
3. **Donut Chart Multi-Segmen Warna Cerah**:
   - Diagram donat berwarna kontras (Hijau Zamrud, Kuning Oranye, Biru Cerah, Pink Magenta) dengan angka persen di dalam irisan serta garis penunjuk nama pos di luar.

## Langkah Pemasangan
1. Jalankan isi file `supabase/upgrade_v7_3.sql` di **SQL Editor** Supabase.
2. Perbarui file di repositori GitHub `dodiy3/family-finance` dengan isi paket v7.3 ini.
