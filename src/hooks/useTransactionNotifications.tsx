import React, { useEffect, useState, useCallback } from 'react';
import { ArrowDownLeft, ArrowUpRight, Bell, BellRing, X, Paperclip } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatRupiah } from '../utils/format';

export interface TransactionToast {
  id: string;
  type: 'income' | 'expense';
  title: string;
  amount: number;
  detail: string;
  hasReceipt: boolean;
  timestamp: string;
}

export function useTransactionNotifications(familyId?: string | null, onTransactionReceived?: () => void) {
  const [toasts, setToasts] = useState<TransactionToast[]>([]);
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const requestBrowserPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerAlert = useCallback((item: TransactionToast) => {
    setToasts((prev) => [item, ...prev].slice(0, 4));

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, 6000);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const notaInfo = item.hasReceipt ? ' (dengan bukti nota)' : '';
      new Notification(`${item.title}: ${formatRupiah(item.amount)}`, {
        body: `${item.detail}${notaInfo}`,
        tag: item.id,
      });
    }
  }, []);

  useEffect(() => {
    if (!familyId) return;

    const channel = supabase
      .channel(`realtime-tx-${familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'incomes',
          filter: `family_id=eq.${familyId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Record<string, any>;
            triggerAlert({
              id: `inc-${row.id}-${Date.now()}`,
              type: 'income',
              title: 'Pemasukan Baru',
              amount: Number(row.amount || 0),
              detail: row.source || 'Dana masuk',
              hasReceipt: Boolean(row.receipt_url),
              timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            });
          }
          onTransactionReceived?.();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'expenses',
          filter: `family_id=eq.${familyId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as Record<string, any>;
            triggerAlert({
              id: `exp-${row.id}-${Date.now()}`,
              type: 'expense',
              title: 'Pengeluaran Baru',
              amount: Number(row.amount || 0),
              detail: row.description || 'Transaksi keluar',
              hasReceipt: Boolean(row.receipt_url),
              timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            });
          }
          onTransactionReceived?.();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [familyId, triggerAlert, onTransactionReceived]);

  return { toasts, dismissToast, permission, requestBrowserPermission };
}

export const NotificationBannerStack: React.FC<{
  toasts: TransactionToast[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2.5">
      {toasts.map((toast) => {
        const isIncome = toast.type === 'income';
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg backdrop-blur-md transition-all ${
              isIncome
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950'
                : 'border-rose-200 bg-rose-50/95 text-rose-950'
            }`}
          >
            <div
              className={`mt-0.5 rounded-xl p-2 ${
                isIncome ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
              }`}
            >
              {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
                  {toast.title} • {toast.timestamp}
                </p>
                <button
                  onClick={() => onDismiss(toast.id)}
                  className="rounded p-0.5 opacity-60 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-0.5 text-base font-bold">{formatRupiah(toast.amount)}</p>
              <div className="mt-0.5 flex items-center gap-2 text-xs opacity-85">
                <span className="truncate">{toast.detail}</span>
                {toast.hasReceipt && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-black/10 px-1.5 py-0.5 text-[11px]">
                    <Paperclip className="h-3 w-3" /> Nota
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const NotificationToggleButton: React.FC<{
  permission: NotificationPermission;
  onEnable: () => void;
}> = ({ permission, onEnable }) => {
  if (permission === 'granted') {
    return (
      <span
        title="Notifikasi transaksi aktif"
        className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-medium text-white"
      >
        <BellRing className="h-4 w-4" />
        <span className="hidden sm:inline">Notif Aktif</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onEnable}
      className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/30"
    >
      <Bell className="h-4 w-4 text-amber-300" />
      <span>Aktifkan Notif</span>
    </button>
  );
};
