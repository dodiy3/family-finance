import React, { useEffect, useState, useCallback } from 'react';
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
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { APP_THEMES, ThemeId } from './lib/theme';
import { Bucket, Expense, Family, Income } from './types/database';
import { formatDateId, formatRupiah } from './utils/format';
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
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [activeReceiptPath, setActiveReceiptPath] = useState<string | null>(null);

  const theme = APP_THEMES[themeId] || APP_THEMES.emerald;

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
      supabase.from('buckets').select('*').eq('family_id', member.family_id).order('name'),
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

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Memuat aplikasi...
      </div>
    );
  }

  if (!session) {
    return <AuthForm onAuthenticated={fetchFamilyData} />;
  }

  const totalIncome = incomes.reduce((acc, i) => acc + Number(i.amount || 0), 0);
  const totalExpense = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const balance = totalIncome - totalExpense;

  const recentTransactions = [
    ...incomes.map((i) => ({
      id: i.id,
      type: 'income' as const,
      title: i.source,
      subtitle: i.notes || 'Pemasukan',
      amount: Number(i.amount),
      date: i.date,
      receipt_url: i.receipt_url,
    })),
    ...expenses.map((e) => ({
      id: e.id,
      type: 'expense' as const,
      title: e.description,
      subtitle: buckets.find((b) => b.id === e.bucket_id)?.name || 'Pengeluaran',
      amount: Number(e.amount),
      date: e.date,
      receipt_url: e.receipt_url,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      <NotificationBannerStack toasts={toasts} onDismiss={dismissToast} />

      {/* Header */}
      <header className={`bg-gradient-to-r ${theme.gradient} text-white shadow-md`}>
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-6 w-6" />
            <div>
              <h1 className="text-base font-bold leading-tight">
                {family?.name || 'Keuangan Keluarga'}
              </h1>
              <p className="text-[11px] text-white/80">Catatan Bersama Suami & Istri</p>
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
            Laporan & Grafik
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'settings' ? 'bg-white text-slate-900' : 'text-white/85 hover:bg-white/15'
            }`}
          >
            Pos Anggaran & Telegram
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pt-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Ringkasan Saldo */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Sisa Saldo Keluarga</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{formatRupiah(balance)}</p>
              </div>
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 shadow-sm">
                <p className="text-xs font-medium text-emerald-700">Total Pemasukan</p>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  {formatRupiah(totalIncome)}
                </p>
              </div>
              <div className="rounded-2xl border border-rose-100 bg-rose-50/70 p-4 shadow-sm">
                <p className="text-xs font-medium text-rose-700">Total Pengeluaran</p>
                <p className="mt-1 text-xl font-bold text-rose-700">
                  {formatRupiah(totalExpense)}
                </p>
              </div>
            </div>

            {/* Tombol Aksi Cepat */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsIncomeOpen(true)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <ArrowDownLeft className="h-5 w-5" />
                Tambah Pemasukan
              </button>
              <button
                type="button"
                onClick={() => setIsExpenseOpen(true)}
                className="flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
              >
                <ArrowUpRight className="h-5 w-5" />
                Tambah Pengeluaran
              </button>
            </div>

            {/* Transaksi Terbaru */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-800">Transaksi Terbaru</h2>
              {recentTransactions.length === 0 ? (
                <p className="text-sm text-slate-400">Belum ada catatan transaksi.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => (
                    <div
                      key={`${tx.type}-${tx.id}`}
                      className="flex items-center justify-between gap-3 py-3"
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
                      <p
                        className={`shrink-0 text-sm font-bold ${
                          tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </p>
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
            onViewReceipt={(path) => setActiveReceiptPath(path)}
          />
        )}

        {activeTab === 'settings' && family && (
          <BucketSettings family={family} buckets={buckets} onRefresh={fetchFamilyData} />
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
          Beranda
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium ${
            activeTab === 'reports' ? theme.primaryText : 'text-slate-400'
          }`}
        >
          <BarChart3 className="mb-0.5 h-5 w-5" />
          Laporan
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex flex-1 flex-col items-center py-2.5 text-[11px] font-medium ${
            activeTab === 'settings' ? theme.primaryText : 'text-slate-400'
          }`}
        >
          <Settings className="mb-0.5 h-5 w-5" />
          Pengaturan
        </button>
      </nav>

      {/* Modals */}
      {family && (
        <>
          <IncomeModal
            isOpen={isIncomeOpen}
            onClose={() => setIsIncomeOpen(false)}
            familyId={family.id}
            userId={session.user.id}
            onSuccess={fetchFamilyData}
          />
          <ExpenseModal
            isOpen={isExpenseOpen}
            onClose={() => setIsExpenseOpen(false)}
            familyId={family.id}
            userId={session.user.id}
            buckets={buckets}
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
