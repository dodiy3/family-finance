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
import { Bucket, Expense, Family, Income, IncomeAllocation } from './types/database';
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

const SLICE_PALETTE = [
  '#10b981', // Hijau Zamrud Cerah (Emerald)
  '#f59e0b', // Kuning Oranye Cerah (Amber)
  '#3b82f6', // Biru Cerah (Royal Blue)
  '#ec4899', // Merah Muda / Magenta Cerah (Pink)
  '#8b5cf6', // Ungu Cerah (Violet)
  '#f97316', // Oranye Terang (Orange)
  '#06b6d4', // Biru Toska / Cyan Cerah
  '#84cc16', // Hijau Limau Cerah (Lime)
  '#ef4444', // Merah Terang (Red)
  '#eab308', // Kuning Emas (Yellow)
];

interface BucketStatItem extends Bucket {
  allocated: number;
  spent: number;
  remaining: number;
  sharePct: number;
  sliceColor: string;
}

const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

const describeDonutArc = (
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) => {
  const safeEnd = endAngle - startAngle >= 360 ? startAngle + 359.99 : endAngle;
  const largeArcFlag = safeEnd - startAngle <= 180 ? '0' : '1';

  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, safeEnd);
  const innerEnd = polarToCartesian(cx, cy, innerR, safeEnd);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
};

const AllocationDonutChart: React.FC<{
  items: BucketStatItem[];
  totalBalance: number;
}> = ({ items, totalBalance }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const totalSharePct = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(0, Number(item.sharePct || 0)), 0),
    [items]
  );

  const slices = useMemo(() => {
    if (totalSharePct <= 0) return [];
    const cx = 240;
    const cy = 175;
    const outerR = 112;
    const innerR = 44;
    const midR = (outerR + innerR) / 2;

    let currentAngle = 0;
    const rawSlices = items
      .filter((item) => Number(item.sharePct || 0) > 0)
      .map((item) => {
        const pct = Number(item.sharePct || 0);
        const sweep = (pct / totalSharePct) * 360;
        const startAngle = currentAngle;
        const endAngle = currentAngle + sweep;
        const midAngle = startAngle + sweep / 2;
        currentAngle = endAngle;

        const textPos = polarToCartesian(cx, cy, midR, midAngle);
        const edgePos = polarToCartesian(cx, cy, outerR, midAngle);
        const elbowPos = polarToCartesian(cx, cy, outerR + 22, midAngle);
        const isRight = midAngle <= 180;

        return {
          ...item,
          pct: Math.round(pct),
          startAngle,
          endAngle,
          midAngle,
          path: describeDonutArc(cx, cy, outerR, innerR, startAngle, endAngle),
          textPos,
          edgePos,
          elbowPos,
          isRight,
          labelY: elbowPos.y,
        };
      });

    const adjustSideLabels = (sideItems: typeof rawSlices) => {
      sideItems.sort((a, b) => a.labelY - b.labelY);
      const minGap = 20;
      for (let i = 1; i < sideItems.length; i++) {
        if (sideItems[i].labelY - sideItems[i - 1].labelY < minGap) {
          sideItems[i].labelY = sideItems[i - 1].labelY + minGap;
        }
      }
    };

    const rightItems = rawSlices.filter((s) => s.isRight);
    const leftItems = rawSlices.filter((s) => !s.isRight);
    adjustSideLabels(rightItems);
    adjustSideLabels(leftItems);

    return rawSlices;
  }, [items, totalSharePct]);

  const activeItem = items.find((i) => i.id === selectedId) || null;

  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-xl">
        <svg viewBox="0 0 480 350" className="h-auto w-full overflow-visible select-none">
          {slices.map((s) => {
            const isSelected = selectedId === s.id;
            const labelX = s.isRight ? Math.min(410, s.elbowPos.x + 14) : Math.max(70, s.elbowPos.x - 14);
            return (
              <g
                key={s.id}
                onClick={() => setSelectedId((prev) => (prev === s.id ? null : s.id))}
                className="cursor-pointer transition-opacity hover:opacity-90"
              >
                <path
                  d={s.path}
                  fill={s.sliceColor}
                  stroke="#ffffff"
                  strokeWidth={isSelected ? 3 : 1.5}
                  style={{
                    transform: isSelected ? 'scale(1.03)' : 'scale(1)',
                    transformOrigin: '240px 175px',
                    transition: 'transform 0.2s ease',
                  }}
                />

                {s.pct >= 4 && (
                  <text
                    x={s.textPos.x}
                    y={s.textPos.y}
                    fill="#ffffff"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={s.pct >= 10 ? '13' : '11'}
                    fontWeight="700"
                  >
                    {s.pct}%
                  </text>
                )}

                <polyline
                  points={`${s.edgePos.x.toFixed(1)},${s.edgePos.y.toFixed(1)} ${s.elbowPos.x.toFixed(
                    1
                  )},${s.labelY.toFixed(1)} ${labelX.toFixed(1)},${s.labelY.toFixed(1)}`}
                  fill="none"
                  stroke={s.sliceColor}
                  strokeWidth="1.4"
                  opacity="0.9"
                />

                <text
                  x={s.isRight ? labelX + 5 : labelX - 5}
                  y={s.labelY}
                  fill="#1e293b"
                  textAnchor={s.isRight ? 'start' : 'end'}
                  dominantBaseline="central"
                  fontSize="12.5"
                  fontWeight={isSelected ? '700' : '600'}
                >
                  {s.name}
                </text>
              </g>
            );
          })}

          <text
            x="240"
            y="168"
            textAnchor="middle"
            fill="#64748b"
            fontSize="9.5"
            fontWeight="600"
          >
            {activeItem ? activeItem.name.slice(0, 14) : 'TOTAL SISA'}
          </text>
          <text
            x="240"
            y="184"
            textAnchor="middle"
            fill="#0f172a"
            fontSize="10.5"
            fontWeight="800"
          >
            {formatRupiah(activeItem ? activeItem.remaining : totalBalance).replace(',00', '')}
          </text>
        </svg>
      </div>

      <div className="mt-2 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((b) => {
          const isSelected = selectedId === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === b.id ? null : b.id))}
              className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                isSelected
                  ? 'border-slate-800 bg-slate-50 shadow-sm'
                  : 'border-slate-100 bg-slate-50/60 hover:bg-white'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: b.sliceColor }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-800">
                    {b.name}{' '}
                    <span className="font-normal text-slate-400">
                      ({Math.round(b.sharePct)}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Terpakai {formatRupiah(b.spent)} / {formatRupiah(b.allocated)}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 text-xs font-extrabold ${
                  b.remaining < 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatRupiah(b.remaining)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [family, setFamily] = useState<Family | null>(null);
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [allocations, setAllocations] = useState<IncomeAllocation[]>([]);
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
    if (incRes.data) {
      setIncomes(incRes.data);
      const incIds = incRes.data.map((i) => i.id);
      if (incIds.length > 0) {
        const { data: allocData } = await supabase
          .from('income_allocations')
          .select('*')
          .in('income_id', incIds);
        if (allocData) setAllocations(allocData);
      } else {
        setAllocations([]);
      }
    }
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
