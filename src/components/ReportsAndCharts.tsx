import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Trash2,
  CalendarRange,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Award,
} from 'lucide-react';
import { Bucket, Expense, Income, IncomeAllocation } from '../types/database';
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
  allocations?: IncomeAllocation[];
  periodStartDay: number;
  onViewReceipt: (path: string) => void;
  onEditIncome: (income: Income) => void;
  onDeleteIncome: (income: Income) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

type ReportScope = 'period' | 'year';

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const ReportsAndCharts: React.FC<ReportsAndChartsProps> = ({
  incomes,
  expenses,
  buckets,
  allocations = [],
  periodStartDay,
  onViewReceipt,
  onEditIncome,
  onDeleteIncome,
  onEditExpense,
  onDeleteExpense,
}) => {
  const [reportScope, setReportScope] = useState<ReportScope>('period');
  const [selectedPeriod, setSelectedPeriod] = useState(() =>
    getCurrentPayPeriodKey(periodStartDay)
  );
  const [selectedYear, setSelectedYear] = useState(() =>
    String(new Date().getFullYear())
  );
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    setSelectedPeriod(getCurrentPayPeriodKey(periodStartDay));
  }, [periodStartDay]);

  // Daftar tahun yang tersedia dari data transaksi + tahun berjalan
  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    incomes.forEach((i) => {
      if (i.date) years.add(i.date.slice(0, 4));
    });
    expenses.forEach((e) => {
      if (e.date) years.add(e.date.slice(0, 4));
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [incomes, expenses]);

  const periodRange = useMemo(
    () => getPayPeriodRange(selectedPeriod, periodStartDay),
    [selectedPeriod, periodStartDay]
  );

  // Rentang tanggal aktif (mengikuti mode Per Periode Gajian atau Rekap Tahunan)
  const activeRange = useMemo(() => {
    if (reportScope === 'year') {
      const startRange = getPayPeriodRange(`${selectedYear}-01`, periodStartDay);
      const endRange = getPayPeriodRange(`${selectedYear}-12`, periodStartDay);
      return {
        startDate: startRange.startDate,
        endDate: endRange.endDate,
        label: `Tahun ${selectedYear}`,
        subLabel: `Siklus Buku ${selectedYear} (${formatDateId(startRange.startDate)} – ${formatDateId(
          endRange.endDate
        )})`,
        fileSlug: `tahun-${selectedYear}`,
      };
    }
    return {
      startDate: periodRange.startDate,
      endDate: periodRange.endDate,
      label: `Periode ${periodRange.periodLabel}`,
      subLabel: `Siklus aktif: ${periodRange.rangeLabel} (Mulai tgl ${periodStartDay})`,
      fileSlug: selectedPeriod,
    };
  }, [reportScope, selectedYear, selectedPeriod, periodRange, periodStartDay]);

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
        (i) => i.date >= activeRange.startDate && i.date <= activeRange.endDate
      ),
    [incomes, activeRange]
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.date >= activeRange.startDate && e.date <= activeRange.endDate
      ),
    [expenses, activeRange]
  );

  const totalIncome = useMemo(
    () => filteredIncomes.reduce((acc, i) => acc + Number(i.amount || 0), 0),
    [filteredIncomes]
  );

  const totalExpense = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0),
    [filteredExpenses]
  );

  const netCashflow = totalIncome - totalExpense;
  const maxCashflow = Math.max(1, totalIncome, totalExpense);

  // Analisis Per Kategori / Pos Anggaran (Alokasi vs Realisasi & Status Over Budget)
  const categoryPerformance = useMemo(() => {
    const activeIncomeIds = new Set(filteredIncomes.map((i) => i.id));
    const activeAllocs = allocations.filter((a) => activeIncomeIds.has(a.income_id));

    const stats = buckets.map((b) => {
      const bucketAllocs = activeAllocs.filter((a) => a.bucket_id === b.id);
      const allocated =
        activeAllocs.length > 0
          ? bucketAllocs.reduce((sum, a) => sum + Number(a.amount || 0), 0)
          : Math.round((totalIncome * Number(b.percentage || 0)) / 100);

      const bucketExpenses = filteredExpenses.filter((e) => e.bucket_id === b.id);
      const spent = bucketExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const remaining = allocated - spent;

      const usagePct =
        allocated > 0
          ? Math.round((spent / allocated) * 100)
          : spent > 0
          ? 999
          : 0;

      const isOverBudget = spent > allocated;
      const isWarning = !isOverBudget && allocated > 0 && usagePct >= 80;

      return {
        id: b.id,
        name: b.name,
        percentage: b.percentage,
        allocated,
        spent,
        remaining,
        usagePct,
        txCount: bucketExpenses.length,
        isOverBudget,
        isWarning,
      };
    });

    // Urutkan dari pengeluaran terbesar ke terkecil
    return stats.sort((a, b) => b.spent - a.spent);
  }, [buckets, filteredIncomes, filteredExpenses, allocations, totalIncome]);

  const overBudgetCategories = useMemo(
    () => categoryPerformance.filter((c) => c.isOverBudget),
    [categoryPerformance]
  );

  const topSpendingCategory = useMemo(
    () => (categoryPerformance.length > 0 && categoryPerformance[0].spent > 0 ? categoryPerformance[0] : null),
    [categoryPerformance]
  );

  const largestExpenseTx = useMemo(() => {
    if (filteredExpenses.length === 0) return null;
    return [...filteredExpenses].sort((a, b) => Number(b.amount) - Number(a.amount))[0];
  }, [filteredExpenses]);

  // Data Rekap 12 Bulan (khusus mode Rekap Tahunan)
  const monthlyBreakdown = useMemo(() => {
    if (reportScope !== 'year') return [];
    const rows = Array.from({ length: 12 }, (_, idx) => {
      const mKey = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const range = getPayPeriodRange(mKey, periodStartDay);
      const inc = incomes
        .filter((i) => i.date >= range.startDate && i.date <= range.endDate)
        .reduce((s, i) => s + Number(i.amount || 0), 0);
      const exp = expenses
        .filter((e) => e.date >= range.startDate && e.date <= range.endDate)
        .reduce((s, e) => s + Number(e.amount || 0), 0);

      return {
        monthIndex: idx,
        monthName: MONTH_SHORT_ID[idx],
        rangeLabel: range.rangeLabel,
        income: inc,
        expense: exp,
        net: inc - exp,
      };
    });

    const maxMonthVal = Math.max(1, ...rows.map((r) => Math.max(r.income, r.expense)));
    return rows.map((r) => ({
      ...r,
      incPct: Math.round((r.income / maxMonthVal) * 100),
      expPct: Math.round((r.expense / maxMonthVal) * 100),
    }));
  }, [reportScope, selectedYear, periodStartDay, incomes, expenses]);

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
      await exportTransactionsToCsv(exportRows, `rekap-kaskeluarga-${activeRange.fileSlug}.csv`);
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
      await exportTransactionsToPdfPrint(exportRows, activeRange.subLabel);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kontrol Filter: Per Periode Gajian vs Rekap Tahunan */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setReportScope('period')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  reportScope === 'period'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Periode Gajian
              </button>
              <button
                type="button"
                onClick={() => setReportScope('year')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  reportScope === 'year'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap Tahunan
              </button>
            </div>

            {reportScope === 'period' ? (
              <input
                type="month"
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800"
              />
            ) : (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Tahun {yr}
                  </option>
                ))}
              </select>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-emerald-700">
            <CalendarRange className="h-3.5 w-3.5" />
            <span>{activeRange.subLabel}</span>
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

      {/* Ringkasan Insight: Over Budget, Pos Terboros, & Transaksi Terbesar */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Kartu Status Over Budget */}
        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            overBudgetCategories.length > 0
              ? 'border-rose-200 bg-rose-50/70'
              : 'border-emerald-200 bg-emerald-50/60'
          }`}
        >
          <div className="flex items-center gap-2">
            {overBudgetCategories.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Status Anggaran
            </span>
          </div>
          {overBudgetCategories.length > 0 ? (
            <div className="mt-2">
              <p className="text-sm font-extrabold text-rose-700">
                {overBudgetCategories.length} Pos Over Budget
              </p>
              <p className="mt-0.5 text-xs text-rose-600">
                {overBudgetCategories
                  .map((c) => `${c.name} (+${formatRupiah(Math.abs(c.remaining))})`)
                  .join(', ')}
              </p>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-sm font-extrabold text-emerald-700">Semua Pos Aman</p>
              <p className="mt-0.5 text-xs text-emerald-600">
                Tidak ada pengeluaran yang melebihi batas alokasi.
              </p>
            </div>
          )}
        </div>

        {/* Kartu Pos Pengeluaran Terbanyak */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-amber-600" />
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Pos Pengeluaran Terbanyak
            </span>
          </div>
          {topSpendingCategory ? (
            <div className="mt-2">
              <p className="truncate text-sm font-extrabold text-slate-900">
                {topSpendingCategory.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Total <strong className="text-rose-600">{formatRupiah(topSpendingCategory.spent)}</strong>{' '}
                ({topSpendingCategory.txCount} transaksi • {topSpendingCategory.usagePct}% dari jatah)
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">Belum ada data pengeluaran.</p>
          )}
        </div>

        {/* Kartu Transaksi Pengeluaran Terbesar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-indigo-600" />
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Belanja Tunggal Terbesar
            </span>
          </div>
          {largestExpenseTx ? (
            <div className="mt-2">
              <p className="truncate text-sm font-extrabold text-slate-900">
                {largestExpenseTx.description}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                <strong className="text-rose-600">{formatRupiah(Number(largestExpenseTx.amount))}</strong>{' '}
                • {bucketMap[largestExpenseTx.bucket_id] || 'Umum'} ({formatDateId(largestExpenseTx.date)})
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">Belum ada data pengeluaran.</p>
          )}
        </div>
      </div>

      {/* Grafik Arus Kas */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-800">
            Ringkasan Arus Kas {activeRange.label}
          </h3>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              netCashflow >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            Selisih Bersih: {netCashflow >= 0 ? '+' : ''}
            {formatRupiah(netCashflow)}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs font-medium">
              <span className="text-emerald-700">Total Pemasukan</span>
              <span className="font-bold text-emerald-700">{formatRupiah(totalIncome)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.round((totalIncome / maxCashflow) * 100)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium">
              <span className="text-rose-700">Total Pengeluaran</span>
              <span className="font-bold text-rose-700">{formatRupiah(totalExpense)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-rose-500 transition-all"
                style={{ width: `${Math.round((totalExpense / maxCashflow) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tren 12 Bulan (Tampil Otomatis saat Mode Rekap Tahunan Dipilih) */}
      {reportScope === 'year' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800">
              Rekap Bulanan Tahun {selectedYear} (12 Siklus)
            </h3>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Masuk
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Keluar
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {monthlyBreakdown.map((m) => (
              <div
                key={m.monthIndex}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-3"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-800">
                      {m.monthName} {selectedYear}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-400">({m.rangeLabel})</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="text-emerald-700">+{formatRupiah(m.income)}</span>
                    <span className="text-rose-600">-{formatRupiah(m.expense)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        m.net >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      Sisa {formatRupiah(m.net)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${m.incPct}%` }}
                    />
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${m.expPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Evaluasi & Peringkat Pengeluaran per Kategori / Pos Anggaran */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Evaluasi Anggaran per Kategori ({activeRange.label})
            </h3>
            <p className="text-xs text-slate-500">
              Diurutkan dari kategori dengan pengeluaran terbesar beserta status batas anggaran.
            </p>
          </div>
        </div>

        {categoryPerformance.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada pos anggaran yang diatur.</p>
        ) : (
          <div className="space-y-3.5">
            {categoryPerformance.map((cat, idx) => {
              const barPct = Math.min(100, cat.usagePct);
              return (
                <div
                  key={cat.id}
                  className={`rounded-xl border p-3.5 ${
                    cat.isOverBudget
                      ? 'border-rose-200 bg-rose-50/40'
                      : cat.isWarning
                      ? 'border-amber-200 bg-amber-50/40'
                      : 'border-slate-100 bg-slate-50/50'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700">
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-slate-800">{cat.name}</span>
                      {cat.isOverBudget ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          OVER BUDGET ({cat.usagePct > 500 ? '>500%' : `${cat.usagePct}%`})
                        </span>
                      ) : cat.isWarning ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                          Hampir Habis ({cat.usagePct}%)
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          Aman ({cat.usagePct}%)
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-xs font-extrabold ${
                        cat.remaining < 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {cat.remaining < 0
                        ? `Lebih ${formatRupiah(Math.abs(cat.remaining))}`
                        : `Sisa ${formatRupiah(cat.remaining)}`}
                    </span>
                  </div>

                  <div className="mb-1.5 flex justify-between text-xs text-slate-600">
                    <span>
                      Terpakai: <strong>{formatRupiah(cat.spent)}</strong> ({cat.txCount} transaksi)
                    </span>
                    <span>
                      Jatah Alokasi: <strong>{formatRupiah(cat.allocated)}</strong>
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cat.isOverBudget
                          ? 'bg-rose-600'
                          : cat.isWarning
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabel Riwayat Transaksi + Edit / Hapus */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-800">
            Riwayat Transaksi {activeRange.label} ({combinedRows.length})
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
                    Tidak ada transaksi pada {activeRange.subLabel}.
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
