import React, { useState } from 'react';
import { Plus, Trash2, Save, Send, Copy, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Bucket, Family } from '../types/database';

interface BucketSettingsProps {
  family: Family;
  buckets: Bucket[];
  onRefresh: () => void;
}

export const BucketSettings: React.FC<BucketSettingsProps> = ({ family, buckets, onRefresh }) => {
  const [name, setName] = useState('');
  const [percentage, setPercentage] = useState('');
  const [telegramChatId, setTelegramChatId] = useState(family.telegram_chat_id || '');
  const [savingTelegram, setSavingTelegram] = useState(false);
  const [copied, setCopied] = useState(false);

  const totalPct = buckets.reduce((sum, b) => sum + Number(b.percentage || 0), 0);

  const handleAddBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !percentage) return;
    const { error } = await supabase.from('buckets').insert({
      family_id: family.id,
      name: name.trim(),
      percentage: Number(percentage),
    });
    if (error) {
      alert(error.message);
      return;
    }
    setName('');
    setPercentage('');
    onRefresh();
  };

  const handleDeleteBucket = async (id: string) => {
    if (!confirm('Hapus pos anggaran ini?')) return;
    const { error } = await supabase.from('buckets').delete().eq('id', id);
    if (error) alert(error.message);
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

      {/* Pengaturan Pos Anggaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">Alokasi Pos Anggaran Otomatis</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              totalPct === 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            Total: {totalPct}%
          </span>
        </div>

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
            Tambah
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {buckets.map((b) => (
            <div key={b.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="text-sm font-semibold text-slate-800">{b.name}</p>
                <p className="text-xs text-slate-500">Alokasi: {b.percentage}% dari setiap pemasukan</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteBucket(b.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
