import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Bucket } from '../types/finance';
import { THEMES, ThemeId } from '../lib/theme';
import { Plus, Trash2, Save, PieChart, Sparkles, Palette } from 'lucide-react';

interface BucketSettingsProps {
  userId: string;
  buckets: Bucket[];
  onRefresh: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
}

const DEFAULT_PRESETS = [
  { name: 'Kebutuhan Pokok & Belanja', percentage: 50, color: '#10b981' },
  { name: 'Tagihan & Cicilan', percentage: 20, color: '#3b82f6' },
  { name: 'Tabungan & Dana Darurat', percentage: 20, color: '#8b5cf6' },
  { name: 'Hiburan & Jajan Keluarga', percentage: 10, color: '#f59e0b' },
];

export const BucketSettings: React.FC<BucketSettingsProps> = ({
  userId,
  buckets,
  onRefresh,
  currentTheme,
  onSelectTheme,
}) => {
  const [items, setItems] = useState<{ id?: string; name: string; percentage: number; color: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    setItems(
      buckets.map((b) => ({
        id: b.id,
        name: b.name,
        percentage: Number(b.percentage),
        color: b.color || '#10b981',
      }))
    );
  }, [buckets]);

  const rawTotal = items.reduce((acc, item) => acc + (Number(item.percentage) || 0), 0);
  const totalPercentage = Math.round(rawTotal * 100) / 100;

  const handleApplyPreset = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const payload = DEFAULT_PRESETS.map((p) => ({
        user_id: userId,
        name: p.name,
        percentage: p.percentage,
        color: p.color,
      }));
      const { error } = await supabase.from('buckets').insert(payload);
      if (error) throw error;
      setFeedback({ type: 'success', text: 'Template pos anggaran 50/20/20/10 berhasil dibuat!' });
      onRefresh();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddRow = () => {
    const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];
    const nextColor = colors[items.length % colors.length];
    setItems([...items, { name: '', percentage: 0, color: nextColor }]);
  };

  const handleChange = (index: number, field: 'name' | 'percentage' | 'color', value: string | number) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleDelete = async (index: number) => {
    const target = items[index];
    if (target.id) {
      const confirmDel = window.confirm(
        `Hapus pos "${target.name}"? Pos yang sudah memiliki riwayat pengeluaran tidak dapat dihapus.`
      );
      if (!confirmDel) return;
      const { error } = await supabase.from('buckets').delete().eq('id', target.id);
      if (error) {
        setFeedback({
          type: 'error',
          text: 'Gagal menghapus pos: kemungkinan masih ada pengeluaran yang terhubung ke pos ini.',
        });
        return;
      }
      onRefresh();
    } else {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (Math.abs(totalPercentage - 100) > 0.01) {
      setFeedback({
        type: 'error',
        text: `Total persentase harus tepat 100%. Saat ini totalnya ${totalPercentage}%.`,
      });
      return;
    }

    if (items.some((i) => !i.name.trim())) {
      setFeedback({ type: 'error', text: 'Semua nama pos anggaran wajib diisi.' });
      return;
    }

    setSaving(true);
    try {
      for (const item of items) {
        if (item.id) {
          const { error } = await supabase
            .from('buckets')
            .update({
              name: item.name.trim(),
              percentage: Number(item.percentage),
              color: item.color,
            })
            .eq('id', item.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('buckets').insert({
            user_id: userId,
            name: item.name.trim(),
            percentage: Number(item.percentage),
            color: item.color,
          });
          if (error) throw error;
        }
      }
      setFeedback({ type: 'success', text: 'Pengaturan persentase pos anggaran berhasil disimpan!' });
      onRefresh();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Kartu Pengaturan Pos Anggaran */}
      <div className="th-card rounded-2xl shadow-sm border p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold th-text flex items-center gap-2">
              <PieChart className="w-5 h-5 th-text-primary shrink-0" />
              Atur Persentase Pembagian
            </h2>
            <p className="text-xs sm:text-sm th-muted mt-0.5">
              Setiap pemasukan baru otomatis dibagi ke pos di bawah (Total wajib 100%).
            </p>
          </div>

          {items.length === 0 && (
            <button
              type="button"
              onClick={handleApplyPreset}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 th-soft-primary border rounded-xl text-xs sm:text-sm font-semibold transition"
            >
              <Sparkles className="w-4 h-4" />
              Gunakan Template 50/20/20/10
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs sm:text-sm border ${
              feedback.type === 'error'
                ? 'bg-red-500/10 text-red-600 border-red-500/30'
                : 'th-soft-primary'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSaveAll} className="space-y-3">
          {items.map((item, idx) => (
            <div key={item.id || `new-${idx}`} className="flex items-center gap-2 sm:gap-3">
              <input
                type="color"
                value={item.color}
                onChange={(e) => handleChange(idx, 'color', e.target.value)}
                className="w-9 h-10 sm:w-10 sm:h-10 rounded-xl cursor-pointer border th-border p-0.5 shrink-0 bg-transparent"
                title="Pilih warna label"
              />
              <input
                type="text"
                placeholder="Nama Pos (misal: Belanja Dapur)"
                value={item.name}
                onChange={(e) => handleChange(idx, 'name', e.target.value)}
                className="min-w-0 flex-1 px-3 py-2.5 border th-input rounded-xl text-sm outline-none transition"
                required
              />
              <div className="relative w-20 sm:w-28 shrink-0">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="100"
                  value={item.percentage}
                  onChange={(e) => handleChange(idx, 'percentage', parseFloat(e.target.value) || 0)}
                  className="w-full pl-2.5 pr-6 py-2.5 border th-input rounded-xl text-sm text-right font-semibold outline-none transition"
                  required
                />
                <span className="absolute right-2 top-2.5 text-xs sm:text-sm th-faint">%</span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(idx)}
                className="p-2 th-faint hover:text-red-500 rounded-lg hover:bg-red-500/10 transition shrink-0"
                title="Hapus pos"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t th-border-subtle">
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center justify-center sm:justify-start gap-1.5 py-2 text-sm font-semibold th-text-primary hover:opacity-80"
            >
              <Plus className="w-4 h-4" />
              Tambah Pos Anggaran
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="flex items-center justify-between sm:justify-end text-sm th-subtle sm:bg-transparent px-3 py-2 sm:p-0 rounded-xl">
                <span className="th-muted sm:mr-1.5">Total Alokasi:</span>
                <div>
                  <span
                    className={`font-bold ${
                      Math.abs(totalPercentage - 100) < 0.01 ? 'th-text-primary' : 'text-red-500'
                    }`}
                  >
                    {totalPercentage}%
                  </span>{' '}
                  <span className="th-faint">/ 100%</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || items.length === 0}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 th-btn-primary text-sm font-semibold rounded-xl transition disabled:opacity-50 shadow-sm"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Kartu Pilihan Tema Tampilan */}
      <div className="th-card rounded-2xl shadow-sm border p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="text-base sm:text-lg font-bold th-text flex items-center gap-2">
            <Palette className="w-5 h-5 th-text-primary shrink-0" />
            Tema Tampilan Aplikasi
          </h3>
          <p className="text-xs sm:text-sm th-muted mt-0.5">
            Pilih nuansa warna favorit Anda untuk tampilan sehari-hari.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {THEMES.map((t) => {
            const active = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-2 ${
                  active ? 'th-soft-primary ring-1 ring-current shadow-sm' : 'th-card th-hover-subtle'
                }`}
              >
                <div
                  className="w-full h-8 rounded-lg flex items-center justify-end px-2 border border-black/10"
                  style={{
                    background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})`,
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white"
                    style={{ backgroundColor: t.bgHex }}
                  />
                </div>
                <span className="text-xs font-bold th-text truncate">{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
