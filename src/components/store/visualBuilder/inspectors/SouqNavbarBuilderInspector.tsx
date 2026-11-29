import React, { useMemo, useState } from 'react';
import { useTenant } from '../../../../context/TenantContext';
import { useToast } from '../../../common/ToastProvider';
import { usePrefs } from '../../../../i18n/PrefsContext';
import {
  readAllThemeSettings,
  writeAllThemeSettings,
} from '../../../../themes/settings/themeSettingsStore';
import { updateThemeSettingsApi } from '../../../../api/tenantApi';
import { isApiEnabled } from '../../../../api/client';
import {
  ensureSouqNavbarTemplateFilled,
  navbarToHeaderPatch,
  type SouqNavbarSettings,
} from '../../../../themes/souqCommon/navbarConfig';
import { SouqNavbarSettingsForm } from '../../themeSettings/SouqNavbarSettingsForm';
import type { SouqNavbarBuilderRegion } from '../../../../themes/souqCommon/components/SouqNavbar';
import {
  readStoreIdentity,
  resolveStoreDisplayName,
} from '../../../../themes/settings/storeIdentity';

const FOUNDATION_THEME_ID = 'theme-souq-global-foundation';

const REGION_TO_SECTION: Record<
  SouqNavbarBuilderRegion,
  'design' | 'logo' | 'nav' | 'icons' | 'colors'
> = {
  logo: 'logo',
  nav: 'nav',
  icons: 'icons',
  mobile: 'nav',
  search: 'icons',
  mega: 'nav',
};

interface SouqNavbarBuilderInspectorProps {
  storeId: string;
  storeName?: string;
  logoUrl?: string;
  value: SouqNavbarSettings;
  onChange: (next: SouqNavbarSettings) => void;
  focusRegion?: SouqNavbarBuilderRegion | null;
  globalHeaderBg?: string;
  globalHeaderText?: string;
  globalIcon?: string;
  globalPrimary?: string;
  categories?: Array<{ id: string; nameEn: string; nameAr: string; url: string }>;
}

/**
 * Page Builder inspector — same form as Customize Themes.
 * Persists settings.navbar + header patch (store_id) + publish.
 */
export const SouqNavbarBuilderInspector: React.FC<SouqNavbarBuilderInspectorProps> = ({
  storeId,
  storeName,
  logoUrl,
  value,
  onChange,
  focusRegion,
  globalHeaderBg,
  globalHeaderText,
  globalIcon,
  globalPrimary,
  categories,
}) => {
  const { activeStore, storeActiveTheme } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const focusSection = focusRegion ? REGION_TO_SECTION[focusRegion] : undefined;

  const themeId = useMemo(() => {
    const tid = storeActiveTheme?.[storeId] || FOUNDATION_THEME_ID;
    return String(tid || FOUNDATION_THEME_ID);
  }, [storeActiveTheme, storeId]);

  const identity = useMemo(
    () => readStoreIdentity(storeId, activeStore || { name: '' }),
    [storeId, activeStore],
  );
  const resolvedName =
    storeName || resolveStoreDisplayName(identity, isAr, activeStore?.name || '');
  const resolvedLogo = logoUrl || String(identity?.logoUrl || activeStore?.logo || '').trim();

  const persist = async () => {
    if (!storeId) return;
    setSaving(true);
    setSavedOk(false);
    try {
      const full = readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>;
      const nextNb = ensureSouqNavbarTemplateFilled(value);
      (full as any).navbar = nextNb;
      full.header = {
        ...(full.header || {}),
        ...navbarToHeaderPatch(nextNb),
      };
      writeAllThemeSettings(storeId, full as any);
      if (isApiEnabled()) {
        await updateThemeSettingsApi(storeId, {
          theme_id: themeId,
          homepage_style: 'Phase 2 — Top Bar + Navbar Showcase',
          settings: {
            navbar: nextNb,
            header: full.header,
          },
          publish: true,
        });
      }
      try {
        window.dispatchEvent(new CustomEvent('unityteck-theme-settings'));
        window.dispatchEvent(new CustomEvent('unityteck-data'));
      } catch {
        /* ignore */
      }
      setSavedOk(true);
      toast(
        isAr ? 'تم حفظ ونشر إعدادات شريط التنقل' : 'Navbar settings saved and published',
        'success',
      );
      window.setTimeout(() => setSavedOk(false), 2500);
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر حفظ شريط التنقل'
            : 'Could not save Navbar',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-0 h-full gap-3">
      <div className="shrink-0 px-0.5">
        <p className="text-[11px] font-black" style={{ color: 'var(--muted)' }}>
          {isAr ? 'المرحلة ٢ · شريط التنقل — ديناميكي' : 'Phase 2 · Navbar — live dynamic'}
        </p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5">
        <SouqNavbarSettingsForm
          storeId={storeId}
          storeName={resolvedName}
          logoUrl={resolvedLogo}
          value={value}
          onChange={onChange}
          onSave={persist}
          saving={saving}
          savedOk={savedOk}
          variant="panel"
          focusSection={focusSection}
          globalHeaderBg={globalHeaderBg}
          globalHeaderText={globalHeaderText}
          globalIcon={globalIcon}
          globalPrimary={globalPrimary}
          categories={categories}
        />
      </div>
      <button
        type="button"
        onClick={() => void persist()}
        disabled={saving}
        className="unity-btn-primary shrink-0 w-full py-2.5 rounded-xl text-xs font-black disabled:opacity-60"
      >
        {saving
          ? isAr
            ? 'جارٍ الحفظ…'
            : 'Saving…'
          : savedOk
            ? isAr
              ? 'تم الحفظ'
              : 'Saved'
            : isAr
              ? 'حفظ ونشر'
              : 'Save & Publish'}
      </button>
    </div>
  );
};
