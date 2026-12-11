import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { BucketSummary } from '../types/finance';
import { formatRupiah } from '../utils/format';
import { ArrowUpRight, X, ShoppingBag } from 'lucide-react';

interface ExpenseModalProps {
  userId: string;
  bucketSummaries: BucketSummary[];
  onClose: () => void;
  onSuccess: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  userId,
  bucketSummaries,
  onClose,
  onSuccess,
}) => {
  const [bucketId, setBucketId] = useState(bucketSummaries[0]?.id || '');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedBucket = bucketSummaries.find((b) => b.id === bucketId);
  const numericAmount = parseFloat(amount) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bucketId) {
      setError('Pilih pos anggaran sumber dana terlebih dahulu.');
      return;
    }

    if (numericAmount <= 0) {
      setError('Nominal pengeluaran harus lebih dari 0.');
      return;
    }

    setLoading(true);
    try {
      const { error: insertError } = await supabase.from('expenses').insert({
        user_id: userId,
        bucket_id: bucketId,
        title: title.trim(),
        amount: numericAmount,
        expense_date: expenseDate,
        notes: notes.trim(),
      });

      if (insertError) throw insertError;
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal mencatat pengeluaran.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-xl border border-slate-100">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-rose-50">
          <div className="flex items-center gap-2 text-rose-800 font-bold text-sm sm:text-base">
            <ArrowUpRight className="w-5 h-5 text-rose-600" />
            Catat Pengeluaran / Belanja
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl">
              {error}
            </div>
          )}

          {bucketSummaries.length === 0 ? (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm rounded-xl">
              Belum ada pos anggaran. Silakan buat pos anggaran terlebih dahulu di menu <strong>Atur Pos</strong> sebelum mencatat pengeluaran.
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Ambil dari Pos Anggaran</label>
              <select
                value={bucketId}
                onChange={(e) => setBucketId(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 outline-none bg-white"
                required
              >
                {bucketSummaries.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (Sisa: {formatRupiah(b.balance)})
                  </option>
                ))}
              </select>
              {selectedBucket && numericAmount > selectedBucket.balance && (
                <p className="text-xs text-amber-600 mt-1">
                  Perhatian: Nominal belanja melebihi sisa saldo pos {selectedBucket.name}.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Keperluan / Nama Belanja</label>
            <input
              type="text"
              required
              placeholder="Contoh: Belanja Sayur & Lauk, Bayar Listrik"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                inputMode="decimal"
                required
                min="1"
                step="any"
                placeholder="150000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Catatan (Opsional)</label>
            <input
              type="text"
              placeholder="Toko, rincian barang, dll..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-rose-500 outline-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || bucketSummaries.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition disabled:opacity-50 shadow-sm"
            >
              <ShoppingBag className="w-4 h-4" />
              {loading ? 'Menyimpan...' : 'Catat Pengeluaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
