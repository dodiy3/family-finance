import React, { useState, useEffect } from 'react';
import { X, Loader2, ArrowUpRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Bucket } from '../types/database';
import { uploadReceiptFile } from '../utils/receiptStorage';
import { ReceiptField } from './ReceiptField';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  userId: string;
  buckets: Bucket[];
  onSuccess: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  familyId,
  userId,
  buckets,
  onSuccess,
}) => {
  const [amount, setAmount] = useState('');
  const [bucketId, setBucketId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (buckets.length > 0 && !bucketId) {
      setBucketId(buckets[0].id);
    }
  }, [buckets, bucketId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0 || !bucketId || !description.trim()) return;

    setLoading(true);
    try {
      let receiptPath: string | null = null;
      if (receiptFile) {
        receiptPath = await uploadReceiptFile(receiptFile, familyId, 'expense');
      }

      const { error } = await supabase.from('expenses').insert({
        family_id: familyId,
        user_id: userId,
        bucket_id: bucketId,
        amount: Number(amount),
        description: description.trim(),
        date,
        receipt_url: receiptPath,
      });

      if (error) throw error;

      setAmount('');
      setDescription('');
      setReceiptFile(null);
      onSuccess();
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan pengeluaran: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-rose-100 p-2 text-rose-600">
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-800">Catat Pengeluaran</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Pos Anggaran</label>
            <select
              required
              value={bucketId}
              onChange={(e) => setBucketId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
            >
              {buckets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.percentage}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nominal (Rp)</label>
            <input
              type="number"
              required
              min={1}
              placeholder="Contoh: 150000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Keterangan Belanja</label>
            <input
              type="text"
              required
              placeholder="Contoh: Belanja Mingguan, Listrik, Susu Anak"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Tanggal</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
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
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
