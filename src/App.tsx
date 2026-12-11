import React, { useEffect, useState, useMemo } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { ThemeId, getSavedTheme, applyTheme } from './lib/theme';
import { Bucket, Income, IncomeAllocation, Expense, BucketSummary } from './types/finance';
import { formatRupiah, formatDate } from './utils/format';
import { AuthForm } from './components/AuthForm';
import { BucketSettings } from './components/BucketSettings';
import { IncomeModal } from './components/IncomeModal';
import { ExpenseModal } from './components/ExpenseModal';
import { ThemeModal } from './components/ThemeModal';
import {
  Wallet,
  PlusCircle,
  MinusCircle,
  LogOut,
  PieChart,
  LayoutDashboard,
  History,
  Trash2,
  AlertTriangle,
  Palette,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => getSavedTheme());
  const [showThemeModal, setShowThemeModal] = useState(false);

  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [allocations, setAllocations] = useState<IncomeAllocation[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'settings'>('dashboard');
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  const handleSelectTheme = (themeId: ThemeId) => {
    setCurrentTheme(themeId);
    applyTheme(themeId);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchFinanceData = async () => {
    if (!session?.user) return;
    setDataLoading(true);
    try {
      const [bucketsRes, incomesRes, allocRes, expensesRes] = await Promise.all([
        supabase.from('buckets').select('*').order('created_at', { ascending: true }),
        supabase.from('incomes').select('*').order('income_date', { ascending: false }),
        supabase.from('income_allocations').select('*'),
        supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      ]);

      if (bucketsRes.data) setBuckets(bucketsRes.data);
      if (incomesRes.data) setIncomes(incomesRes.data);
      if (allocRes.data) setAllocations(allocRes.data);
      if (expensesRes.data) setExpenses(expensesRes.data);
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user) {
      fetchFinanceData();
    }
  }, [session]);

  const bucketSummaries: BucketSummary[] = useMemo(() => {
    return buckets.map((bucket) => {
      const totalAllocated = allocations
        .filter((a) => a.bucket_id === bucket.id)
        .reduce((sum, a) => sum + Number(a.allocated_amount), 0);

      const totalSpent = expenses
        .filter((e) => e.bucket_id === bucket.id)
        .reduce((sum, e) => sum + Number(e.amount), 0);

      return {
        ...bucket,
        totalAllocated,
        totalSpent,
        balance: totalAllocated - totalSpent,
      };
    });
  }, [buckets, allocations, expenses]);

  const totalIncome = useMemo(
    () => incomes.reduce((sum, i) => sum + Number(i.amount), 0),
    [incomes]
  );

  const totalExpense = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.amount), 0),
    [expenses]
  );

  const netBalance = totalIncome - totalExpense;

  const handleDeleteIncome = async (id: string) => {
    if (!window.confirm('Hapus pemasukan ini? Alokasi persentasenya juga akan ikut terhapus.')) return;
    await supabase.from('incomes').delete().eq('id', id);
    fetchFinanceData();
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm('Hapus catatan pengeluaran ini? Saldo pos akan dikembalikan.')) return;
    await supabase.from('expenses').delete().eq('id', id);
    fetchFinanceData();
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 th-page">
        <div className="max-w-lg th-card p-6 rounded-2xl shadow border border-amber-300">
          <div className="flex items-center gap-2 text-amber-500 font-bold text-lg mb-2">
            <AlertTriangle className="w-6 h-6" />
            Konfigurasi Supabase Belum Diisi
          </div>
          <p className="text-sm th-muted mb-3">
            Salin file <code className="th-subtle px-1.5 py-0.5 rounded">.env.example</code> menjadi{' '}
            <code className="th-subtle px-1.5 py-0.5 rounded">.env</code> lalu isi{' '}
            <strong>VITE_SUPABASE_URL</strong> dan <strong>VITE_SUPABASE_ANON_KEY</strong> dari dashboard Supabase Anda.
          </p>
          <p className="text-xs th-faint">
            Jangan lupa jalankan script SQL di <code className="th-subtle px-1 rounded">supabase/schema.sql</code>.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center th-page th-muted text-sm">
        Memuat aplikasi...
      </div>
    );
  }

  if (!session) {
    return <AuthForm currentTheme={currentTheme} onSelectTheme={handleSelectTheme} />;
  }

  return (
    <div className="min-h-screen th-page pb-24 md:pb-16">
      {/* Sticky Header */}
      <header className="th-card border-b th-border sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 th-hero text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold th-text leading-tight truncate tracking-tight">KasKeluarga</h1>
              <p className="text-[11px] sm:text-xs th-faint truncate">{session.user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Tombol Aksi Cepat khusus layar Tablet/Desktop */}
            <button
              onClick={() => setShowIncomeModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 th-btn-primary text-sm font-semibold rounded-xl transition shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Pemasukan</span>
            </button>
            <button
              onClick={() => setShowExpenseModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition shadow-sm"
            >
              <MinusCircle className="w-4 h-4" />
              <span>Pengeluaran</span>
            </button>

            {/* Tombol Ganti Tema */}
            <button
              onClick={() => setShowThemeModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 th-soft-primary border rounded-xl text-xs font-semibold transition"
              title="Ganti Tema Tampilan"
            >
              <Palette className="w-4 h-4" />
              <span className="hidden md:inline">Tema</span>
            </button>

            <button
              onClick={() => supabase.auth.signOut()}
              className="p-2 th-muted th-hover-subtle rounded-xl transition"
              title="Keluar Akun"
            >
              <LogOut className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 sm:pt-6 space-y-5 sm:space-y-6">
        {/* Ringkasan Kas Khusus Mobile (Kartu Hero + 2 Tombol Besar) */}
        <div className="sm:hidden space-y-3">
          <div className="th-hero p-5 rounded-2xl shadow-lg relative overflow-hidden">
            <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute -right-2 -bottom-10 w-24 h-24 rounded-full bg-white/5 pointer-events-none" />

            <p className="text-xs font-medium th-hero-sub">Total Sisa Kas Keluarga</p>
            <p className="text-3xl font-extrabold tracking-tight mt-1">{formatRupiah(netBalance)}</p>
            <div className="mt-3.5 pt-3 border-t border-white/15 flex items-center justify-between text-xs th-hero-sub">
              <span>Masuk: {formatRupiah(totalIncome)}</span>
              <span>Keluar: {formatRupiah(totalExpense)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowIncomeModal(true)}
              className="flex items-center justify-center gap-2 py-3 px-4 th-btn-primary active:scale-[0.99] text-sm font-semibold rounded-xl shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Pemasukan</span>
            </button>
            <button
              onClick={() => setShowExpenseModal(true)}
              className="flex items-center justify-center gap-2 py-3 px-4 bg-rose-600 active:bg-rose-700 active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-sm transition"
            >
              <MinusCircle className="w-4 h-4" />
              <span>Pengeluaran</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Kas Layar Tablet/Desktop */}
        <div className="hidden sm:grid sm:grid-cols-3 gap-4">
          <div className="th-hero p-5 rounded-2xl shadow-md relative overflow-hidden">
            <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
            <p className="text-xs font-semibold th-hero-sub uppercase tracking-wider">Total Sisa Kas Keluarga</p>
            <p className="text-2xl font-extrabold text-white mt-1.5">{formatRupiah(netBalance)}</p>
          </div>
          <div className="th-card p-5 rounded-2xl border shadow-sm">
            <p className="text-xs font-semibold th-text-primary uppercase tracking-wider">Total Pemasukan</p>
            <p className="text-2xl font-extrabold th-text mt-1.5">{formatRupiah(totalIncome)}</p>
          </div>
          <div className="th-card p-5 rounded-2xl border shadow-sm">
            <p className="text-xs font-semibold text-rose-500 uppercase tracking-wider">Total Pengeluaran</p>
            <p className="text-2xl font-extrabold th-text mt-1.5">{formatRupiah(totalExpense)}</p>
          </div>
        </div>

        {/* Tab Navigasi Atas (Hanya Desktop/Tablet, di HP pakai Bottom Nav) */}
        <div className="hidden md:flex gap-2 border-b th-border">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === 'dashboard'
                ? 'th-border-primary th-text-primary'
                : 'border-transparent th-muted hover:opacity-80'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Pos Anggaran
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === 'history'
                ? 'th-border-primary th-text-primary'
                : 'border-transparent th-muted hover:opacity-80'
            }`}
          >
            <History className="w-4 h-4" />
            Riwayat Transaksi
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === 'settings'
                ? 'th-border-primary th-text-primary'
                : 'border-transparent th-muted hover:opacity-80'
            }`}
          >
            <PieChart className="w-4 h-4" />
            Atur Persentase & Tema
          </button>
        </div>

        {/* Tab 1: Pos Anggaran */}
        {activeTab === 'dashboard' && (
          <div className="space-y-4">
            {dataLoading && buckets.length === 0 ? (
              <p className="text-sm th-muted">Memuat data pos anggaran...</p>
            ) : bucketSummaries.length === 0 ? (
              <div className="th-card rounded-2xl border p-6 sm:p-8 text-center shadow-sm">
                <p className="th-text font-bold mb-1.5">Belum ada pos pembagian dana</p>
                <p className="text-xs sm:text-sm th-muted mb-4">
                  Atur persentase pos anggaran terlebih dahulu agar setiap pemasukan bisa langsung terbagi otomatis.
                </p>
                <button
                  onClick={() => setActiveTab('settings')}
                  className="px-4 py-2.5 th-btn-primary text-sm font-semibold rounded-xl transition shadow-sm"
                >
                  Atur Persentase Sekarang
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {bucketSummaries.map((b) => {
                  const usedPercent =
                    b.totalAllocated > 0 ? Math.min(100, Math.round((b.totalSpent / b.totalAllocated) * 100)) : 0;

                  return (
                    <div
                      key={b.id}
                      className="th-card rounded-2xl border p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-black/5"
                              style={{ backgroundColor: b.color }}
                            />
                            <h3 className="font-bold text-sm sm:text-base th-text truncate">{b.name}</h3>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full th-subtle th-muted shrink-0">
                            {b.percentage}%
                          </span>
                        </div>

                        <p
                          className={`text-xl sm:text-2xl font-extrabold mt-2 tracking-tight ${
                            b.balance < 0 ? 'text-red-500' : 'th-text'
                          }`}
                        >
                          {formatRupiah(b.balance)}
                        </p>
                        <p className="text-[11px] th-faint">Sisa saldo tersedia</p>
                      </div>

                      <div className="mt-4 pt-3 border-t th-border-subtle">
                        <div className="flex justify-between text-[11px] sm:text-xs th-muted mb-1.5">
                          <span>Terpakai: {formatRupiah(b.totalSpent)}</span>
                          <span>Masuk: {formatRupiah(b.totalAllocated)}</span>
                        </div>
                        <div className="w-full h-2.5 th-subtle rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${usedPercent}%`,
                              backgroundColor: b.balance < 0 ? '#ef4444' : b.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Riwayat Transaksi */}
        {activeTab === 'history' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <div className="th-card rounded-2xl border p-4 sm:p-5 shadow-sm">
              <h3 className="font-bold th-text mb-3 flex items-center justify-between text-sm sm:text-base">
                <span>Riwayat Pemasukan</span>
                <span className="text-xs font-normal th-faint">{incomes.length} transaksi</span>
              </h3>
              {incomes.length === 0 ? (
                <p className="text-sm th-faint">Belum ada catatan pemasukan.</p>
              ) : (
                <div className="divide-y th-divide">
                  {incomes.map((inc) => (
                    <div key={inc.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl th-soft-primary flex items-center justify-center shrink-0">
                          <ArrowDownLeft className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm th-text truncate">{inc.title}</p>
                          <p className="text-xs th-faint truncate">
                            {formatDate(inc.income_date)} {inc.notes ? `• ${inc.notes}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-bold th-text-primary">
                          +{formatRupiah(inc.amount)}
                        </span>
                        <button
                          onClick={() => handleDeleteIncome(inc.id)}
                          className="p-1.5 th-faint hover:text-red-500 rounded-lg transition"
                          title="Hapus pemasukan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="th-card rounded-2xl border p-4 sm:p-5 shadow-sm">
              <h3 className="font-bold th-text mb-3 flex items-center justify-between text-sm sm:text-base">
                <span>Riwayat Pengeluaran</span>
                <span className="text-xs font-normal th-faint">{expenses.length} transaksi</span>
              </h3>
              {expenses.length === 0 ? (
                <p className="text-sm th-faint">Belum ada catatan pengeluaran.</p>
              ) : (
                <div className="divide-y th-divide">
                  {expenses.map((exp) => {
                    const bucket = buckets.find((b) => b.id === exp.bucket_id);
                    return (
                      <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                            <ArrowUpRight className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm th-text truncate">{exp.title}</p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {bucket && (
                                <span
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white"
                                  style={{ backgroundColor: bucket.color }}
                                >
                                  {bucket.name}
                                </span>
                              )}
                              <span className="text-xs th-faint truncate">
                                {formatDate(exp.expense_date)} {exp.notes ? `• ${exp.notes}` : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-sm font-bold text-rose-500">
                            -{formatRupiah(exp.amount)}
                          </span>
                          <button
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="p-1.5 th-faint hover:text-red-500 rounded-lg transition"
                            title="Hapus pengeluaran"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Atur Persentase & Tema */}
        {activeTab === 'settings' && (
          <BucketSettings
            userId={session.user.id}
            buckets={buckets}
            onRefresh={fetchFinanceData}
            currentTheme={currentTheme}
            onSelectTheme={handleSelectTheme}
          />
        )}
      </main>

      {/* Bottom Navigation Bar khusus Mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 th-card border-t th-border z-40">
        <div className="grid grid-cols-3 h-16">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition ${
              activeTab === 'dashboard' ? 'th-text-primary' : 'th-faint'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition ${
              activeTab === 'history' ? 'th-text-primary' : 'th-faint'
            }`}
          >
            <History className="w-5 h-5" />
            <span>Riwayat</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition ${
              activeTab === 'settings' ? 'th-text-primary' : 'th-faint'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span>Atur Pos</span>
          </button>
        </div>
      </nav>

      {showThemeModal && (
        <ThemeModal
          currentTheme={currentTheme}
          onSelectTheme={handleSelectTheme}
          onClose={() => setShowThemeModal(false)}
        />
      )}

      {showIncomeModal && (
        <IncomeModal
          buckets={buckets}
          onClose={() => setShowIncomeModal(false)}
          onSuccess={fetchFinanceData}
        />
      )}

      {showExpenseModal && (
        <ExpenseModal
          userId={session.user.id}
          bucketSummaries={bucketSummaries}
          onClose={() => setShowExpenseModal(false)}
          onSuccess={fetchFinanceData}
        />
      )}
    </div>
  );
}

export default App;
