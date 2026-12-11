import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Bucket } from '../types/finance';
import { formatRupiah } from '../utils/format';
import { ArrowDownLeft, X, CheckCircle2 } from 'lucide-react';

interface IncomeModalProps {
  buckets: Bucket[];
  onClose: () => void;
  onSuccess: () => void;
}

export const IncomeModal: React.FC<IncomeModalProps> = ({ buckets, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [incomeDate, setIncomeDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const numericAmount = parseFloat(amount) || 0;
  const totalPercentage = buckets.reduce((sum, b) => sum + Number(b.percentage), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (numericAmount <= 0) {
      setError('Nominal pemasukan harus lebih dari 0.');
      return;
    }

    if (Math.abs(totalPercentage - 100) > 0.01) {
      setError('Atur persentase pos anggaran hingga tepat 100% terlebih dahulu di menu Atur Pos.');
      return;
    }

    setLoading(true);
    try {
      const { error: rpcError } = await supabase.rpc('add_income_with_allocation', {
        p_title: title.trim(),
        p_amount: numericAmount,
        p_income_date: incomeDate,
        p_notes: notes.trim(),
      });

      if (rpcError) throw rpcError;
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pemasukan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50">
      <div className="th-card rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 border-b th-border th-soft-primary">
          <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
            <ArrowDownLeft className="w-5 h-5" />
            Catat Pemasukan & Bagi Otomatis
          </div>
          <button onClick={onClose} className="p-1 th-muted th-hover-subtle rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-600 text-xs sm:text-sm rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium th-text mb-1">Sumber Pemasukan</label>
            <input
              type="text"
              required
              placeholder="Contoh: Gaji Bulanan, Bonus Proyek"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 border th-input rounded-xl text-sm outline-none transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium th-text mb-1">Nominal (Rp)</label>
              <input
                type="number"
                inputMode="decimal"
                required
                min="1"
                step="any"
                placeholder="5000000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 border th-input rounded-xl text-sm font-semibold outline-none transition"
              />
            </div>

            <div>
              <label className="block text-sm font-medium th-text mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={incomeDate}
                onChange={(e) => setIncomeDate(e.target.value)}
                className="w-full px-3.5 py-2.5 border th-input rounded-xl text-sm outline-none transition"
              />
            </div>
          </div>

          <div className="th-subtle rounded-xl p-3.5 sm:p-4 border th-border">
            <p className="text-[11px] font-bold uppercase tracking-wider th-muted mb-2.5">
              Simulasi Pembagian Dana Otomatis
            </p>
            {buckets.length === 0 ? (
              <p className="text-xs text-red-500">
                Belum ada pos anggaran. Buat pos anggaran terlebih dahulu di menu Atur Pos.
              </p>
            ) : (
              <div className="space-y-2">
                {buckets.map((bucket) => {
                  const share = (numericAmount * Number(bucket.percentage)) / 100;
                  return (
                    <div key={bucket.id} className="flex items-center justify-between text-xs sm:text-sm gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: bucket.color }}
                        />
                        <span className="th-text truncate">{bucket.name}</span>
                        <span className="text-xs th-faint shrink-0">({bucket.percentage}%)</span>
                      </div>
                      <span className="font-semibold th-text-primary shrink-0">{formatRupiah(share)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium th-text mb-1">Catatan (Opsional)</label>
            <input
              type="text"
              placeholder="Keterangan tambahan..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 border th-input rounded-xl text-sm outline-none transition"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium th-muted th-hover-subtle rounded-xl transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || buckets.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 th-btn-primary text-sm font-semibold rounded-xl transition disabled:opacity-50 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Menyimpan...' : 'Simpan & Alokasikan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
