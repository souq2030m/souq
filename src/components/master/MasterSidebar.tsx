import React, { useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { labelForNav, MASTER_NAV_KEYS } from '../../i18n/nav';
import { usePermissions } from '../../hooks/usePermissions';
import { SaudiSidebarFooter } from '../common/SaudiSidebarFooter';
import {
  LayoutDashboard,
  Store,
  Users,
  Layers,
  FileText,
  Settings,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Crown,
  Coins,
  Headphones,
  ShieldCheck,
  Bell,
  BookOpen,
  Sparkles,
  Search,
  ChevronDown,
  SlidersHorizontal,
} from 'lucide-react';
import { SouqEMakkahLogo, SouqEMakkahMark } from '../common/SouqEMakkahLogo';

interface MasterSidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

type MasterSubItem = { id: string; labelEn: string; labelAr: string };

/**
 * M2 — Master Sidebar (docs/21).
 * Brand · PNG-order nav · Holst active · Saudi footer (shared).
 * Desktop: collapse rail · Mobile: off-canvas drawer.
 *
 * Contrast lock: never use Tailwind slate/purple text utilities inside the dark
 * aside — light-theme remaps (`text-slate-400` → `--muted` = portal-900) make
 * submenu labels invisible on Holst navy.
 */
export const MasterSidebar: React.FC<MasterSidebarProps> = ({
  currentTab,
  onSelectTab,
  mobileOpen = false,
  onMobileClose,
}) => {
  const { stores } = useTenant();
  const { t, locale } = usePrefs();
  const isAr = locale === 'ar';
  const navTitle = (id: string) => labelForNav(locale, MASTER_NAV_KEYS, id);
  const { canTab } = usePermissions();
  const [collapsed, setCollapsed] = useState(false);

  const seoSubMenu = useMemo<MasterSubItem[]>(
    () => [
      { id: 'seo-overview', labelEn: 'SEO Overview', labelAr: 'نظرة عامة على السيو' },
      { id: 'seo-advisor', labelEn: 'AI SEO Advisor', labelAr: 'المستشار الذكي للسيو' },
      { id: 'seo-providers', labelEn: 'SEO Providers', labelAr: 'مزودو السيو والذكاء' },
      { id: 'seo-api-settings', labelEn: 'SEO API Settings', labelAr: 'إعدادات واجهات السيو' },
      { id: 'merchant-seo', labelEn: 'Merchant SEO Management', labelAr: 'إدارة سيو التجار' },
      { id: 'product-seo', labelEn: 'Product SEO Management', labelAr: 'إدارة سيو المنتجات' },
      { id: 'aeo-management', labelEn: 'AEO Management', labelAr: 'إدارة إجابات الذكاء' },
      { id: 'geo-management', labelEn: 'GEO Management', labelAr: 'محركات التوليد' },
      { id: 'technical-seo', labelEn: 'Technical SEO', labelAr: 'السيو التقني والزحف' },
      { id: 'speed-optimization', labelEn: 'Speed Optimization', labelAr: 'تسريع المتجر والأداء' },
      { id: 'backlink-management', labelEn: 'Backlink Management', labelAr: 'الروابط الخلفية والسمعة' },
      { id: 'keyword-research', labelEn: 'Keyword Research', labelAr: 'بحث الكلمات المفتاحية' },
      { id: 'competitor-analysis', labelEn: 'Competitor Analysis', labelAr: 'تحليل المنافسين' },
      { id: 'schema-management', labelEn: 'Schema Management', labelAr: 'البيانات المنظمة' },
      { id: 'sitemap-indexing', labelEn: 'Sitemap & Indexing', labelAr: 'خرائط الموقع والأرشفة' },
      { id: 'seo-reports', labelEn: 'SEO Reports', labelAr: 'تقارير السيو الشاملة' },
      { id: 'seo-automation', labelEn: 'SEO Automation', labelAr: 'أتمتة السيو والجدولة' },
      { id: 'seo-logs', labelEn: 'SEO Logs', labelAr: 'سجلات عمليات السيو' },
      { id: 'seo-global-settings', labelEn: 'SEO Global Settings', labelAr: 'إعدادات السيو العامة' },
    ],
    [],
  );

  const aiSubMenu = useMemo<MasterSubItem[]>(
    () => [
      { id: 'ai-providers', labelEn: 'AI Providers', labelAr: 'مزودو الذكاء الاصطناعي' },
      { id: 'gemini-settings', labelEn: 'Gemini API Settings', labelAr: 'إعدادات واجهة جيميني' },
      { id: 'ai-studio', labelEn: 'AI Image Studio', labelAr: 'استوديو الصور بالذكاء الاصطناعي' },
      { id: 'ai-usage', labelEn: 'AI Usage & Credits', labelAr: 'الاستخدام والرصيد' },
      { id: 'merchant-ai-limits', labelEn: 'Merchant AI Limits', labelAr: 'حدود التجار' },
      { id: 'ai-history', labelEn: 'AI Generation History', labelAr: 'سجل التوليد' },
    ],
    [],
  );

  const isSeoActive = useMemo(
    () => currentTab === 'seo' || seoSubMenu.some((sub) => sub.id === currentTab),
    [currentTab, seoSubMenu],
  );

  const isAiActive = useMemo(
    () =>
      currentTab === 'ai-management' ||
      currentTab === 'openai-ai' ||
      aiSubMenu.some((sub) => sub.id === currentTab),
    [currentTab, aiSubMenu],
  );

  /** Accordion: only the section for the active tab stays open (avoids empty-looking tall gaps). */
  const [aiExpanded, setAiExpanded] = useState(isAiActive);
  const [seoExpanded, setSeoExpanded] = useState(isSeoActive);

  useEffect(() => {
    if (isAiActive) {
      setAiExpanded(true);
      setSeoExpanded(false);
    } else if (isSeoActive) {
      setSeoExpanded(true);
      setAiExpanded(false);
    }
  }, [isAiActive, isSeoActive]);

  const selectTab = (tab: string) => {
    onSelectTab(tab);
    onMobileClose?.();
  };

  useEffect(() => {
    if (mobileOpen) setCollapsed(false);
  }, [mobileOpen]);

  const navItems = useMemo(() => {
    /** SOUQ PLUS Phase 1 — primary Master sections (ops via Platform Settings). */
    const phase1 = [
      { id: 'dashboard', icon: LayoutDashboard, showChevron: false },
      { id: 'control-center', icon: SlidersHorizontal, showChevron: false },
      { id: 'accounts', icon: Users, showChevron: true },
      { id: 'stores', icon: Store, count: stores.length, showChevron: false },
      { id: 'plans', icon: Crown, showChevron: false },
      { id: 'services-points', icon: Coins, showChevron: false },
      { id: 'integrations', icon: Layers, showChevron: true },
      { id: 'ai-management', icon: Sparkles, showChevron: true, isAiSection: true },
      { id: 'seo', icon: Search, showChevron: true, isSeoSection: true },
      { id: 'support', icon: Headphones, showChevron: true },
      { id: 'blog', icon: BookOpen, showChevron: false },
      { id: 'reports', icon: FileText, showChevron: true },
      { id: 'security', icon: ShieldCheck, showChevron: true },
      { id: 'notifications', icon: Bell, showChevron: false },
      { id: 'settings', icon: Settings, showChevron: true },
    ];
    return phase1.filter((item) => canTab(item.id, 'master'));
  }, [stores.length, canTab]);

  const renderSubNav = (
    items: MasterSubItem[],
    tone: 'ai' | 'seo',
  ) => (
    <div
      className={`master-subnav master-subnav--${tone} ps-3 pe-1 py-1 space-y-0.5 ms-4 my-0.5`}
      role="group"
      aria-label={tone === 'ai' ? navTitle('ai-management') : navTitle('seo')}
    >
      {items.map((sub) => {
        const isSubActive = currentTab === sub.id;
        return (
          <button
            key={sub.id}
            type="button"
            onClick={() => selectTab(sub.id)}
            className={`master-subnav-item w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors text-start cursor-pointer ${
              isSubActive ? 'master-subnav-item--active' : ''
            }`}
            aria-current={isSubActive ? 'page' : undefined}
          >
            <span className="truncate" lang={locale}>
              {isAr ? sub.labelAr : sub.labelEn}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          className="unity-mobile-nav-backdrop lg:hidden"
          aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
          onClick={onMobileClose}
        />
      ) : null}
      <aside
        className="unity-aside flex flex-col shrink-0 select-none border-e transition-[width] duration-200 max-lg:pointer-events-auto"
        style={{
          width: collapsed ? '3.5rem' : '16rem',
          borderColor: 'var(--portal-800)',
          fontFamily: 'var(--font-ui)',
          overflow: 'hidden',
        }}
        data-chrome="master-sidebar"
        data-collapsed={collapsed ? 'true' : 'false'}
        data-mobile-drawer="true"
        data-mobile-open={mobileOpen ? 'true' : 'false'}
      >
        <div
          className="relative min-h-[72px] px-3 py-2.5 flex items-center justify-center border-b shrink-0"
          style={{ borderColor: 'var(--portal-800)' }}
          title={isAr ? 'منصة سوق' : 'Souq Platform'}
        >
          {collapsed ? <SouqEMakkahMark isAr={isAr} /> : <SouqEMakkahLogo isAr={isAr} />}
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches) {
                onMobileClose?.();
                return;
              }
              setCollapsed((v) => !v);
            }}
            className="unity-sidebar-toggle absolute end-3 top-1/2 -translate-y-1/2 shrink-0"
            aria-label={
              isAr
                ? (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches
                    ? 'إغلاق القائمة'
                    : collapsed
                      ? 'توسيع الشريط الجانبي'
                      : 'طي الشريط الجانبي')
                : (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023.98px)').matches
                    ? 'Close menu'
                    : collapsed
                      ? 'Expand sidebar'
                      : 'Collapse sidebar')
            }
          >
            <X className="w-4 h-4 lg:hidden" aria-hidden />
            <span className="hidden lg:inline-flex">
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4 rtl:rotate-180" aria-hidden />
              ) : (
                <PanelLeftClose className="w-4 h-4 rtl:rotate-180" aria-hidden />
              )}
            </span>
          </button>
        </div>

        <nav
          className="flex-1 overflow-y-auto overscroll-y-contain touch-pan-y py-2 px-1.5 space-y-0.5 custom-sidebar-scroll min-h-0"
          aria-label={t('masterAdmin')}
          data-locale={locale}
          lang={locale}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isAiSection = Boolean((item as { isAiSection?: boolean }).isAiSection);
            const isSeoSection = Boolean((item as { isSeoSection?: boolean }).isSeoSection);
            const isActive = isAiSection ? isAiActive : isSeoSection ? isSeoActive : currentTab === item.id;

            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (isAiSection) {
                      if (collapsed) {
                        setCollapsed(false);
                        setAiExpanded(true);
                        setSeoExpanded(false);
                        selectTab('gemini-settings');
                      } else if (aiExpanded) {
                        setAiExpanded(false);
                      } else {
                        setAiExpanded(true);
                        setSeoExpanded(false);
                        if (!isAiActive) selectTab('gemini-settings');
                      }
                    } else if (isSeoSection) {
                      if (collapsed) {
                        setCollapsed(false);
                        setSeoExpanded(true);
                        setAiExpanded(false);
                        selectTab('seo-overview');
                      } else if (seoExpanded) {
                        setSeoExpanded(false);
                      } else {
                        setSeoExpanded(true);
                        setAiExpanded(false);
                        if (!isSeoActive) selectTab('seo-overview');
                      }
                    } else {
                      selectTab(item.id);
                    }
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={isAiSection ? aiExpanded : isSeoSection ? seoExpanded : undefined}
                  title={collapsed ? navTitle(item.id) : undefined}
                  className={`w-full flex items-center gap-2.5 transition-all cursor-pointer ${
                    collapsed ? 'justify-center px-0' : 'justify-between'
                  } ${isActive ? 'unity-nav-active' : 'unity-nav-idle'}`}
                  style={{ borderRadius: 'var(--radius-ctrl)' }}
                >
                  <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center' : ''}`}>
                    <Icon
                      className="shrink-0"
                      style={{
                        width: 'var(--sidebar-nav-icon-size, 1.125rem)',
                        height: 'var(--sidebar-nav-icon-size, 1.125rem)',
                        color: isActive ? 'var(--active-fg)' : 'var(--sidebar-idle-icon, var(--portal-400))',
                      }}
                      strokeWidth={isActive ? 2.25 : 2}
                    />
                    {!collapsed && (
                      <span className="truncate" lang={locale}>
                        {navTitle(item.id)}
                      </span>
                    )}
                  </div>
                  {!collapsed && item.count !== undefined ? (
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0 tabular-nums"
                      style={{
                        background: isActive
                          ? 'color-mix(in srgb, #000 22%, transparent)'
                          : 'var(--portal-800)',
                        color: isActive ? 'var(--active-fg)' : 'var(--portal-200)',
                      }}
                    >
                      {item.count}
                    </span>
                  ) : !collapsed && (isAiSection || isSeoSection) ? (
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
                        (isAiSection ? aiExpanded : seoExpanded) ? '' : '-rotate-90 rtl:rotate-90'
                      }`}
                      aria-hidden
                    />
                  ) : !collapsed && (item as { showChevron?: boolean }).showChevron ? (
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 opacity-35 rtl:rotate-180 ${isActive ? 'opacity-80' : ''}`}
                      aria-hidden
                    />
                  ) : null}
                </button>

                {isAiSection && aiExpanded && !collapsed ? renderSubNav(aiSubMenu, 'ai') : null}
                {isSeoSection && seoExpanded && !collapsed ? renderSubNav(seoSubMenu, 'seo') : null}
              </React.Fragment>
            );
          })}
        </nav>

        {!collapsed && <SaudiSidebarFooter />}
      </aside>
    </>
  );
};
