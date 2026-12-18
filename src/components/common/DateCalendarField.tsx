import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';

type DateCalendarFieldProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  isAr?: boolean;
  id?: string;
  name?: string;
  min?: string;
  max?: string;
  className?: string;
  /** When false, hide the leading calendar icon (default true). */
  showIcon?: boolean;
  /** Future dates (discount / schedule). Default keeps max = today for history filters. */
  allowFuture?: boolean;
};

function formatDateLabel(value: string, isAr: boolean): string {
  if (!value) return isAr ? 'يوم/شهر/سنة' : 'mm/dd/yyyy';
  const [y, m, d] = value.split('-');
  if (!y || !m || !d) return value;
  return isAr ? `${d}/${m}/${y}` : `${m}/${d}/${y}`;
}

/**
 * Custom visible date row. Native date control sits on top at opacity 0 so a
 * real click opens the picker, while native glyphs cannot overlap the text.
 */
export const DateCalendarField: React.FC<DateCalendarFieldProps> = ({
  value,
  onChange,
  disabled,
  required,
  isAr = false,
  id,
  name,
  min,
  max,
  className = 'w-full py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white disabled:opacity-80 focus:outline-none focus:ring-2 focus:ring-blue-500/20',
  showIcon = true,
  allowFuture = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const openingRef = useRef(false);

  const openCalendar = () => {
    const el = inputRef.current;
    if (!el || disabled || openingRef.current) return;
    openingRef.current = true;
    try {
      (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      el.focus();
    } finally {
      window.setTimeout(() => {
        openingRef.current = false;
      }, 400);
    }
  };

  return (
    <div className="u-date-calendar-shell relative w-full min-w-0 max-w-full overflow-hidden">
      <div
        className={`u-date-calendar-face ${className} max-w-full flex items-center gap-2 px-3 pointer-events-none ${
          disabled ? 'opacity-80' : ''
        }`.trim()}
        style={{ color: value ? 'var(--text, #0f172a)' : 'var(--muted, #64748b)' }}
        aria-hidden
      >
        {showIcon ? <Calendar className="w-3.5 h-3.5 shrink-0" stroke="currentColor" /> : null}
        <span className="u-date-calendar-label min-w-0 flex-1 truncate tabular-nums leading-none" dir="ltr">
          {formatDateLabel(value, isAr)}
        </span>
      </div>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="date"
        disabled={disabled}
        required={required}
        value={value}
        min={min}
        max={max || (allowFuture ? undefined : new Date().toISOString().slice(0, 10))}
        onChange={(e) => onChange(e.target.value)}
        onClick={openCalendar}
        className="u-date-calendar-input absolute inset-0 z-[2] w-full h-full cursor-pointer disabled:cursor-not-allowed"
        aria-label={isAr ? 'فتح التقويم' : 'Open calendar'}
      />
    </div>
  );
};
