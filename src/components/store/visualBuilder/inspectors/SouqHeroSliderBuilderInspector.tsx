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
  ensureSouqHeroSliderTemplateFilled,
  type SouqHeroSliderSettings,
} from '../../../../themes/souqCommon/heroSliderConfig';
import { SouqHeroSliderSettingsForm } from '../../themeSettings/SouqHeroSliderSettingsForm';

const FOUNDATION_THEME_ID = 'theme-souq-global-foundation';

interface Props {
  value: SouqHeroSliderSettings;
  onChange: (next: SouqHeroSliderSettings) => void;
  visible?: boolean;
  onToggleVisible?: (visible: boolean) => void;
  focusSection?: 'design' | 'slides' | 'motion' | 'button' | 'more';
}

export const SouqHeroSliderBuilderInspector: React.FC<Props> = ({
  value,
  onChange,
  visible = true,
  onToggleVisible,
  focusSection,
}) => {
  const { activeStore, storeActiveTheme } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || 'store-souq-default';
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  const themeId = useMemo(() => {
    const tid = storeActiveTheme?.[storeId] || FOUNDATION_THEME_ID;
    return String(tid || FOUNDATION_THEME_ID);
  }, [storeActiveTheme, storeId]);

  const full = useMemo(
    () => readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>,
    [storeId, activeStore, value],
  );
  const branding = (full.branding || {}) as Record<string, any>;
  const colors = (full.colors || {}) as Record<string, any>;

  const persist = async () => {
    if (!storeId) return;
    setSaving(true);
    setSavedOk(false);
    try {
      const nextFull = readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<
        string,
        any
      >;
      const nextHero = {
        ...ensureSouqHeroSliderTemplateFilled(value),
        enabled: visible !== false ? value.enabled : false,
      };
      (nextFull as any).heroSlider = nextHero;
      writeAllThemeSettings(storeId, nextFull as any, themeId, { syncApi: false });
      if (isApiEnabled()) {
        await updateThemeSettingsApi(storeId, { settings: nextFull, theme_id: themeId });
      }
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId } }),
      );
      setSavedOk(true);
      toast(isAr ? 'تم حفظ السلايدر' : 'Slider saved', 'success');
    } catch (e: any) {
      toast(
        isAr ? 'تعذر حفظ السلايدر' : e?.message || 'Could not save slider',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3" data-souq-hero-builder-inspector="1">
      {onToggleVisible ? (
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={visible !== false}
            onChange={(e) => onToggleVisible(e.target.checked)}
          />
          {isAr ? 'إظهار القسم في الصفحة' : 'Show section on page'}
        </label>
      ) : null}
      <SouqHeroSliderSettingsForm
        storeId={storeId}
        value={ensureSouqHeroSliderTemplateFilled(value)}
        onChange={onChange}
        onSave={persist}
        saving={saving}
        savedOk={savedOk}
        focusSection={focusSection}
        globalPrimary={String(branding.primaryColor || '#0f766e')}
        globalButtonBg={String(colors.buttonBgColor || branding.primaryColor || '#0f766e')}
        globalButtonText={String(colors.buttonTextColor || '#ffffff')}
      />
    </div>
  );
};
