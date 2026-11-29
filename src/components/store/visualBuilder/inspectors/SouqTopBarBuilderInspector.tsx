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
  normalizeSouqTopBarSettings,
  type SouqTopBarSettings,
} from '../../../../themes/souqCommon/topBarConfig';
import { SouqTopBarSettingsForm } from '../../themeSettings/SouqTopBarSettingsForm';

const FOUNDATION_THEME_ID = 'theme-souq-global-foundation';

interface SouqTopBarBuilderInspectorProps {
  value: SouqTopBarSettings;
  onChange: (next: SouqTopBarSettings) => void;
  visible?: boolean;
  onToggleVisible?: (visible: boolean) => void;
  focusSection?: 'design' | 'messages' | 'utility' | 'style' | 'motion' | 'more';
}

/**
 * Page Builder inspector for Phase-1 Top Bar — same full form as Customize Themes.
 * Saves into store_themes.settings.topBar (store_id isolated) + publishes.
 */
export const SouqTopBarBuilderInspector: React.FC<SouqTopBarBuilderInspectorProps> = ({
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

  const persist = async () => {
    if (!storeId) return;
    setSaving(true);
    setSavedOk(false);
    try {
      const full = readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>;
      const nextTopBar = { ...value, enabled: visible !== false ? value.enabled : false };
      (full as any).topBar = nextTopBar;
      full.header = {
        ...(full.header || {}),
        hideTopBar: !nextTopBar.enabled,
        darkTopBar: nextTopBar.darkTopBar,
        hideImportantLinks: nextTopBar.hideImportantLinks,
        hideSocial: nextTopBar.hideSocialLinks,
      };
      // Keep legacy announcementBar in sync for older readers (zero invent — same messages)
      full.announcementBar = {
        ...(full.announcementBar || {}),
        enabled: nextTopBar.enabled,
        bgColor: nextTopBar.bgColor,
        textColor: nextTopBar.textColor,
        desktopVersion: nextTopBar.desktopVersion,
        mobileVersion: nextTopBar.mobileVersion,
        messages: (nextTopBar.messages || []).map((m) => ({
          id: m.id,
          text: m.textEn,
          textEn: m.textEn,
          textAr: m.textAr,
          icon: m.icon,
          link: m.linkUrl,
          active: m.active,
        })),
      };
      writeAllThemeSettings(storeId, full as any);
      if (isApiEnabled()) {
        await updateThemeSettingsApi(storeId, {
          theme_id: themeId,
          settings: {
            topBar: nextTopBar,
            header: full.header,
            announcementBar: full.announcementBar,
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
        isAr ? 'تم حفظ ونشر إعدادات الشريط العلوي' : 'Top Bar settings saved and published',
        'success',
      );
      window.setTimeout(() => setSavedOk(false), 2500);
    } catch (err) {
      toast(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر حفظ الشريط العلوي'
            : 'Could not save Top Bar',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3" data-souq-topbar-builder-inspector>
      <div
        className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div className="min-w-0">
          <p className="text-xs font-black" style={{ color: 'var(--text)' }}>
            {isAr ? 'الشريط العلوي — محرر الصفحة' : 'Top Bar — Page Builder'}
          </p>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'نفس حقول تخصيص الثيم: الرسائل، الألوان، الحركة، العد التنازلي، والجوال'
              : 'Same Customize Themes fields: messages, colors, motion, countdown, mobile'}
          </p>
        </div>
        {onToggleVisible ? (
          <label className="inline-flex items-center gap-1.5 text-[10px] font-bold cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={visible !== false}
              onChange={(e) => onToggleVisible(e.target.checked)}
              className="accent-[color:var(--accent)]"
            />
            <span>{isAr ? 'إظهار' : 'Visible'}</span>
          </label>
        ) : null}
      </div>

      <SouqTopBarSettingsForm
        storeId={storeId}
        value={normalizeSouqTopBarSettings({ topBar: value })}
        onChange={onChange}
        onSave={persist}
        saving={saving}
        savedOk={savedOk}
        variant="panel"
        focusSection={focusSection}
      />
    </div>
  );
};
