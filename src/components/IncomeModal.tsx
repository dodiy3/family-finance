import React, { useState, useEffect } from 'react';
import { X, Loader2, ArrowDownLeft, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Bucket, Income } from '../types/database';
import {
  formatRupiah,
  formatThousandInput,
  getTodayLocalDate,
  parseThousandInput,
} from '../utils/format';
import { deleteReceiptFile, uploadReceiptFile } from '../utils/receiptStorage';
import { ReceiptField } from './ReceiptField';

interface IncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyId: string;
  userId: string;
  buckets: Bucket[];
  editingIncome?: Income | null;
  onSuccess: () => void;
}

export const IncomeModal: React.FC<IncomeModalProps> = ({
  isOpen,
  onClose,
  familyId,
  userId,
  buckets,
  editingIncome,
  onSuccess,
}) => {
  const [amountDisplay, setAmountDisplay] = useState('');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(getTodayLocalDate);
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingIncome) {
      setAmountDisplay(formatThousandInput(String(Math.round(Number(editingIncome.amount || 0)))));
      setSource(editingIncome.source || '');
      setDate(editingIncome.date || getTodayLocalDate());
      setNotes(editingIncome.notes || '');
      setExistingReceiptPath(editingIncome.receipt_url || null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    } else {
      setAmountDisplay('');
      setSource('');
      setDate(getTodayLocalDate());
      setNotes('');
      setExistingReceiptPath(null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    }
  }, [isOpen, editingIncome]);

  if (!isOpen) return null;

  const numericAmount = parseThousandInput(amountDisplay);
  const isEditMode = Boolean(editingIncome);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !source.trim()) return;

    setLoading(true);
    try {
      let finalReceiptPath: string | null = existingReceiptPath;

      if (receiptFile) {
        finalReceiptPath = await uploadReceiptFile(receiptFile, familyId, 'income');
        if (existingReceiptPath) {
          await deleteReceiptFile(existingReceiptPath);
        }
      } else if (removeExistingReceipt && existingReceiptPath) {
        await deleteReceiptFile(existingReceiptPath);
        finalReceiptPath = null;
      }

      if (isEditMode && editingIncome) {
        const { error } = await supabase.rpc('update_income_with_allocation', {
          p_income_id: editingIncome.id,
          p_amount: numericAmount,
          p_source: source.trim(),
          p_date: date,
          p_notes: notes.trim() || null,
          p_receipt_url: finalReceiptPath,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.rpc('add_income_with_allocation', {
          p_family_id: familyId,
          p_user_id: userId,
          p_amount: numericAmount,
          p_source: source.trim(),
          p_date: date,
          p_notes: notes.trim() || null,
          p_receipt_url: finalReceiptPath,
        });
        if (error) throw error;
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan pemasukan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-emerald-100 p-2 text-emerald-600">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-800">
              {isEditMode ? 'Edit Pemasukan' : 'Catat Pemasukan & Bagi Otomatis'}
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Sumber Pemasukan</label>
            <input
              type="text"
              required
              placeholder="Contoh: Gaji bulanan, Bonus, Usaha"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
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
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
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

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Simulasi Pembagian Dana Otomatis
            </p>
            {buckets.length === 0 ? (
              <p className="text-xs text-rose-500">
                Belum ada pos anggaran. Buat pos anggaran terlebih dahulu di menu Atur Pos.
              </p>
            ) : (
              <div className="space-y-1.5">
                {buckets.map((b) => {
                  const share = Math.round((numericAmount * Number(b.percentage || 0)) / 100);
                  return (
                    <div key={b.id} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        {b.name} <span className="text-slate-400">({b.percentage}%)</span>
                      </span>
                      <span className="font-semibold text-emerald-700">{formatRupiah(share)}</span>
                    </div>
                  );
                })}
              </div>
            )}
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

          <ReceiptField
            file={receiptFile}
            onChange={setReceiptFile}
            existingReceiptPath={!removeExistingReceipt ? existingReceiptPath : null}
            onRemoveExisting={() => setRemoveExistingReceipt(true)}
          />

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={loading || numericAmount <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {isEditMode ? 'Simpan Perubahan' : 'Simpan & Alokasikan'}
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
