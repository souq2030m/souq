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
  ensureSouqTopProductsTemplateFilled,
  ensureSouqUpcomingProductsTemplateFilled,
  filterSouqTopProducts,
  filterSouqUpcomingProducts,
  type SouqProductRailSettings,
} from '../../../../themes/souqCommon/souqProductSectionsConfig';
import { SouqProductRailSettingsForm } from '../../themeSettings/SouqProductRailSettingsForm';

const FOUNDATION_THEME_ID = 'theme-souq-global-foundation';

interface Props {
  kind: 'top' | 'upcoming';
  value: SouqProductRailSettings;
  onChange: (next: SouqProductRailSettings) => void;
  visible?: boolean;
  onToggleVisible?: (visible: boolean) => void;
}

export const SouqProductRailBuilderInspector: React.FC<Props> = ({
  kind,
  value,
  onChange,
  visible = true,
  onToggleVisible,
}) => {
  const { activeStore, storeActiveTheme, currentProducts } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || 'store-souq-default';
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const settingsKey = kind === 'top' ? 'topProducts' : 'upcomingProducts';
  const ensure = kind === 'top' ? ensureSouqTopProductsTemplateFilled : ensureSouqUpcomingProductsTemplateFilled;

  const themeId = useMemo(() => {
    const tid = storeActiveTheme?.[storeId] || FOUNDATION_THEME_ID;
    return String(tid || FOUNDATION_THEME_ID);
  }, [storeActiveTheme, storeId]);

  const full = useMemo(
    () => readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>,
    [storeId, activeStore, value],
  );
  const colors = (full.colors || {}) as Record<string, any>;
  const catalog = Array.isArray(currentProducts) ? (currentProducts as any[]) : [];
  const previewProducts =
    kind === 'top'
      ? filterSouqTopProducts(catalog, value.limit || 8)
      : filterSouqUpcomingProducts(catalog, value.limit || 8);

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
        ...ensure(value),
        enabled: visible !== false ? value.enabled : false,
      };
      (nextFull as any)[settingsKey] = next;
      writeAllThemeSettings(storeId, nextFull as any, themeId, { syncApi: false });
      if (isApiEnabled()) {
        await updateThemeSettingsApi(storeId, { settings: nextFull, theme_id: themeId });
      }
      window.dispatchEvent(
        new CustomEvent('unityteck-theme-settings', { detail: { storeId } }),
      );
      setSavedOk(true);
      toast(
        isAr
          ? kind === 'top'
            ? 'تم حفظ أفضل المنتجات'
            : 'تم حفظ المنتجات القادمة'
          : kind === 'top'
            ? 'Top products saved'
            : 'Upcoming products saved',
        'success',
      );
    } catch (e: any) {
      toast(isAr ? 'تعذر الحفظ' : e?.message || 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3" data-souq-product-rail-inspector={kind}>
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
      <SouqProductRailSettingsForm
        kind={kind}
        storeId={storeId}
        value={ensure(value)}
        onChange={onChange}
        products={previewProducts}
        onSave={persist}
        saving={saving}
        savedOk={savedOk}
        globalPrimary={String(colors.primaryColor || colors.light?.primary || '#2d0a4e')}
        globalAccent={String(colors.promoLabelBgColor || colors.light?.promoLabelBg || '#06b6d4')}
        globalButtonBg={String(colors.buttonBgColor || colors.light?.buttonBg || '#2d0a4e')}
        globalButtonText={String(colors.buttonTextColor || colors.light?.buttonText || '#ffffff')}
      />
    </div>
  );
};

export default SouqProductRailBuilderInspector;
