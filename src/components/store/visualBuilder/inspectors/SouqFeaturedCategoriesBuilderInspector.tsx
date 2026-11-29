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
  ensureSouqFeaturedCategoriesTemplateFilled,
  type SouqFeaturedCategoriesSettings,
} from '../../../../themes/souqCommon/featuredCategoriesConfig';
import { SouqFeaturedCategoriesSettingsForm } from '../../themeSettings/SouqFeaturedCategoriesSettingsForm';

const FOUNDATION_THEME_ID = 'theme-souq-global-foundation';

interface Props {
  value: SouqFeaturedCategoriesSettings;
  onChange: (next: SouqFeaturedCategoriesSettings) => void;
  visible?: boolean;
  onToggleVisible?: (visible: boolean) => void;
}

export const SouqFeaturedCategoriesBuilderInspector: React.FC<Props> = ({
  value,
  onChange,
  visible = true,
  onToggleVisible,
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
      const next = {
        ...ensureSouqFeaturedCategoriesTemplateFilled(value),
        enabled: visible !== false ? value.enabled : false,
      };
      (nextFull as any).featuredCategories = next;
      writeAllThemeSettings(storeId, nextFull as any, themeId, { syncApi: false });
      if (isApiEnabled()) {
        await updateThemeSettingsApi(storeId, { settings: nextFull, theme_id: themeId });
      }
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId } }),
      );
      setSavedOk(true);
      toast(isAr ? 'تم حفظ التصنيفات' : 'Categories saved', 'success');
    } catch (e: any) {
      toast(
        isAr ? 'تعذر حفظ التصنيفات' : e?.message || 'Could not save categories',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3" data-souq-featured-cats-inspector="1">
      {onToggleVisible ? (
        <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={visible !== false}
            onChange={(e) => onToggleVisible(e.target.checked)}
          />
          {isAr ? 'إظهار القسم' : 'Show section'}
        </label>
      ) : null}
      <SouqFeaturedCategoriesSettingsForm
        storeId={storeId}
        value={ensureSouqFeaturedCategoriesTemplateFilled(value)}
        onChange={onChange}
        onSave={persist}
        saving={saving}
        savedOk={savedOk}
        globalPrimary={String(colors.primaryColor || colors.light?.primary || '#0f172a')}
        globalAccent={String(colors.promoLabelBgColor || colors.light?.promoLabelBg || '#06b6d4')}
        globalBg={String(colors.primaryBgColor || colors.light?.background || '#f8fafc')}
        globalText={String(colors.mainTextColor || colors.light?.text || '#0f172a')}
      />
    </div>
  );
};

export default SouqFeaturedCategoriesBuilderInspector;
