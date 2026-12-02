import React, { useMemo } from 'react';
import { Calendar } from 'lucide-react';
import { usePrefs } from '../../../i18n/PrefsContext';

export interface DayVisitPoint {
  dayEn: string;
  dayAr: string;
  percentage: number;
  highlighted?: boolean;
  /** ISO date when chart is calendar-month (e.g. 2026-12-02) */
  date?: string;
}

interface VisitsByDayChartProps {
  data?: DayVisitPoint[];
}

export const VisitsByDayChart: React.FC<VisitsByDayChartProps> = React.memo(({ data = [] }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';

  const points = data;
  const isMonthAxis = points.length > 7;

  const maxPct = useMemo(() => {
    if (!points || points.length === 0) return 20;
    const maxVal = Math.max(...points.map((p) => p.percentage), 10);
    return Math.ceil(maxVal / 5) * 5 || 20;
  }, [points]);

  const yTicks = useMemo(() => {
    const step = maxPct / 4;
    return [maxPct, Math.round(step * 3), Math.round(step * 2), Math.round(step), 0];
  }, [maxPct]);

  const chartHeight = 150;
  // Wider viewBox for ~28–31 month bars so labels stay readable
  const chartWidth = isMonthAxis ? 620 : 460;
  const plotLeft = 36;
  const plotRight = 10;
  const plotWidth = chartWidth - plotLeft - plotRight;
  const colWidth = points.length > 0 ? plotWidth / points.length : plotWidth;
  const barWidth = Math.max(3, Math.min(isMonthAxis ? 14 : 32, colWidth - (isMonthAxis ? 2 : 6)));

  return (
    <div
      className="u-card p-4 sm:p-5 rounded-[1.25rem] shadow-xs flex flex-col justify-between h-full min-h-[300px] sm:min-h-[320px] w-full"
      style={{ fontFamily: 'var(--font-ui)' }}
    >
      {/* ── Card Header ── */}
      <div className="flex items-center gap-2 mb-3">
        <div className="u-icon-brand w-8 h-8 rounded-xl flex items-center justify-center">
          <Calendar className="w-4 h-4" strokeWidth={1.75} />
        </div>
        <div>
          <h3 className="text-sm font-black leading-tight" style={{ color: 'var(--text)' }}>
            {isAr ? 'الزيارات حسب اليوم' : 'Visits by Day'}
          </h3>
          <p className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'ما هي أيام الشهر الأكثر زيارة في متجرك؟'
              : 'Which days of the month get the most visits?'}
          </p>
        </div>
      </div>

      {/* ── Responsive Day Bar Chart or Clean Empty State ── */}
      {points.length === 0 ? (
        <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
          <div className="u-icon-brand w-10 h-10 rounded-2xl flex items-center justify-center mb-2.5">
            <Calendar className="w-5 h-5 opacity-60" strokeWidth={1.75} />
          </div>
          <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>
            {isAr ? 'لا توجد بيانات زيارات يومية بعد' : 'No daily visit data yet'}
          </p>
          <p className="text-xs mt-1 max-w-[240px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'ستظهر هنا نسب الزيارات لكل يوم من أيام الشهر'
              : 'Day-by-day distribution for the month will appear as visits come in'}
          </p>
        </div>
      ) : (
        <div className="relative w-full overflow-hidden pt-1">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight + 35}`}
            className="w-full h-auto overflow-visible"
          >
            {/* Y Axis Grid Lines & Ticks */}
            {yTicks.map((tick) => {
              const y = chartHeight - (tick / maxPct) * chartHeight + 10;
              return (
                <g key={tick} className="text-slate-700 dark:text-slate-300">
                  <text
                    x={isAr ? chartWidth - 8 : 26}
                    y={y + 3.5}
                    textAnchor={isAr ? 'start' : 'end'}
                    fontSize="10"
                    fontWeight="700"
                    fill="currentColor"
                  >
                    {tick}%
                  </text>
                  <line
                    x1={plotLeft}
                    y1={y}
                    x2={chartWidth - plotRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.2"
                    strokeDasharray="2 3"
                  />
                </g>
              );
            })}

            {/* Day Bars — full month = day numbers 1…N */}
            {points.map((pt, idx) => {
              const x = plotLeft + idx * colWidth + (colWidth - barWidth) / 2;
              const barHeight = (pt.percentage / maxPct) * chartHeight;
              const y = chartHeight - barHeight + 10;
              const label = isAr ? pt.dayAr : pt.dayEn;
              // Month axis: show every other label when crowded (keep ends)
              const showLabel =
                !isMonthAxis ||
                points.length <= 16 ||
                idx === 0 ||
                idx === points.length - 1 ||
                idx % 2 === 0 ||
                pt.highlighted;

              return (
                <g key={pt.date || `${label}-${idx}`} className="cursor-pointer group">
                  {(pt.percentage > 0 || pt.highlighted) && (
                    <text
                      x={x + barWidth / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fontSize={isMonthAxis ? 8 : 11}
                      fontWeight="800"
                      fill="currentColor"
                      className={
                        pt.highlighted
                          ? 'text-purple-700 dark:text-purple-300 font-black'
                          : 'text-slate-900 dark:text-slate-100 font-extrabold'
                      }
                    >
                      {pt.percentage}%
                    </text>
                  )}

                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(2, barHeight)}
                    rx={isMonthAxis ? 3 : 5}
                    fill={
                      pt.highlighted
                        ? 'url(#mondayHighlightGradient)'
                        : 'url(#weekdayGradient)'
                    }
                    className="transition-all duration-150 group-hover:brightness-105"
                  >
                    <title>{`${label}${pt.date ? ` (${pt.date})` : ''}: ${pt.percentage}%`}</title>
                  </rect>

                  {showLabel && (
                    <text
                      x={x + barWidth / 2}
                      y={chartHeight + 24}
                      textAnchor="middle"
                      fontSize={isMonthAxis ? 8.5 : 10.5}
                      fontWeight="700"
                      fill="currentColor"
                      className={
                        pt.highlighted
                          ? 'text-purple-700 dark:text-purple-300 font-black'
                          : 'text-slate-800 dark:text-slate-200 font-bold'
                      }
                    >
                      {label}
                    </text>
                  )}
                </g>
              );
            })}

            <defs>
              <linearGradient id="weekendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#90e0ef" />
                <stop offset="100%" stopColor="#a0c4ff" />
              </linearGradient>
              <linearGradient id="mondayHighlightGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7b2cbf" />
                <stop offset="100%" stopColor="#9d4edd" />
              </linearGradient>
              <linearGradient id="weekdayGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#48cae4" />
                <stop offset="100%" stopColor="#80ed99" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      )}
    </div>
  );
});

VisitsByDayChart.displayName = 'VisitsByDayChart';
