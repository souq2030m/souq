import React, { useState, useEffect } from 'react';
import { Store, Calendar, ChevronDown, Check, X } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';
import { GlobalModal } from '../../common/GlobalModal';

interface StoreOverviewHeaderProps {
  storeName: string;
  selectedRangeLabel: string;
  onSelectRange: (rangeKey: string) => void;
  activeRangeKey: string;
  /** Custom range — local `YYYY-MM-DDTHH:mm` or `YYYY-MM-DD` */
  customFrom?: string;
  customTo?: string;
  onCustomRangeChange?: (from: string, to: string) => void;
}

function toDateInput(v: string): string {
  const s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return '';
}

function toTimeInput(v: string): string {
  const s = String(v || '').trim();
  const m = s.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : '';
}

function joinDateTime(date: string, time: string, end = false): string {
  if (!date) return '';
  const t = time || (end ? '23:59' : '00:00');
  return `${date}T${t}`;
}

export const StoreOverviewHeader: React.FC<StoreOverviewHeaderProps> = React.memo(({
  storeName,
  selectedRangeLabel,
  onSelectRange,
  activeRangeKey,
  customFrom = '',
  customTo = '',
  onCustomRangeChange,
}) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCustomFields, setShowCustomFields] = useState(activeRangeKey === 'custom');

  const [draftFromDate, setDraftFromDate] = useState(toDateInput(customFrom));
  const [draftFromTime, setDraftFromTime] = useState(toTimeInput(customFrom) || '00:00');
  const [draftToDate, setDraftToDate] = useState(toDateInput(customTo));
  const [draftToTime, setDraftToTime] = useState(toTimeInput(customTo) || '23:59');

  useEffect(() => {
    setDraftFromDate(toDateInput(customFrom));
    setDraftFromTime(toTimeInput(customFrom) || '00:00');
    setDraftToDate(toDateInput(customTo));
    setDraftToTime(toTimeInput(customTo) || '23:59');
  }, [customFrom, customTo]);

  useEffect(() => {
    if (showDatePicker) {
      setShowCustomFields(activeRangeKey === 'custom');
    }
  }, [showDatePicker, activeRangeKey]);

  const ranges = [
    { key: 'today', labelEn: 'Today', labelAr: 'اليوم' },
    { key: 'yesterday', labelEn: 'Yesterday', labelAr: 'أمس' },
    { key: 'week', labelEn: 'Last 7 Days', labelAr: 'آخر 7 أيام' },
    { key: 'month', labelEn: 'This Month', labelAr: 'هذا الشهر' },
    { key: 'all', labelEn: 'All Time', labelAr: 'كل الأوقات' },
    { key: 'custom', labelEn: 'Custom Date & Time', labelAr: 'تاريخ ووقت مخصص' },
  ];

  const applyCustom = () => {
    if (!draftFromDate || !draftToDate) return;
    const from = joinDateTime(draftFromDate, draftFromTime, false);
    const to = joinDateTime(draftToDate, draftToTime, true);
    onCustomRangeChange?.(from, to);
    onSelectRange('custom');
    setShowDatePicker(false);
  };

  const inputStyle: React.CSSProperties = {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="u-icon-brand w-10 h-10 rounded-2xl flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
              {isAr ? 'نظرة عامة على المتجر' : 'Store Overview'}
            </h1>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'راقب أداء متجرك واتخذ الإجراءات المناسبة.'
                : 'Monitor your store performance and take action.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 min-w-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setShowDatePicker(true)}
            className="w-full sm:w-auto inline-flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-bold rounded-full border transition-all cursor-pointer shadow-2xs"
            style={{
              background: 'var(--glass-fill, var(--surface))',
              color: 'var(--text)',
              borderColor: 'var(--glass-border, var(--border))',
              fontFamily: 'var(--font-ui)',
              backdropFilter: 'blur(12px)',
            }}
            aria-haspopup="dialog"
            aria-expanded={showDatePicker}
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} strokeWidth={1.75} />
            <span className="truncate max-w-[220px] sm:max-w-[280px]">{selectedRangeLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${showDatePicker ? 'rotate-180' : ''}`}
              style={{ color: 'var(--muted)' }}
            />
          </button>
        </div>
      </div>

      <GlobalModal
        isOpen={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        aria-label={isAr ? 'اختر نطاق التاريخ' : 'Select date range'}
        contentClassName="w-[min(92vw,360px)]"
      >
        <div
          className="rounded-2xl border shadow-xl overflow-hidden"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            fontFamily: 'var(--font-ui)',
          }}
        >
          <div className="unity-modal-header flex items-center justify-between gap-2 px-3.5 py-2.5 text-white shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="unity-modal-icon w-4 h-4 shrink-0" strokeWidth={2} />
              <h2 className="text-sm font-bold truncate text-white">
                {isAr ? 'نطاق التاريخ' : 'Date range'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowDatePicker(false)}
              className="text-white p-1.5 rounded-lg hover:bg-white/20 cursor-pointer shrink-0"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4 text-white" strokeWidth={2.5} color="#ffffff" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {ranges.map((r) => {
                const isSelected =
                  r.key === 'custom' ? showCustomFields || activeRangeKey === 'custom' : activeRangeKey === r.key && !showCustomFields;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => {
                      if (r.key === 'custom') {
                        setShowCustomFields(true);
                        onSelectRange('custom');
                        return;
                      }
                      setShowCustomFields(false);
                      onSelectRange(r.key);
                      setShowDatePicker(false);
                    }}
                    className={`col-span-1 flex items-center justify-between gap-1.5 px-2.5 py-2 text-[11px] font-bold rounded-xl border text-start transition-colors cursor-pointer ${
                      r.key === 'custom' ? 'col-span-2' : ''
                    }`}
                    style={
                      isSelected
                        ? {
                            background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent)',
                          }
                        : {
                            background: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }
                    }
                  >
                    <span className="truncate">{isAr ? r.labelAr : r.labelEn}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />}
                  </button>
                );
              })}
            </div>

            {showCustomFields && (
              <div
                className="rounded-xl border p-2.5 space-y-2"
                style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--surface) 92%, var(--accent))' }}
              >
                <p className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'نطاق مخصص' : 'Custom range'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 min-w-0">
                    <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'من' : 'From'}
                    </span>
                    <input
                      type="date"
                      value={draftFromDate}
                      onChange={(e) => setDraftFromDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-[11px] rounded-lg border outline-none focus:border-[var(--accent)]"
                      style={inputStyle}
                      aria-label={isAr ? 'من تاريخ' : 'From date'}
                    />
                    <input
                      type="time"
                      value={draftFromTime}
                      onChange={(e) => setDraftFromTime(e.target.value)}
                      className="w-full px-2 py-1.5 text-[11px] rounded-lg border outline-none focus:border-[var(--accent)]"
                      style={inputStyle}
                      aria-label={isAr ? 'من وقت' : 'From time'}
                    />
                  </label>
                  <label className="block space-y-1 min-w-0">
                    <span className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'إلى' : 'To'}
                    </span>
                    <input
                      type="date"
                      value={draftToDate}
                      onChange={(e) => setDraftToDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-[11px] rounded-lg border outline-none focus:border-[var(--accent)]"
                      style={inputStyle}
                      aria-label={isAr ? 'إلى تاريخ' : 'To date'}
                    />
                    <input
                      type="time"
                      value={draftToTime}
                      onChange={(e) => setDraftToTime(e.target.value)}
                      className="w-full px-2 py-1.5 text-[11px] rounded-lg border outline-none focus:border-[var(--accent)]"
                      style={inputStyle}
                      aria-label={isAr ? 'إلى وقت' : 'To time'}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  disabled={!draftFromDate || !draftToDate}
                  onClick={applyCustom}
                  className="unity-btn-primary w-full py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isAr ? 'تطبيق النطاق' : 'Apply range'}
                </button>
              </div>
            )}
          </div>
        </div>
      </GlobalModal>

      <span className="sr-only">{storeName}</span>
    </div>
  );
});

StoreOverviewHeader.displayName = 'StoreOverviewHeader';
