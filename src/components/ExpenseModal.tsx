import React, { useState, useEffect } from 'react';
import { X, Loader2, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Bucket, Expense } from '../types/database';
import { formatThousandInput, getTodayLocalDate, parseThousandInput } from '../utils/format';
import { deleteReceiptFile, uploadReceiptFile } from '../utils/receiptStorage';
import { ReceiptField } from './ReceiptField';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  userId: string;
  buckets: Bucket[];
  editingExpense?: Expense | null;
  onSuccess: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  familyId,
  userId,
  buckets,
  editingExpense,
  onSuccess,
}) => {
  const [amountDisplay, setAmountDisplay] = useState('');
  const [bucketId, setBucketId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayLocalDate);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExpense) {
      setAmountDisplay(formatThousandInput(String(Math.round(Number(editingExpense.amount || 0)))));
      setBucketId(editingExpense.bucket_id || (buckets[0]?.id ?? ''));
      setDescription(editingExpense.description || '');
      setDate(editingExpense.date || getTodayLocalDate());
      setExistingReceiptPath(editingExpense.receipt_url || null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    } else {
      setAmountDisplay('');
      setBucketId(buckets[0]?.id ?? '');
      setDescription('');
      setDate(getTodayLocalDate());
      setExistingReceiptPath(null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    }
  }, [isOpen, editingExpense, buckets]);

  if (!isOpen) return null;

  const numericAmount = parseThousandInput(amountDisplay);
  const isEditMode = Boolean(editingExpense);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !bucketId || !description.trim()) return;

    setLoading(true);
    try {
      let finalReceiptPath: string | null = existingReceiptPath;

      if (receiptFile) {
        finalReceiptPath = await uploadReceiptFile(receiptFile, familyId, 'expense');
        if (existingReceiptPath) {
          await deleteReceiptFile(existingReceiptPath);
        }
      } else if (removeExistingReceipt && existingReceiptPath) {
        await deleteReceiptFile(existingReceiptPath);
        finalReceiptPath = null;
      }

      if (isEditMode && editingExpense) {
        const { error } = await supabase
          .from('expenses')
          .update({
            bucket_id: bucketId,
            amount: numericAmount,
            description: description.trim(),
            date,
            receipt_url: finalReceiptPath,
          })
          .eq('id', editingExpense.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('expenses').insert({
          family_id: familyId,
          user_id: userId,
          bucket_id: bucketId,
          amount: numericAmount,
          description: description.trim(),
          date,
          receipt_url: finalReceiptPath,
        });
        if (error) throw error;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan pengeluaran: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-rose-100 p-2 text-rose-600">
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-800">
              {isEditMode ? 'Edit Pengeluaran' : 'Catat Pengeluaran'}
            </h2>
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
              {buckets.length === 0 ? (
                <option value="">Belum ada pos anggaran</option>
              ) : (
                buckets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.percentage}%)
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Nominal (Rp)</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="0"
                value={amountDisplay}
                onChange={(e) => setAmountDisplay(formatThousandInput(e.target.value))}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm font-semibold text-slate-900 focus:border-rose-500 focus:outline-none"
              />
            </div>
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

          <ReceiptField
            file={receiptFile}
            onChange={setReceiptFile}
            existingReceiptPath={!removeExistingReceipt ? existingReceiptPath : null}
            onRemoveExisting={() => setRemoveExistingReceipt(true)}
          />

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={loading || numericAmount <= 0 || !bucketId}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {isEditMode ? 'Simpan Perubahan' : 'Simpan Pengeluaran'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-center text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
