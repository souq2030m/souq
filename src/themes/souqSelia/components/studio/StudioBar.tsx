import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BarChart3,
  Eraser,
  Eye,
  EyeOff,
  ExternalLink,
  Globe,
  History,
  Layers,
  ListTree,
  Menu,
  Monitor,
  Redo2,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from 'lucide-react';
import { Locale, StorePageRoute, UserRole, ViewportMode } from '../../types/theme';

export type CustomizerTab = 'brand' | 'navigation' | 'hero' | 'sections' | 'roles' | 'analytics';

export type StudioHistoryRow = {
  id: string;
  label: string;
  at: string;
  pastIndex: number;
};

interface StudioBarProps {
  locale: Locale;
  viewport: ViewportMode;
  role: UserRole;
  drawerOpen: boolean;
  activeTab: CustomizerTab;
  activePage: StorePageRoute;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  revisionsCount: number;
  /** Customer storefront URL — open after Publish to verify live changes */
  liveViewUrl?: string;
  hideEditBars?: boolean;
  onToggleHideEditBars?: () => void;
  /** Elementor-style undo / redo / history */
  canUndo?: boolean;
  canRedo?: boolean;
  historyEntries?: StudioHistoryRow[];
  onUndo?: () => void;
  onRedo?: () => void;
  onJumpHistory?: (pastIndex: number) => void;
  /** Clear current section style edits / selection */
  onClearEditing?: () => void;
  clearEditingEnabled?: boolean;
  onChangePage: (page: StorePageRoute) => void;
  onOpenBackupRestore: () => void;
  onChangeViewport: (v: ViewportMode) => void;
  onToggleLocale: () => void;
  onChangeRole: (r: UserRole) => void;
  onOpenCustomizer: (tab: CustomizerTab) => void;
  onCloseCustomizer: () => void;
}

const PAGE_OPTIONS: { id: StorePageRoute; label: string; ar: string }[] = [
  { id: 'home', label: 'Home Page', ar: 'الرئيسية' },
  { id: 'shop', label: 'Shop Page', ar: 'صفحة المتجر' },
  { id: 'category', label: 'Category Page', ar: 'صفحة التصنيف' },
  { id: 'product', label: 'Single Product', ar: 'صفحة المنتج' },
  { id: 'cart', label: 'Cart Page', ar: 'السلة' },
  { id: 'checkout', label: 'Checkout Page', ar: 'إتمام الطلب' },
  { id: 'thank_you', label: 'Thank You Page', ar: 'تأكيد الطلب' },
  { id: 'profile', label: 'Customer Profile', ar: 'الملف الشخصي' },
  { id: 'tracking', label: 'Order Tracking', ar: 'تتبع الطلب' },
  { id: 'policy_refund', label: 'Refund Policy', ar: 'سياسة الاسترجاع' },
  { id: 'policy_privacy', label: 'Privacy Policy', ar: 'الخصوصية' },
  { id: 'policy_terms', label: 'Terms of Service', ar: 'الشروط' },
];

