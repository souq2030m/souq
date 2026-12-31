import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePrefs } from '../../../i18n/PrefsContext';
import { Loader2, RefreshCw } from 'lucide-react';
import {
  preloadVisualThemeBuilder,
  resetVisualThemeBuilderPreload,
} from './preloadVisualBuilder';

/**
 * Loader while VisualThemeBuilder chunk loads.
 */
export const ThemeBuilderLoadingShell: React.FC = () => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 4000);
    void preloadVisualThemeBuilder().catch(() => {
      /* retry UI below */
    });
    return () => window.clearTimeout(t);
  }, []);

  const shell = (
    <div
      className="fixed inset-0 z-[99999] flex flex-col items-center justify-center gap-4 select-none"
      dir={isAr ? 'rtl' : 'ltr'}
      style={{
        fontFamily: 'var(--font-ui)',
        background: 'var(--bg, #e2f4f0)',
        color: 'var(--text)',
      }}
      aria-busy="true"
      aria-live="polite"
      role="status"
      aria-label={isAr ? 'جاري تحميل محرر الصفحات' : 'Loading page builder'}
      data-theme-builder-loading="1"
    >
      <div
        className="rounded-2xl border px-6 py-8 shadow-sm flex flex-col items-center gap-3 max-w-sm w-[min(92vw,24rem)]"
        style={{ background: 'var(--surface, #fff)', borderColor: 'var(--border, #e2e8f0)' }}
      >
        <Loader2
          className="w-8 h-8 animate-spin shrink-0"
          style={{ color: 'var(--accent, #0f172a)' }}
          aria-hidden
        />
        <p className="text-sm font-bold text-center m-0">
          {isAr ? 'جاري فتح محرر الصفحات…' : 'Opening page builder…'}
        </p>
        <p className="text-[11px] text-center m-0" style={{ color: 'var(--muted, #64748b)' }}>
          {isAr
            ? 'الشريط العلوي والطبقات تظهر فور اكتمال التحميل'
            : 'Top Bar and layers appear as soon as the editor loads'}
        </p>
        {slow ? (
          <button
            type="button"
            onClick={() => {
              resetVisualThemeBuilderPreload();
              window.location.reload();
            }}
            className="mt-1 px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
            style={{ background: 'var(--portal-cta, #0f172a)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        ) : null}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(shell, document.body);
  }
  return shell;
};
