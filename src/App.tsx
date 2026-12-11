import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Palette,
  Settings,
  Wallet,
  Image as ImageIcon,
  PieChart,
  Pencil,
  Trash2,
  CalendarRange,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { APP_THEMES, ThemeId } from './lib/theme';
import { Bucket, Expense, Family, Income } from './types/database';
import {
  formatDateId,
  formatRupiah,
  getCurrentPayPeriodKey,
  getPayPeriodRange,
} from './utils/format';
import { deleteReceiptFile } from './utils/receiptStorage';
import { AuthForm } from './components/AuthForm';
import { IncomeModal } from './components/IncomeModal';
import { ExpenseModal } from './components/ExpenseModal';
import { ReceiptViewerModal } from './components/ReceiptViewerModal';
import { ReportsAndCharts } from './components/ReportsAndCharts';
import { BucketSettings } from './components/BucketSettings';
import { ThemeModal } from './components/ThemeModal';
import {
  NotificationBannerStack,
  NotificationToggleButton,
  useTransactionNotifications,
} from './hooks/useTransactionNotifications';

type Tab = 'dashboard' | 'reports' | 'settings';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [family, setFamily] = useState<Family | null>(null);
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  const [themeId, setThemeId] = useState<ThemeId>(
    () => (localStorage.getItem('app_theme') as ThemeId) || 'emerald'
  );
  const [isIncomeOpen, setIsIncomeOpen] = useState(false);
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [activeReceiptPath, setActiveReceiptPath] = useState<string | null>(null);

  const theme = APP_THEMES[themeId] || APP_THEMES.emerald;
  const periodStartDay = family?.period_start_day || 25;

  const [dashboardPeriod, setDashboardPeriod] = useState(() =>
    getCurrentPayPeriodKey(25)
  );

  useEffect(() => {
    setDashboardPeriod(getCurrentPayPeriodKey(periodStartDay));
  }, [periodStartDay]);

  const activePeriodRange = useMemo(
    () => getPayPeriodRange(dashboardPeriod, periodStartDay),
    [dashboardPeriod, periodStartDay]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingAuth(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const fetchFamilyData = useCallback(async () => {
    if (!session?.user?.id) return;

    const { data: member } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (!member?.family_id) return;

    const [famRes, bucketRes, incRes, expRes] = await Promise.all([
      supabase.from('families').select('*').eq('id', member.family_id).single(),
      supabase.from('buckets').select('*').eq('family_id', member.family_id).order('created_at'),
      supabase
        .from('incomes')
        .select('*')
        .eq('family_id', member.family_id)
        .order('date', { ascending: false }),
      supabase
        .from('expenses')
        .select('*')
        .eq('family_id', member.family_id)
        .order('date', { ascending: false }),
    ]);

    if (famRes.data) setFamily(famRes.data);
    if (bucketRes.data) setBuckets(bucketRes.data);
    if (incRes.data) setIncomes(incRes.data);
    if (expRes.data) setExpenses(expRes.data);
  }, [session?.user?.id]);

  useEffect(() => {
    fetchFamilyData();
  }, [fetchFamilyData]);

  const { toasts, dismissToast, permission, requestBrowserPermission } =
    useTransactionNotifications(family?.id, fetchFamilyData);

  const handleSelectTheme = (id: ThemeId) => {
    setThemeId(id);
    localStorage.setItem('app_theme', id);
  };

  // Transaksi dalam periode gajian aktif (misal: 25 Nov - 24 Des)
  const periodIncomes = useMemo(
    () =>
      incomes.filter(
        (i) => i.date >= activePeriodRange.startDate && i.date <= activePeriodRange.endDate
      ),
    [incomes, activePeriodRange]
  );

  const periodExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.date >= activePeriodRange.startDate && e.date <= activePeriodRange.endDate
      ),
    [expenses, activePeriodRange]
  );

  const periodIncomeTotal = periodIncomes.reduce((acc, i) => acc + Number(i.amount || 0), 0);
  const periodExpenseTotal = periodExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const periodBalance = periodIncomeTotal - periodExpenseTotal;

  const bucketStats = useMemo(() => {
    return buckets.map((b) => {
      const allocated = Math.round((periodIncomeTotal * Number(b.percentage || 0)) / 100);
      const spent = periodExpenses
        .filter((e) => e.bucket_id === b.id)
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const remaining = allocated - spent;
      const usedPct = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
      return {
        ...b,
        allocated,
        spent,
        remaining,
        usedPct,
      };
    });
  }, [buckets, periodIncomeTotal, periodExpenses]);

  const handleOpenAddIncome = () => {
    setEditingIncome(null);
    setIsIncomeOpen(true);
  };

  const handleOpenEditIncome = (income: Income) => {
    setEditingIncome(income);
    setIsIncomeOpen(true);
  };

  const handleDeleteIncome = async (income: Income) => {
    if (!confirm(`Hapus pemasukan "${income.source}" sebesar ${formatRupiah(income.amount)}?`)) {
      return;
    }
    try {
      const { error } = await supabase.from('incomes').delete().eq('id', income.id);
      if (error) throw error;
      if (income.receipt_url) {
        await deleteReceiptFile(income.receipt_url);
      }
      fetchFamilyData();
    } catch (err: any) {
      alert('Gagal menghapus pemasukan: ' + err.message);
    }
  };

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setIsExpenseOpen(true);
  };

  const handleOpenEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setIsExpenseOpen(true);
  };

  const handleDeleteExpense = async (expense: Expense) => {
    if (!confirm(`Hapus pengeluaran "${expense.description}" sebesar ${formatRupiah(expense.amount)}?`)) {
      return;
    }
    try {
      const { error } = await supabase.from('expenses').delete().eq('id', expense.id);
      if (error) throw error;
      if (expense.receipt_url) {
        await deleteReceiptFile(expense.receipt_url);
      }
      fetchFamilyData();
    } catch (err: any) {
      alert('Gagal menghapus pengeluaran: ' + err.message);
    }
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Memuat KasKeluarga...
      </div>
    );
  }

  if (!session) {
    return <AuthForm onAuthenticated={fetchFamilyData} />;
  }

  const periodTransactions = [
    ...periodIncomes.map((i) => ({
      id: i.id,
      type: 'income' as const,
      title: i.source,
      subtitle: i.notes || 'Pemasukan',
      amount: Number(i.amount),
      date: i.date,
      receipt_url: i.receipt_url,
      rawIncome: i,
      rawExpense: null as Expense | null,
    })),
    ...periodExpenses.map((e) => ({
      id: e.id,
      type: 'expense' as const,
      title: e.description,
      subtitle: buckets.find((b) => b.id === e.bucket_id)?.name || 'Pengeluaran',
      amount: Number(e.amount),
      date: e.date,
      receipt_url: e.receipt_url,
      rawIncome: null as Income | null,
      rawExpense: e,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      <NotificationBannerStack toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <header className={`bg-gradient-to-r ${theme.gradient} text-white shadow-md`}>
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-6 w-6" />
            <div>
              <h1 className="text-base font-bold leading-tight">KasKeluarga</h1>
              <p className="text-[11px] text-white/80">{session.user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationToggleButton
              permission={permission}
              onEnable={requestBrowserPermission}
            />
            <button
              type="button"
              onClick={() => setIsThemeOpen(true)}
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
              title="Ganti Tema"
            >
              <Palette className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
              title="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Desktop Nav */}
        <div className="mx-auto hidden max-w-5xl gap-2 px-4 pb-3 md:flex">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'dashboard' ? 'bg-white text-slate-900' : 'text-white/85 hover:bg-white/15'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'reports' ? 'bg-white text-slate-900' : 'text-white/85 hover:bg-white/15'
            }`}
          >
            Riwayat & Laporan
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'settings' ? 'bg-white text-slate-900' : 'text-white/85 hover:bg-white/15'
            }`}
          >
            Atur Pos
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pt-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Pemilih Periode Gajian di Dashboard */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <CalendarRange className="h-4 w-4 text-emerald-600" />
                <span>
                  Periode: <strong className="text-slate-900">{activePeriodRange.rangeLabel}</strong>
                </span>
              </div>
              <input
                type="month"
                value={dashboardPeriod}
                onChange={(e) => setDashboardPeriod(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-800"
              />
            </div>

            {/* Ringkasan Saldo Periode */}
            <div className={`rounded-2xl bg-gradient-to-r ${theme.gradient} p-5 text-white shadow-md`}>
              <p className="text-xs font-medium text-white/80">
                Sisa Kas Periode {activePeriodRange.periodLabel}
              </p>
              <p className="mt-1 text-3xl font-bold">{formatRupiah(periodBalance)}</p>
              <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                <span>Masuk: {formatRupiah(periodIncomeTotal)}</span>
                <span>Keluar: {formatRupiah(periodExpenseTotal)}</span>
              </div>
            </div>

            {/* Tombol Aksi Cepat */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleOpenAddIncome}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <ArrowDownLeft className="h-5 w-5" />
                Pemasukan
              </button>
              <button
                type="button"
                onClick={handleOpenAddExpense}
                className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                <ArrowUpRight className="h-5 w-5" />
                Pengeluaran
              </button>
            </div>

            {/* Grafik & Sisa Saldo per Pos Anggaran */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-800">
                    Alokasi & Sisa Pos ({activePeriodRange.periodLabel})
                  </h2>
                </div>
                <span className="text-xs text-slate-400">{buckets.length} Pos Aktif</span>
              </div>

              {bucketStats.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Belum ada pos anggaran. Atur di tab <strong>Atur Pos</strong>.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {bucketStats.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-800">{b.name}</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          {b.percentage}%
                        </span>
                      </div>

                      <p
                        className={`mt-1.5 text-lg font-bold ${
                          b.remaining < 0 ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {formatRupiah(b.remaining)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Terpakai {formatRupiah(b.spent)} dari {formatRupiah(b.allocated)}
                      </p>

                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${
                            b.usedPct >= 90
                              ? 'bg-rose-500'
                              : b.usedPct >= 70
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${b.usedPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transaksi Periode Ini + Tombol Edit & Hapus */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-800">
                Transaksi Periode {activePeriodRange.periodLabel} ({periodTransactions.length})
              </h2>
              {periodTransactions.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Belum ada transaksi pada rentang {activePeriodRange.rangeLabel}.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {periodTransactions.map((tx) => (
                    <div
                      key={`${tx.type}-${tx.id}`}
                      className="flex items-center justify-between gap-2 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-800">{tx.title}</p>
                          {tx.receipt_url && (
                            <button
                              type="button"
                              onClick={() => setActiveReceiptPath(tx.receipt_url!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                            >
                              <ImageIcon className="h-3 w-3" /> Nota
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {tx.subtitle} • {formatDateId(tx.date)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <p
                          className={`text-sm font-bold ${
                            tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatRupiah(tx.amount)}
                        </p>

                        <button
                          type="button"
                          title="Edit"
                          onClick={() =>
                            tx.rawIncome
                              ? handleOpenEditIncome(tx.rawIncome)
                              : tx.rawExpense && handleOpenEditExpense(tx.rawExpense)
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          title="Hapus"
                          onClick={() =>
                            tx.rawIncome
                              ? handleDeleteIncome(tx.rawIncome)
                              : tx.rawExpense && handleDeleteExpense(tx.rawExpense)
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <ReportsAndCharts
            incomes={incomes}
            expenses={expenses}
            buckets={buckets}
            periodStartDay={periodStartDay}
            onViewReceipt={(path) => setActiveReceiptPath(path)}
            onEditIncome={handleOpenEditIncome}
            onDeleteIncome={handleDeleteIncome}
            onEditExpense={handleOpenEditExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'settings' && (
          family ? (
            <BucketSettings
              family={family}
              userId={session.user.id}
              buckets={buckets}
              onRefresh={fetchFamilyData}
            />
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              Akun Anda belum terhubung ke profil keluarga.
            </div>
          )
        )}
      </main>

      {/* Bottom Navigation Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-slate-200 bg-white md:hidden">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium ${
            activeTab === 'dashboard' ? theme.primaryText : 'text-slate-400'
          }`}
        >
          <LayoutDashboard className="mb-0.5 h-5 w-5" />
          Dashboard
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium ${
            activeTab === 'reports' ? theme.primaryText : 'text-slate-400'
          }`}
        >
          <BarChart3 className="mb-0.5 h-5 w-5" />
          Riwayat
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium ${
            activeTab === 'settings' ? theme.primaryText : 'text-slate-400'
          }`}
        >
          <Settings className="mb-0.5 h-5 w-5" />
          Atur Pos
        </button>
      </nav>

      {/* Modals */}
      {family && (
        <>
          <IncomeModal
            isOpen={isIncomeOpen}
            onClose={() => {
              setIsIncomeOpen(false);
              setEditingIncome(null);
            }}
            familyId={family.id}
            userId={session.user.id}
            buckets={buckets}
            editingIncome={editingIncome}
            onSuccess={fetchFamilyData}
          />
          <ExpenseModal
            isOpen={isExpenseOpen}
            onClose={() => {
              setIsExpenseOpen(false);
              setEditingExpense(null);
            }}
            familyId={family.id}
            userId={session.user.id}
            buckets={buckets}
            editingExpense={editingExpense}
            onSuccess={fetchFamilyData}
          />
        </>
      )}

      <ReceiptViewerModal
        receiptPath={activeReceiptPath}
        onClose={() => setActiveReceiptPath(null)}
      />

      <ThemeModal
        isOpen={isThemeOpen}
        onClose={() => setIsThemeOpen(false)}
        currentTheme={themeId}
        onSelectTheme={handleSelectTheme}
      />
    </div>
  );
}