export const StudioBar: React.FC<StudioBarProps> = ({
  locale,
  viewport,
  role,
  drawerOpen,
  activeTab,
  activePage,
  publishedVersion,
  hasUnpublishedChanges,
  revisionsCount,
  liveViewUrl,
  hideEditBars = false,
  onToggleHideEditBars,
  canUndo = false,
  canRedo = false,
  historyEntries = [],
  onUndo,
  onRedo,
  onJumpHistory,
  onClearEditing,
  clearEditingEnabled = false,
  onChangePage,
  onOpenBackupRestore,
  onChangeViewport,
  onToggleLocale,
  onChangeRole,
  onOpenCustomizer,
  onCloseCustomizer,
}) => {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!historyOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!historyRef.current?.contains(e.target as Node)) setHistoryOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [historyOpen]);

  // Real customers: zero studio chrome (no "become merchant" escape hatch).
  if (role === 'customer') {
    return null;
  }

  return (
    <div dir="ltr" className="sticky top-0 z-40 w-full bg-white dark:bg-[#0D0E10] text-xs text-neutral-800 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-800">
      {/* Main Zero-Overlap Top Bar */}
      <div className="flex h-12 w-full items-center justify-between gap-2 px-2.5 sm:px-4">
        {/* Left: Workspace Context + Multi-Page Switcher + Elementor Undo/Redo */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="hidden lg:inline font-semibold text-neutral-950 dark:text-white whitespace-nowrap">
            Selia Theme Studio
          </span>
          <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700 hidden lg:inline">
            /
          </span>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2 h-8 min-w-0 max-w-[148px] sm:max-w-none">
            <Layers className="h-3.5 w-3.5 text-[var(--theme-primary)] shrink-0" aria-hidden="true" />
            <select
              aria-label="Active Storefront Page"
              value={activePage}
              onChange={(e) => onChangePage(e.target.value as StorePageRoute)}
              className="w-full bg-transparent text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none cursor-pointer truncate"
            >
              {PAGE_OPTIONS.map((p) => (
                <option key={p.id} value={p.id} className="bg-white dark:bg-neutral-900">
                  {locale === 'ar' ? p.ar : p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Elementor-style Undo / Redo / History / Clear */}
          <div className="relative flex items-center gap-0.5 shrink-0" ref={historyRef}>
            <button
              type="button"
              disabled={!canUndo || !onUndo}
              onClick={() => onUndo?.()}
              title={locale === 'ar' ? 'تراجع (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canRedo || !onRedo}
              onClick={() => onRedo?.()}
              title={locale === 'ar' ? 'إعادة (Ctrl+Y)' : 'Redo (Ctrl+Y / Ctrl+Shift+Z)'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen((o) => !o)}
              aria-expanded={historyOpen}
              title={locale === 'ar' ? 'سجل التعديلات' : 'History panel'}
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2 font-medium cursor-pointer ${
                historyOpen
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <ListTree className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{locale === 'ar' ? 'سجل' : 'History'}</span>
              <span className="font-theme-mono text-[10px] opacity-70">{historyEntries.length}</span>
            </button>
            {onClearEditing && (
              <button
                type="button"
                disabled={!clearEditingEnabled}
                onClick={() => onClearEditing()}
                title={locale === 'ar' ? 'مسح التحرير' : 'Clear Editing'}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/30 px-2 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 disabled:opacity-35 cursor-pointer"
              >
                <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{locale === 'ar' ? 'مسح' : 'Clear'}</span>
              </button>
            )}

            {historyOpen && (
              <div className="absolute start-0 top-[calc(100%+6px)] z-50 w-[min(320px,90vw)] rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12141a] shadow-lg overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 px-3 py-2">
                  <p className="text-[11px] font-semibold">
                    {locale === 'ar' ? 'سجل الخطوات' : 'Edit History'}
                  </p>
                  <span className="text-[9.5px] text-neutral-500">
                    {locale === 'ar' ? 'انقر للرجوع' : 'Click a step to restore'}
                  </span>
                </div>
                {historyEntries.length === 0 ? (
                  <p className="px-3 py-4 text-[11px] text-neutral-500">
                    {locale === 'ar' ? 'لا توجد خطوات بعد' : 'No history steps yet'}
                  </p>
                ) : (
                  <ul className="max-h-56 overflow-y-auto py-1">
                    {historyEntries.map((row) => (
                      <li key={row.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onJumpHistory?.(row.pastIndex);
                            setHistoryOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-start hover:bg-neutral-50 dark:hover:bg-neutral-900 cursor-pointer"
                        >
                          <span className="text-[11px] font-medium truncate">{row.label}</span>
                          <span className="font-theme-mono text-[9.5px] text-neutral-500 shrink-0">
                            {row.at}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center: Responsive Viewport Preview Controls (Desktop XL+) */}
        <div className="hidden xl:flex items-center gap-1 rounded-md bg-neutral-100 dark:bg-neutral-900 p-0.5 border border-neutral-200 dark:border-neutral-800">
          {(
            [
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'tablet', label: 'Tablet', icon: Tablet },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = viewport === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeViewport(item.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Zero-Overlap Compact Mobile Actions + Full Desktop Toolbar */}
        <div className="flex items-center gap-1.5 shrink-0">
          {liveViewUrl ? (
            <a
              href={liveViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={locale === 'ar' ? 'معاينة المتجر المباشر بعد التغيير' : 'Open live storefront after changes'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 px-2 sm:px-2.5 font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {locale === 'ar' ? 'معاينة مباشرة' : 'Live View'}
              </span>
            </a>
          ) : null}

          {/* 1-Click Hide/Show Bars Button (Always Visible) */}
          {onToggleHideEditBars && (
            <button
              type="button"
              onClick={onToggleHideEditBars}
              aria-pressed={hideEditBars}
              title={
                hideEditBars
                  ? 'Show all Global & Section Edit Bars'
                  : 'Hide all Global & Section Edit Bars for clean preview'
              }
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2 sm:px-2.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                hideEditBars
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]'
                  : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {hideEditBars ? (
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{hideEditBars ? 'Show Bars' : 'Hide Bars'}</span>
            </button>
          )}

          {/* Desktop/Tablet Controls (Hidden on small mobile to eliminate overlap — moved to smooth slide menu) */}
          <button
            type="button"
            onClick={onOpenBackupRestore}
            title="Backup, Restore & Live Publish"
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2.5 font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap cursor-pointer"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                hasUnpublishedChanges ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              aria-hidden="true"
            />
            <History className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />
            <span className="hidden md:inline">Backup ({revisionsCount})</span>
            <span className="hidden lg:inline text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
              · v{publishedVersion || 1}
            </span>
          </button>

          <select
            aria-label="Active SaaS Role"
            value={role}
            onChange={(e) => onChangeRole(e.target.value as UserRole)}
            className="hidden md:block h-8 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 px-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer"
          >
            <option value="super_admin">Super Admin</option>
            <option value="merchant_admin">Merchant Admin</option>
            <option value="store_editor">Store Editor</option>
            <option value="customer">Customer Preview</option>
          </select>

          <button
            type="button"
            onClick={onToggleLocale}
            className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'ar' ? 'AR · RTL' : 'EN · LTR'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              drawerOpen && activeTab === 'hero'
                ? onCloseCustomizer()
                : onOpenCustomizer('hero')
            }
            className={`hidden lg:inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              drawerOpen && activeTab === 'hero'
                ? 'border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <span>Slider (3)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              drawerOpen && activeTab === 'analytics'
                ? onCloseCustomizer()
                : onOpenCustomizer('analytics')
            }
            className={`hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              drawerOpen && activeTab === 'analytics'
                ? 'border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileToolsOpen(false);
              if (drawerOpen && activeTab !== 'analytics' && activeTab !== 'hero') {
                onCloseCustomizer();
              } else {
                onOpenCustomizer('brand');
              }
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--theme-primary)] px-2.5 sm:px-3 font-semibold text-white transition-all hover:brightness-110 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {drawerOpen && activeTab !== 'analytics' && activeTab !== 'hero'
                ? locale === 'ar'
                  ? 'إخفاء'
                  : 'Hide'
                : locale === 'ar'
                  ? 'تخصيص'
                  : 'Customize'}
            </span>
          </button>

          {/* Mobile/Tablet Smooth Slide-In/Out Studio Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileToolsOpen((o) => !o)}
            aria-expanded={mobileToolsOpen}
            aria-label={mobileToolsOpen ? 'Close studio menu' : 'Open studio menu'}
            className={`inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer ${
              mobileToolsOpen
                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/12 text-[var(--theme-primary)]'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900'
            }`}
          >
            {mobileToolsOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Smooth Slide-In / Slide-Out Mobile & Tablet Studio Drawer (Zero Overlap!) */}
      <AnimatePresence initial={false}>
        {mobileToolsOpen && (
          <motion.div
            key="mobile-studio-tools"
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/95 dark:bg-[#111216] lg:hidden"
          >
            <div className="p-3 space-y-2.5">
              {/* Row 1: Role + Language + Backup */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Active SaaS Role"
                  value={role}
                  onChange={(e) => {
                    onChangeRole(e.target.value as UserRole);
                    setMobileToolsOpen(false);
                  }}
                  className="h-9 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="merchant_admin">Merchant Admin</option>
                  <option value="store_editor">Store Editor</option>
                  <option value="customer">Customer Preview</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    onToggleLocale();
                    setMobileToolsOpen(false);
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 font-medium cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'AR · RTL (Switch EN)' : 'EN · LTR (عربي)'}</span>
                </button>
              </div>

              {/* Row 2: Viewport Switcher */}
              <div className="grid grid-cols-3 gap-1.5 rounded-md bg-neutral-200/60 dark:bg-neutral-900 p-1">
                {(
                  [
                    { id: 'desktop', label: 'Desktop', icon: Monitor },
                    { id: 'tablet', label: 'Tablet', icon: Tablet },
                    { id: 'mobile', label: 'Mobile', icon: Smartphone },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = viewport === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onChangeViewport(item.id);
                        setMobileToolsOpen(false);
                      }}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-neutral-800 text-neutral-950 dark:text-white shadow-xs'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {liveViewUrl ? (
                <a
                  href={liveViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileToolsOpen(false)}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 font-semibold text-emerald-800 dark:text-emerald-200"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === 'ar' ? 'معاينة مباشرة' : 'Live View'}</span>
                </a>
              ) : null}

              {/* Row 3: Quick Actions (Backup, Slider, Analytics, Hide Bars) */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onOpenBackupRestore();
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 font-medium cursor-pointer"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hasUnpublishedChanges ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Backup ({revisionsCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onOpenCustomizer('hero');
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 font-medium cursor-pointer"
                >
                  <span>Slider (3)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onOpenCustomizer('analytics');
                  }}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2 font-medium cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Analytics</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
