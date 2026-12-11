import React, { useState, useEffect, useMemo } from 'react';
import { X, Loader2, ArrowDownLeft, CheckCircle2, PieChart, Target, Sliders } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { AllocationMode, Bucket, Income, IncomeAllocation } from '../types/database';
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
  existingAllocations?: IncomeAllocation[];
  onSuccess: () => void;
}

export const IncomeModal: React.FC<IncomeModalProps> = ({
  isOpen,
  onClose,
  familyId,
  userId,
  buckets,
  editingIncome,
  existingAllocations = [],
  onSuccess,
}) => {
  const [amountDisplay, setAmountDisplay] = useState('');
  const [source, setSource] = useState('');
  const [date, setDate] = useState(getTodayLocalDate);
  const [notes, setNotes] = useState('');
  const [allocationMode, setAllocationMode] = useState<AllocationMode>('auto');
  const [targetBucketId, setTargetBucketId] = useState('');
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const defaultBucket = buckets[0]?.id || '';

    if (editingIncome) {
      setAmountDisplay(formatThousandInput(String(Math.round(Number(editingIncome.amount || 0)))));
      setSource(editingIncome.source || '');
      setDate(editingIncome.date || getTodayLocalDate());
      setNotes(editingIncome.notes || '');
      const mode = (editingIncome.allocation_mode as AllocationMode) || 'auto';
      setAllocationMode(mode);
      setTargetBucketId(editingIncome.target_bucket_id || defaultBucket);

      const initialCustom: Record<string, string> = {};
      buckets.forEach((b) => {
        const found = existingAllocations.find((a) => a.bucket_id === b.id);
        initialCustom[b.id] = found && Number(found.amount) > 0
          ? formatThousandInput(String(Math.round(Number(found.amount))))
          : '';
      });
      setCustomInputs(initialCustom);

      setExistingReceiptPath(editingIncome.receipt_url || null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    } else {
      setAmountDisplay('');
      setSource('');
      setDate(getTodayLocalDate());
      setNotes('');
      setAllocationMode('auto');
      setTargetBucketId(defaultBucket);
      const emptyCustom: Record<string, string> = {};
      buckets.forEach((b) => {
        emptyCustom[b.id] = '';
      });
      setCustomInputs(emptyCustom);
      setExistingReceiptPath(null);
      setRemoveExistingReceipt(false);
      setReceiptFile(null);
    }
  }, [isOpen, editingIncome, buckets, existingAllocations]);

  const numericAmount = parseThousandInput(amountDisplay);
  const isEditMode = Boolean(editingIncome);

  // Hitung rincian pembagian sesuai mode terpilih
  const computedAllocations = useMemo(() => {
    if (buckets.length === 0 || numericAmount <= 0) {
      return buckets.map((b) => ({ bucket_id: b.id, name: b.name, percentage: b.percentage, amount: 0 }));
    }

    if (allocationMode === 'single') {
      const chosenId = targetBucketId || buckets[0]?.id;
      return buckets.map((b) => ({
        bucket_id: b.id,
        name: b.name,
        percentage: b.percentage,
        amount: b.id === chosenId ? numericAmount : 0,
      }));
    }

    if (allocationMode === 'custom') {
      return buckets.map((b) => ({
        bucket_id: b.id,
        name: b.name,
        percentage: b.percentage,
        amount: parseThousandInput(customInputs[b.id] || ''),
      }));
    }

    // Mode 'auto' (sesuai persentase pos)
    return buckets.map((b) => ({
      bucket_id: b.id,
      name: b.name,
      percentage: b.percentage,
      amount: Math.round((numericAmount * Number(b.percentage || 0)) / 100),
    }));
  }, [buckets, numericAmount, allocationMode, targetBucketId, customInputs]);

  const customAllocatedTotal = useMemo(
    () => computedAllocations.reduce((sum, item) => sum + item.amount, 0),
    [computedAllocations]
  );

  const customDiff = numericAmount - customAllocatedTotal;
  const isCustomMismatch = allocationMode === 'custom' && numericAmount > 0 && customDiff !== 0;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !source.trim() || isCustomMismatch) return;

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

      const customPayload = computedAllocations
        .filter((item) => item.amount > 0)
        .map((item) => ({
          bucket_id: item.bucket_id,
          amount: item.amount,
        }));

      if (isEditMode && editingIncome) {
        const { error } = await supabase.rpc('update_income_with_allocation', {
          p_income_id: editingIncome.id,
          p_amount: numericAmount,
          p_source: source.trim(),
          p_date: date,
          p_notes: notes.trim() || null,
          p_receipt_url: finalReceiptPath,
          p_allocation_mode: allocationMode,
          p_target_bucket_id: allocationMode === 'single' ? (targetBucketId || buckets[0]?.id || null) : null,
          p_custom_allocations: customPayload,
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
          p_allocation_mode: allocationMode,
          p_target_bucket_id: allocationMode === 'single' ? (targetBucketId || buckets[0]?.id || null) : null,
          p_custom_allocations: customPayload,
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
              {isEditMode ? 'Edit Pemasukan' : 'Catat Pemasukan'}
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
              placeholder="Contoh: Gaji bulanan, BSU, Bonus, Freelance"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          </div>

          {/* Pilihan Mode Alokasi Pemasukan */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Mode Alokasi Dana
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setAllocationMode('auto')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[11px] font-semibold transition ${
                  allocationMode === 'auto'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <PieChart className="h-3.5 w-3.5" />
                <span>Bagi Persen</span>
              </button>

              <button
                type="button"
                onClick={() => setAllocationMode('single')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[11px] font-semibold transition ${
                  allocationMode === 'single'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>1 Pos (100%)</span>
              </button>

              <button
                type="button"
                onClick={() => setAllocationMode('custom')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[11px] font-semibold transition ${
                  allocationMode === 'custom'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>Atur Manual</span>
              </button>
            </div>
          </div>

          {/* Panel Detail Sesuai Mode */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            {buckets.length === 0 ? (
              <p className="text-xs text-rose-500">
                Belum ada pos anggaran. Buat pos anggaran terlebih dahulu di menu Atur Pos.
              </p>
            ) : allocationMode === 'auto' ? (
              <>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Pembagian Otomatis Sesuai Persentase Pos
                </p>
                <div className="space-y-1.5">
                  {computedAllocations.map((item) => (
                    <div key={item.bucket_id} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        {item.name} <span className="text-slate-400">({item.percentage}%)</span>
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {formatRupiah(item.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : allocationMode === 'single' ? (
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Masukkan 100% Dana ke Satu Pos Tujuan
                </p>
                <select
                  value={targetBucketId}
                  onChange={(e) => setTargetBucketId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  {buckets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (Porsi standar {b.percentage}%)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  Seluruh nominal <strong>{formatRupiah(numericAmount)}</strong> akan masuk penuh ke pos pilihan tanpa dibagi ke pos lain.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Isi Nominal Manual per Pos
                  </p>
                  <span
                    className={`text-[11px] font-bold ${
                      isCustomMismatch ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {customDiff === 0
                      ? 'Pas 100%'
                      : customDiff > 0
                      ? `Kurang ${formatRupiah(customDiff)}`
                      : `Lebih ${formatRupiah(Math.abs(customDiff))}`}
                  </span>
                </div>

                <div className="space-y-2">
                  {buckets.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-slate-700">{b.name}</span>
                      <div className="relative w-36 shrink-0">
                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={customInputs[b.id] || ''}
                          onChange={(e) =>
                            setCustomInputs((prev) => ({
                              ...prev,
                              [b.id]: formatThousandInput(e.target.value),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-2.5 text-right text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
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
              disabled={loading || numericAmount <= 0 || isCustomMismatch}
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
