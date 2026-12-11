export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateId(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatThousandInput(value: string): string {
  const digitsOnly = value.replace(/\D/g, '');
  if (!digitsOnly) return '';
  const cleanDigits = digitsOnly.replace(/^0+(?=\d)/, '');
  return cleanDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseThousandInput(formatted: string): number {
  const digitsOnly = formatted.replace(/\D/g, '');
  return digitsOnly ? Number(digitsOnly) : 0;
}

export interface PayPeriodRange {
  periodKey: string;
  periodLabel: string;
  startDate: string;
  endDate: string;
  rangeLabel: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const toYMD = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export function getCurrentPayPeriodKey(startDay = 25, refDate = new Date()): string {
  const day = Math.min(28, Math.max(1, startDay || 25));
  let year = refDate.getFullYear();
  let month = refDate.getMonth() + 1;

  if (day > 1 && refDate.getDate() >= day) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return `${year}-${pad2(month)}`;
}

export function getPayPeriodRange(periodKey: string, startDay = 25): PayPeriodRange {
  const day = Math.min(28, Math.max(1, startDay || 25));
  const [yStr, mStr] = periodKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);

  let startObj: Date;
  let endObj: Date;

  if (day === 1) {
    startObj = new Date(year, month - 1, 1);
    endObj = new Date(year, month, 0);
  } else {
    startObj = new Date(year, month - 2, day);
    endObj = new Date(year, month - 1, day - 1);
  }

  const startDate = toYMD(startObj);
  const endDate = toYMD(endObj);

  const monthTitle = new Date(year, month - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  return {
    periodKey,
    periodLabel: monthTitle,
    startDate,
    endDate,
    rangeLabel: `${formatDateId(startDate)} – ${formatDateId(endDate)}`,
  };
}
