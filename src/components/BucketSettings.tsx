import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Send,
  Copy,
  Check,
  Sparkles,
  Loader2,
  CalendarRange,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Bucket, Family } from '../types/database';

interface BucketSettingsProps {
  family: Family;
  userId: string;
  buckets: Bucket[];
  onRefresh: () => void;
}

const TEMPLATE_50_20_20_10 = [
  { name: 'Kebutuhan Pokok', percentage: 50, color: '#10b981' },
  { name: 'Tagihan & Cicilan', percentage: 20, color: '#f59e0b' },
  { name: 'Tabungan & Dana Darurat', percentage: 20, color: '#3b82f6' },
  { name: 'Hiburan', percentage: 10, color: '#ec4899' },
];

export const BucketSettings: React.FC<BucketSettingsProps> = ({
  family,
  userId,
  buckets,
  onRefresh,
}) => {
  const [name, setName] = useState('');
  const [percentage, setPercentage] = useState('');
  const [periodStartDay, setPeriodStartDay] = useState<number>(family.period_start_day || 25);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState(family.telegram_chat_id || '');
  const [savingTelegram, setSavingTelegram] = useState(false);
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const totalPct = buckets.reduce((sum, b) => sum + Number(b.percentage || 0), 0);

  const handleSavePeriodDay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPeriod(true);
    const { error } = await supabase
      .from('families')
      .update({ period_start_day: periodStartDay })
      .eq('id', family.id);
    setSavingPeriod(false);
    if (error) alert('Gagal menyimpan tanggal siklus gajian: ' + error.message);
    else {
      alert(`Siklus periode gajian berhasil diatur mulai tanggal ${periodStartDay}!`);
      onRefresh();
    }
  };

  const handleApplyTemplate = async () => {
    if (
      buckets.length > 0 &&
      !confirm('Pos anggaran yang sudah ada akan diganti dengan Template 50/20/20/10. Lanjutkan?')
    ) {
      return;
    }

    setErrorMsg(null);
    setApplyingTemplate(true);
    try {
      if (buckets.length > 0) {
        const { error: delErr } = await supabase
          .from('buckets')
          .delete()
          .eq('family_id', family.id);
        if (delErr) throw delErr;
      }

      const rowsToInsert = TEMPLATE_50_20_20_10.map((item) => ({
        family_id: family.id,
        user_id: userId,
        name: item.name,
        percentage: item.percentage,
        color: item.color,
      }));

      const { error: insErr } = await supabase.from('buckets').insert(rowsToInsert);
      if (insErr) throw insErr;

      onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menerapkan template pos anggaran');
    } finally {
      setApplyingTemplate(false);
    }
  };

  const handleAddBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !percentage) return;
    setErrorMsg(null);

    const { error } = await supabase.from('buckets').insert({
      family_id: family.id,
      user_id: userId,
      name: name.trim(),
      percentage: Number(percentage),
    });
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setName('');
    setPercentage('');
    onRefresh();
  };

  const handleDeleteBucket = async (id: string) => {
    if (!confirm('Hapus pos anggaran ini?')) return;
    setErrorMsg(null);
    const { error } = await supabase.from('buckets').delete().eq('id', id);
    if (error) setErrorMsg(error.message);
    else onRefresh();
  };

  const handleSaveTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTelegram(true);
    const { error } = await supabase
      .from('families')
      .update({ telegram_chat_id: telegramChatId.trim() || null })
      .eq('id', family.id);
    setSavingTelegram(false);
    if (error) alert('Gagal menyimpan Chat ID Telegram: ' + error.message);
    else {
      alert('Chat ID Telegram keluarga berhasil disimpan!');
      onRefresh();
    }
  };

  const copyInviteCode = () => {
    navigator.clipboard.writeText(family.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Siklus Periode Gajian */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-emerald-600" />
          <h3 className="text-base font-bold text-slate-800">Siklus Periode Gajian Bulanan</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Tentukan tanggal mulai periode buku (misalnya tanggal <strong>25</strong> jika gaji masuk tgl 25 bulan sebelumnya s/d tgl 24 bulan berjalan).
        </p>
        <form onSubmit={handleSavePeriodDay} className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={periodStartDay}
            onChange={(e) => setPeriodStartDay(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800"
          >
            {Array.from({ length: 28 }, (_, idx) => idx + 1).map((d) => (
              <option key={d} value={d}>
                Mulai Tanggal {d} {d === 25 ? '(Gajian Tgl 25 - Default)' : d === 1 ? '(Kalender Normal 1 - 31)' : ''}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={savingPeriod}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Save className="h-4 w-4" />
            Simpan Siklus
          </button>
        </form>
      </div>

      {/* Pengaturan Pos Anggaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">Atur Persentase Pembagian</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              totalPct === 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            Total Alokasi: {totalPct}% / 100%
          </span>
        </div>
        <p className="mb-4 text-xs text-slate-500">
          Digunakan saat Anda memilih mode <strong>Bagi Persen</strong> pada form Pemasukan.
        </p>

        <button
          type="button"
          onClick={handleApplyTemplate}
          disabled={applyingTemplate}
          className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
        >
          {applyingTemplate ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Gunakan Template 50/20/20/10
        </button>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAddBucket} className="mb-4 flex flex-wrap gap-2">
          <input
            type="text"
            required
            placeholder="Nama Pos (misal: Kebutuhan Pokok)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            required
            min={1}
            max={100}
            placeholder="%"
            value={percentage}
            onChange={(e) => setPercentage(e.target.value)}
            className="w-24 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Pos
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {buckets.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              Belum ada pos anggaran. Klik tombol Template 50/20/20/10 di atas atau tambah manual.
            </p>
          ) : (
            buckets.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{b.name}</p>
                  <p className="text-xs text-slate-500">Alokasi: {b.percentage}% (saat mode Bagi Persen)</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteBucket(b.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Kode Undangan Suami / Istri */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-slate-800">Kolaborasi Akun Keluarga ({family.name})</h3>
        <p className="mt-1 text-xs text-slate-500">
          Bagikan kode undangan ini kepada pasangan (Suami / Istri) saat mendaftar atau bergabung ke keluarga.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <code className="rounded-xl bg-slate-100 px-4 py-2 font-mono text-sm font-bold text-slate-800">
            {family.invite_code}
          </code>
          <button
            type="button"
            onClick={copyInviteCode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Tersalin' : 'Salin Kode'}
          </button>
        </div>
      </div>

      {/* Pengaturan Notifikasi Telegram */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-sky-600" />
          <h3 className="text-base font-bold text-slate-800">Notifikasi Telegram (Saat Aplikasi Ditutup)</h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan Chat ID Grup Telegram Suami & Istri agar setiap transaksi masuk/keluar beserta foto nota terkirim otomatis.
        </p>
        <form onSubmit={handleSaveTelegram} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Contoh: -1001234567890"
            value={telegramChatId}
            onChange={(e) => setTelegramChatId(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={savingTelegram}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
          >
            <Save className="h-4 w-4" />
            Simpan Chat ID
          </button>
        </form>
      </div>
    </div>
  );
};
