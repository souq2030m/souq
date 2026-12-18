/** Calendar-day compare for payment date filters (MySQL + ISO safe). */

export type PaymentDatePreset = 'all' | 'day' | 'week' | 'month' | 'custom';

export function toLocalDayKey(value: string | null | undefined): string | null {
  const s = String(value || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // MySQL datetime / ISO with space — use the date part so TZ does not shift the day
  const head = s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T].*)?$/);
  if (head) return head[1];
  const normalized = s.includes('T') ? s : s.replace(' ', 'T');
  const d = new Date(normalized);
  if (!Number.isFinite(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Inclusive YYYY-MM-DD range for Day / Week / Monthly presets. */
export function paymentDatePresetRange(
  preset: Exclude<PaymentDatePreset, 'custom'>,
): { from: string; to: string } {
  if (preset === 'all') return { from: '', to: '' };
  const now = new Date();
  const today = toYmd(now);
  if (preset === 'day') return { from: today, to: today };
  if (preset === 'week') {
    const from = new Date(now);
    from.setDate(from.getDate() - 6);
    return { from: toYmd(from), to: today };
  }
  // month = current calendar month through today
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: toYmd(from), to: today };
}

export function paymentDatePresetLabel(preset: PaymentDatePreset, isAr: boolean): string {
  if (preset === 'day') return isAr ? 'اليوم' : 'Day';
  if (preset === 'week') return isAr ? 'الأسبوع' : 'Week';
  if (preset === 'month') return isAr ? 'شهري' : 'Monthly';
  if (preset === 'custom') return isAr ? 'تخصيص' : 'Customize';
  return isAr ? 'كل التواريخ' : 'All dates';
}

/** Inclusive from/to (HTML `type="date"` values as YYYY-MM-DD). */
export function inPaymentDateRange(
  createdAt: string | null | undefined,
  dateFrom: string,
  dateTo: string,
): boolean {
  if (!dateFrom && !dateTo) return true;
  const day = toLocalDayKey(createdAt);
  if (!day) return false;
  if (dateFrom && day < dateFrom) return false;
  if (dateTo && day > dateTo) return false;
  return true;
}
