import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Trash2,
  CalendarRange,
} from 'lucide-react';
import { Bucket, Expense, Income } from '../types/database';
import {
  formatDateId,
  formatRupiah,
  getCurrentPayPeriodKey,
  getPayPeriodRange,
} from '../utils/format';
import {
  ExportTransactionRow,
  exportTransactionsToCsv,
  exportTransactionsToPdfPrint,
} from '../utils/exportReports';

interface ReportsAndChartsProps {
  incomes: Income[];
  expenses: Expense[];
  buckets: Bucket[];
  periodStartDay: number;
  onViewReceipt: (path: string) => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (income: Income) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

export const ReportsAndCharts: React.FC<ReportsAndChartsProps> = ({
  incomes,
  expenses,
  buckets,
  periodStartDay,
  onViewReceipt,
  onEditIncome,
  onDeleteIncome,
  onEditExpense,
  onDeleteExpense,
}) => {
  const [selectedPeriod, setSelectedPeriod] = useState(() =>
    getCurrentPayPeriodKey(periodStartDay)
  );
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    setSelectedPeriod(getCurrentPayPeriodKey(periodStartDay));
  }, [periodStartDay]);

  const periodRange = useMemo(
    () => getPayPeriodRange(selectedPeriod, periodStartDay),
    [selectedPeriod, periodStartDay]
  );

  const bucketMap = useMemo(() => {
    const map: Record<string, string> = {};
    buckets.forEach((b) => {
      map[b.id] = b.name;
    });
    return map;
  }, [buckets]);

  const filteredIncomes = useMemo(
    () =>
      incomes.filter(
        (i) => i.date >= periodRange.startDate && i.date <= periodRange.endDate
      ),
    [incomes, periodRange]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.date >= periodRange.startDate && e.date <= periodRange.endDate
      ),
    [expenses, periodRange]
  );

  const periodIncomeTotal = useMemo(
    () => filteredIncomes.reduce((acc, i) => acc + Number(i.amount || 0), 0),
    [filteredIncomes]
  );

  const periodExpenseTotal = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0),
    [filteredExpenses]
  );

  const maxCashflow = Math.max(1, periodIncomeTotal, periodExpenseTotal);

  const combinedRows = useMemo(() => {
    const incRows = filteredIncomes.map((i) => {
      const modeBadge =
        i.allocation_mode === 'single' && i.target_bucket_id
          ? `100% -> ${bucketMap[i.target_bucket_id] || 'Pos Pilihan'}`
          : i.allocation_mode === 'custom'
          ? 'Alokasi Custom'
          : 'Bagi Persen';
      const descText = i.notes ? `${i.notes} (${modeBadge})` : modeBadge;

      return {
        id: i.id,
        date: i.date,
        type: 'Pemasukan' as const,
        categoryOrSource: i.source,
        description: descText,
        amount: Number(i.amount),
        receipt_url: i.receipt_url,
        rawIncome: i,
        rawExpense: null as Expense | null,
      };
    });

    const expRows = filteredExpenses.map((e) => ({
      id: e.id,
      date: e.date,
      type: 'Pengeluaran' as const,
      categoryOrSource: bucketMap[e.bucket_id] || 'Umum',
      description: e.description,
      amount: Number(e.amount),
      receipt_url: e.receipt_url,
      rawIncome: null as Income | null,
      rawExpense: e,
    }));

    return [...incRows, ...expRows].sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredIncomes, filteredExpenses, bucketMap]);

  const expenseByBucket = useMemo(() => {
    const totals: Record<string, number> = {};
    filteredExpenses.forEach((e) => {
      const name = bucketMap[e.bucket_id] || 'Umum';
      totals[name] = (totals[name] || 0) + Number(e.amount);
    });
    const maxVal = Math.max(1, ...Object.values(totals));
    return Object.entries(totals).map(([name, total]) => ({
      name,
      total,
      pct: Math.round((total / maxVal) * 100),
    }));
  }, [filteredExpenses, bucketMap]);

  const handleExportCsv = async () => {
    setExporting('csv');
    try {
      const exportRows: ExportTransactionRow[] = combinedRows.map((r) => ({
        id: r.id,
        date: r.date,
        type: r.type,
        categoryOrSource: r.categoryOrSource,
        description: r.description,
        amount: r.amount,
        receipt_url: r.receipt_url,
      }));
      await exportTransactionsToCsv(exportRows, `rekap-kaskeluarga-${selectedPeriod}.csv`);
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const exportRows: ExportTransactionRow[] = combinedRows.map((r) => ({
        id: r.id,
        date: r.date,
        type: r.type,
        categoryOrSource: r.categoryOrSource,
        description: r.description,
        amount: r.amount,
        receipt_url: r.receipt_url,
      }));
      await exportTransactionsToPdfPrint(
        exportRows,
        `${periodRange.periodLabel} (${periodRange.rangeLabel})`
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-600">Periode Gajian:</label>
            <input
              type="month"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800"
            />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-emerald-700">
            <CalendarRange className="h-3.5 w-3.5" />
            <span>
              Siklus aktif: <strong>{periodRange.rangeLabel}</strong> (Mulai tgl {periodStartDay})
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting !== null || combinedRows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            {exporting === 'csv' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            Unduh Excel (CSV)
          </button>

          <button
            type="button"
            disabled={exporting !== null || combinedRows.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Printer className="h-4 w-4" />
            )}
            Cetak / PDF + Nota
          </button>
        </div>
      </div>

      {/* Grafik Arus Kas Periode Ini */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-slate-800">
          Grafik Arus Kas Periode {periodRange.periodLabel}
        </h3>
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs font-medium">
              <span className="text-emerald-700">Total Pemasukan</span>
              <span className="font-bold text-emerald-700">{formatRupiah(periodIncomeTotal)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.round((periodIncomeTotal / maxCashflow) * 100)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium">
              <span className="text-rose-700">Total Pengeluaran</span>
              <span className="font-bold text-rose-700">{formatRupiah(periodExpenseTotal)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-rose-500 transition-all"
                style={{ width: `${Math.round((periodExpenseTotal / maxCashflow) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Grafik Pengeluaran per Pos Anggaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-slate-800">Grafik Pengeluaran per Pos Anggaran</h3>
        {expenseByBucket.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada pengeluaran pada periode ini.</p>
        ) : (
          <div className="space-y-3">
            {expenseByBucket.map((item) => (
              <div key={item.name}>
                <div className="mb-1 flex justify-between text-xs font-medium">
                  <span className="text-slate-700">{item.name}</span>
                  <span className="font-semibold text-slate-900">{formatRupiah(item.total)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabel Riwayat Transaksi + Edit / Hapus */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-800">
            Riwayat Transaksi ({combinedRows.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Sumber / Pos</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-4 py-3 text-center">Nota</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {combinedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada transaksi pada periode {periodRange.rangeLabel}.
                  </td>
                </tr>
              ) : (
                combinedRows.map((row) => (
                  <tr key={`${row.type}-${row.id}`} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatDateId(row.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      <span
                        className={`mr-2 inline-block h-2 w-2 rounded-full ${
                          row.type === 'Pemasukan' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      {row.categoryOrSource}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.description}</td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                        row.type === 'Pemasukan' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {row.type === 'Pemasukan' ? '+' : '-'}
                      {formatRupiah(row.amount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {row.receipt_url ? (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(row.receipt_url!)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                          Nota
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit transaksi"
                          onClick={() =>
                            row.rawIncome
                              ? onEditIncome(row.rawIncome)
                              : row.rawExpense && onEditExpense(row.rawExpense)
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Hapus transaksi"
                          onClick={() =>
                            row.rawIncome
                              ? onDeleteIncome(row.rawIncome)
                              : row.rawExpense && onDeleteExpense(row.rawExpense)
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
