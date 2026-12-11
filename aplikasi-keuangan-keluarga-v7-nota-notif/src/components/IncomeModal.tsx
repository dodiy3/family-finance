import React, { useState } from 'react';
import { X, Loader2, ArrowDownLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadReceiptFile } from '../utils/receiptStorage';
import { ReceiptField } from './ReceiptField';

interface IncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  userId: string;
  onSuccess: () => void;
}

export const IncomeModal: React.FC<IncomeModalProps> = ({
  isOpen,
  onClose,
  familyId,
  userId,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0 || !source.trim()) return;

    setLoading(true);
    try {
      let receiptPath: string | null = null;
      if (receiptFile) {
        receiptPath = await uploadReceiptFile(receiptFile, familyId, 'income');
      }

      const { error } = await supabase.rpc('add_income_with_allocation', {
        p_family_id: familyId,
        p_user_id: userId,
        p_amount: Number(amount),
        p_source: source.trim(),
        p_date: date,
        p_notes: notes.trim() || null,
        p_receipt_url: receiptPath,
      });

      if (error) throw error;

      setAmount('');
      setSource('');
      setNotes('');
      setReceiptFile(null);
      onSuccess();
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan pemasukan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-emerald-100 p-2 text-emerald-600">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-800">Catat Pemasukan</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nominal (Rp)</label>
            <input
              type="number"
              required
              min={1}
              placeholder="Contoh: 5000000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Sumber Pemasukan</label>
            <input
              type="text"
              required
              placeholder="Contoh: Gaji Suami, Bonus, Usaha"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Tanggal</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Catatan <span className="text-xs font-normal text-slate-400">(Opsional)</span>
            </label>
            <input
              type="text"
              placeholder="Keterangan tambahan..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <ReceiptField file={receiptFile} onChange={setReceiptFile} />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Pemasukan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
