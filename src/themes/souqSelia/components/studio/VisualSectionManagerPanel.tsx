import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  ClipboardPaste,
  Clock,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { DEFAULT_THEME_CONFIG, HERO_IMAGES } from '../../data/defaultTheme';
import { formatDeletedDateTime, isTodayIso } from '../../services/apiClient';
import {
  DeletedSectionRecord,
  Locale,
  PageSectionInstance,
  PageSectionStyle,
  ReusableSectionTemplate,
  SectionMotionEffect,
  StorePageRoute,
  ThemeConfig,
  TrustStripIconKey,
  TrustStripItem,
  TrustStripTemplateId,
} from '../../types/theme';
import { PopupAlertVariant } from '../storefront/LuxuryAlertPopups';
import { TRUST_TEMPLATE_OPTIONS } from '../storefront/TrustStripDesigns';
import { SECTION_MOTION_LABELS } from './VisualSectionWrapper';

export type NotifyFn = (
  variant: PopupAlertVariant,
  title: string,
  message: string,
  durationMs?: number
) => void;

interface VisualSectionManagerPanelProps {
  config: ThemeConfig;
  locale: Locale;
  editLang: Locale;
  canEditStructure: boolean;
  selectedSectionId: string | null;
  hasClipboard?: boolean;
  clipboardLabel?: string;
  deletedSections?: DeletedSectionRecord[];
  onSelectSection: (id: string | null) => void;
  onCopySection?: (sec: PageSectionInstance) => void;
  onPasteAtBottom?: () => void;
  onDeleteSection?: (id: string) => void;
  onRestoreDeletedSection?: (record: DeletedSectionRecord) => void;
  onPurgeDeletedSection?: (recordId: string) => void;
  updateConfig: (updater: (prev: ThemeConfig) => ThemeConfig) => void;
  onReadImageFile: (file: File | undefined, cb: (url: string) => void) => void;
  onNotify?: NotifyFn;
}

const DEFAULT_SECTION_STYLE: PageSectionStyle = {
  paddingY: 'normal',
  textAlign: 'start',
};

const TRUST_ICON_OPTIONS: { key: TrustStripIconKey; label: string }[] = [
  { key: 'truck', label: 'Truck / Shipping' },
  { key: 'shield', label: 'Shield / Security' },
  { key: 'box', label: 'Box / Returns' },
  { key: 'headset', label: 'Headset / Support' },
  { key: 'gift', label: 'Gift / Exclusive Offers' },
  { key: 'card', label: 'Card / Payments' },
  { key: 'clock', label: 'Clock / Fast Delivery' },
  { key: 'sparkles', label: 'Sparkles / Luxury' },
];

export const VisualSectionManagerPanel: React.FC<VisualSectionManagerPanelProps> = ({
  config,
  locale,
  editLang,
  canEditStructure,
  selectedSectionId,
  hasClipboard = false,
  clipboardLabel,
  deletedSections = [],
  onSelectSection,
  onCopySection,
  onPasteAtBottom,
  onDeleteSection,
  onRestoreDeletedSection,
  onPurgeDeletedSection,
  updateConfig,
  onReadImageFile,
  onNotify,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [deletedFilter, setDeletedFilter] = useState<'today' | 'all'>('today');

  const sections = config.homeSections;
  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;
  const todayDeletedCount = deletedSections.filter((r) => isTodayIso(r.deletedAt)).length;
  const visibleDeleted =
    deletedFilter === 'today'
      ? deletedSections.filter((r) => isTodayIso(r.deletedAt))
      : deletedSections;

  const updateSections = (fn: (list: PageSectionInstance[]) => PageSectionInstance[]) => {
    updateConfig((prev) => ({
      ...prev,
      homeSections: fn(prev.homeSections),
    }));
  };

  const notifyLocked = (sec: PageSectionInstance, action: string) => {
    onNotify?.(
      'warning',
      locale === 'ar' ? 'القسم مقفل' : 'Section Is Locked',
      locale === 'ar'
        ? `يرجى فك قفل "${sec.label.ar}" أولاً لتنفيذ: ${action}`
        : `Unlock "${sec.label.en}" first before trying to ${action}.`,
      3800
    );
  };

  const handleToggleLock = (sec: PageSectionInstance) => {
    const nextLocked = !sec.locked;
    updateSections((list) =>
      list.map((s) => (s.id === sec.id ? { ...s, locked: nextLocked } : s))
    );
    onNotify?.(
      nextLocked ? 'warning' : 'success',
      nextLocked
        ? locale === 'ar'
          ? 'تم قفل القسم'
          : 'Section Locked'
        : locale === 'ar'
          ? 'تم فك قفل القسم'
          : 'Section Unlocked',
      nextLocked
        ? `"${sec.label[locale]}" is now protected against moving or deleting.`
        : `"${sec.label[locale]}" is now unlocked for moving, duplicating, or deleting.`,
      3000
    );
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const sec = sections[idx];
    if (!sec) return;
    if (sec.locked) {
      notifyLocked(sec, dir === -1 ? 'move up' : 'move down');
      return;
    }
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    updateSections((list) => {
      const next = [...list];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    onNotify?.(
      'success',
      'Section Reordered',
      `Moved "${sec.label[locale]}" ${dir === -1 ? 'up' : 'down'} to row #${target + 1}.`,
      2600
    );
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const draggedSec = sections.find((s) => s.id === draggedId);
    if (draggedSec?.locked) {
      notifyLocked(draggedSec, 'drag & reorder');
      setDraggedId(null);
      return;
    }
    updateSections((list) => {
      const fromIdx = list.findIndex((s) => s.id === draggedId);
      const toIdx = list.findIndex((s) => s.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return list;
      const next = [...list];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    if (draggedSec) {
      onNotify?.(
        'success',
        'Section Reordered',
        `Moved "${draggedSec.label[locale]}" to its new position.`,
        2800
      );
    }
    setDraggedId(null);
  };

  const handleDuplicate = (sec: PageSectionInstance) => {
    if (sec.locked) {
      notifyLocked(sec, 'duplicate');
      return;
    }
    const clone: PageSectionInstance = {
      ...sec,
      id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      locked: false,
      label: {
        en: `${sec.label.en} (Copy)`,
        ar: `${sec.label.ar} (نسخة)`,
      },
      style: { ...DEFAULT_SECTION_STYLE, ...sec.style },
      customContent: sec.customContent
        ? {
            ...sec.customContent,
            heading: { ...sec.customContent.heading },
            body: { ...sec.customContent.body },
            ctaText: { ...sec.customContent.ctaText },
          }
        : undefined,
    };
    updateSections((list) => {
      const idx = list.findIndex((s) => s.id === sec.id);
      const next = [...list];
      next.splice(idx + 1, 0, clone);
      return next;
    });
    onSelectSection(clone.id);
    window.setTimeout(() => {
      document
        .getElementById(`studio-sec-${clone.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
    onNotify?.(
      'success',
      'Section Duplicated',
      `New row "${clone.label[locale]}" added directly below.`,
      3400
    );
  };

  const handleDelete = (sec: PageSectionInstance) => {
    if (onDeleteSection) {
      onDeleteSection(sec.id);
      return;
    }
    if (sec.locked) {
      notifyLocked(sec, 'delete');
      return;
    }
    if (sections.length <= 1) {
      onNotify?.(
        'warning',
        'Cannot Delete Last Section',
        'At least one section must remain on the homepage.',
        2000
      );
      return;
    }
    updateSections((list) => list.filter((s) => s.id !== sec.id));
    if (selectedSectionId === sec.id) onSelectSection(null);
    onNotify?.(
      'success',
      'Section Moved to History',
      `"${sec.label[locale]}" deleted. Restore anytime from Deleted History.`,
      1800
    );
  };

  const handleAddEditorialBanner = () => {
    const newSec: PageSectionInstance = {
      id: `sec_custom_${Date.now()}`,
      type: 'custom_editorial',
      label: { en: 'Custom Editorial Banner', ar: 'بنر تحريري مخصص' },
      visible: true,
      visibleDesktop: true,
      visibleMobile: true,
      locked: false,
      style: {
        backgroundColor: '#FAF6F1',
        textColor: '#24181D',
        paddingY: 'normal',
        textAlign: 'start',
      },
      customContent: {
        badge: 'NEW CAPSULE',
        heading: { en: 'Private Riyadh Capsule', ar: 'إصدار الرياض الحصري' },
        body: {
          en: 'Hand-finished silk couture and limited leather pieces curated for your storefront.',
          ar: 'تصاميم حريرية فاخرة وحقائب جلدية محدودة الإصدار مصممة خصيصاً لمتجرك.',
        },
        ctaText: { en: 'Explore Collection', ar: 'استكشف المجموعة' },
        ctaRoute: 'shop',
        image: HERO_IMAGES.diriyahAbaya,
      },
    };
    updateSections((list) => [...list, newSec]);
    onSelectSection(newSec.id);
    window.setTimeout(() => {
      document
        .getElementById(`studio-sec-${newSec.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    onNotify?.(
      'success',
      'New Section Added',
      'Custom Editorial Banner added as a new row at the bottom.',
      3400
    );
  };

  const handleSaveReusableTemplate = () => {
    if (!selectedSection) return;
    const cleanName = templateName.trim() || selectedSection.label.en;
    const { id: _discardId, ...restSection } = selectedSection;
    const tpl: ReusableSectionTemplate = {
      id: `tpl_${Date.now()}`,
      name: cleanName,
      section: {
        ...restSection,
        locked: false,
        style: { ...DEFAULT_SECTION_STYLE, ...selectedSection.style },
        customContent: selectedSection.customContent
          ? {
              ...selectedSection.customContent,
              heading: { ...selectedSection.customContent.heading },
              body: { ...selectedSection.customContent.body },
              ctaText: { ...selectedSection.customContent.ctaText },
            }
          : undefined,
      },
      savedAt: new Date().toISOString(),
    };
    updateConfig((prev) => ({
      ...prev,
      reusableTemplates: [tpl, ...(prev.reusableTemplates || [])].slice(0, 12),
    }));
    setTemplateName('');
    onNotify?.(
      'success',
      'Template Saved',
      `"${cleanName}" saved to your reusable section library.`,
      3200
    );
  };

  const handleInsertTemplate = (tpl: ReusableSectionTemplate) => {
    const fresh: PageSectionInstance = {
      ...tpl.section,
      id: `sec_tpl_${Date.now()}`,
      locked: false,
      style: { ...DEFAULT_SECTION_STYLE, ...tpl.section.style },
    };
    updateSections((list) => [...list, fresh]);
    onSelectSection(fresh.id);
    window.setTimeout(() => {
      document
        .getElementById(`studio-sec-${fresh.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    onNotify?.(
      'success',
      'Template Inserted',
      `Added "${tpl.name}" as a new section row.`,
      3200
    );
  };

  const updateSelectedStyle = (patch: Partial<PageSectionStyle>) => {
    if (!selectedSection) return;
    updateSections((list) =>
      list.map((s) =>
        s.id === selectedSection.id
          ? { ...s, style: { ...DEFAULT_SECTION_STYLE, ...s.style, ...patch } }
          : s
      )
    );
  };

  return (
    <section className="space-y-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/50 p-3">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <div>
          <h3 className="text-xs font-semibold flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>
              {locale === 'ar'
                ? 'مدير الأقسام المرئي (قفل + سحب وإفلات)'
                : 'Visual Section Manager (Lock + Drag & Drop)'}
            </span>
          </h3>
          <p className="text-[10px] text-neutral-500">
            {locale === 'ar'
              ? 'اقفلي أي قسم لحمايته أو اسحبي/انسخي/الصقي الأقسام في صفوف جديدة'
              : 'Lock sections to protect position, or drag, duplicate, copy & paste new rows'}
          </p>
        </div>
        <button
          type="button"
          disabled={!canEditStructure}
          onClick={handleAddEditorialBanner}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--theme-primary)] px-2.5 py-1 text-[10px] font-semibold text-white hover:brightness-110 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>{locale === 'ar' ? 'قسم جديد' : 'Add Section'}</span>
        </button>
      </div>

      {/* Quick Paste Banner inside Panel when Clipboard is Active */}
      {hasClipboard && onPasteAtBottom && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/85 dark:bg-emerald-950/30 px-2.5 py-2 text-[10px]">
          <span className="font-medium text-emerald-900 dark:text-emerald-200 truncate">
            Clipboard: <strong>{clipboardLabel || 'Copied Section'}</strong>
          </span>
          <button
            type="button"
            onClick={onPasteAtBottom}
            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-700 cursor-pointer shrink-0"
          >
            <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
            <span>Paste New Row</span>
          </button>
        </div>
      )}

      {/* Draggable Section List with Per-Section Lock/Unlock */}
      <div className="space-y-1.5 max-h-64 overflow-y-auto pe-0.5">
        {sections.map((sec, idx) => {
          const isSelected = selectedSectionId === sec.id;
          const isLocked = Boolean(sec.locked);
          return (
            <div
              key={sec.id}
              draggable={canEditStructure && !isLocked}
              onDragStart={() => {
                if (isLocked) {
                  notifyLocked(sec, 'drag & reorder');
                  return;
                }
                setDraggedId(sec.id);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOn(sec.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors ${
                isSelected
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                  : isLocked
                    ? 'border-amber-300/70 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/15'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950'
              } ${!sec.visible ? 'opacity-55' : ''}`}
            >
              <GripVertical
                className={`h-3.5 w-3.5 shrink-0 ${
                  isLocked ? 'text-amber-500/60 cursor-not-allowed' : 'text-neutral-400 cursor-grab'
                }`}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => onSelectSection(isSelected ? null : sec.id)}
                className="flex-1 min-w-0 text-start cursor-pointer"
              >
                <p className="text-[11px] font-semibold truncate flex items-center gap-1">
                  <span>{sec.label[locale]}</span>
                </p>
                <p className="text-[9px] text-neutral-500 truncate">
                  #{idx + 1} · {sec.type} {isLocked ? '· Locked' : ''}
                </p>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={!canEditStructure}
                  onClick={() => handleToggleLock(sec)}
                  title={isLocked ? 'Unlock Section' : 'Lock Section'}
                  className={`p-1 rounded cursor-pointer ${
                    isLocked
                      ? 'text-amber-600 bg-amber-500/15 hover:bg-amber-500/25'
                      : 'text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {isLocked ? (
                    <Lock className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={!canEditStructure || (!isLocked && idx === 0)}
                  onClick={() => handleMove(idx, -1)}
                  title={isLocked ? 'Locked — Unlock to Move Up' : 'Move Up'}
                  className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canEditStructure || (!isLocked && idx === sections.length - 1)}
                  onClick={() => handleMove(idx, 1)}
                  title={isLocked ? 'Locked — Unlock to Move Down' : 'Move Down'}
                  className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canEditStructure}
                  onClick={() => {
                    if (isLocked) {
                      notifyLocked(sec, sec.visible ? 'hide' : 'show');
                      return;
                    }
                    const nextVis = !sec.visible;
                    updateSections((list) =>
                      list.map((s) => (s.id === sec.id ? { ...s, visible: nextVis } : s))
                    );
                    onNotify?.(
                      'success',
                      nextVis ? 'Section Visible' : 'Section Hidden',
                      `"${sec.label[locale]}" is now ${nextVis ? 'visible' : 'hidden'}.`,
                      2600
                    );
                  }}
                  title={sec.visible ? 'Hide Section' : 'Show Section'}
                  className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  {sec.visible ? (
                    <Eye className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-3 w-3 text-amber-600" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={!canEditStructure}
                  onClick={() => handleDuplicate(sec)}
                  title="Duplicate as New Row"
                  className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  <CopyPlus className="h-3 w-3" aria-hidden="true" />
                </button>
                {onCopySection && (
                  <button
                    type="button"
                    onClick={() => onCopySection(sec)}
                    title="Copy Section to Clipboard"
                    className="p-1 text-neutral-500 hover:text-[var(--theme-primary)] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canEditStructure || sections.length <= 1}
                  onClick={() => handleDelete(sec)}
                  title={isLocked ? 'Locked — Unlock to Delete' : 'Delete Section'}
                  className="p-1 text-neutral-500 hover:text-red-600 disabled:opacity-25 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Section Style & Content Editor */}
      {selectedSection && (
        <div className="rounded-lg border border-[var(--theme-primary)]/40 bg-white dark:bg-neutral-950 p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-1.5">
            <p className="text-[11px] font-semibold truncate">
              Editing: {selectedSection.label[locale]}
            </p>
            <button
              type="button"
              onClick={() => {
                updateSections((list) =>
                  list.map((s) =>
                    s.id === selectedSection.id
                      ? { ...s, style: { ...DEFAULT_SECTION_STYLE } }
                      : s
                  )
                );
                onNotify?.(
                  'success',
                  'Section Style Reset',
                  `Restored default global styling for "${selectedSection.label[locale]}".`,
                  2800
                );
              }}
              className="inline-flex items-center gap-1 text-[10px] text-neutral-500 hover:text-[var(--theme-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset Style</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-medium text-neutral-500">
              {locale === 'ar' ? 'ألوان جاهزة لهذا القسم' : 'Preset colors for this section'}
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { bg: '#FAF7F4', text: '#24181D', icon: '#593342', btn: '#593342', btnText: '#FFFFFF' },
                  { bg: '#F5F0EB', text: '#1A1410', icon: '#8C4A32', btn: '#8C4A32', btnText: '#FFFFFF' },
                  { bg: '#F0F7F8', text: '#0F172A', icon: '#0E7C86', btn: '#0E7C86', btnText: '#FFFFFF' },
                  { bg: '#111212', text: '#FAF7F4', icon: '#DDB677', btn: '#DDB677', btnText: '#1A1410' },
                  { bg: '#FFFFFF', text: '#1C1917', icon: '#1C1917', btn: '#1C1917', btnText: '#FFFFFF' },
                  { bg: '#FEF3C7', text: '#78350F', icon: '#B45309', btn: '#B45309', btnText: '#FFFFFF' },
                  { bg: '#FCE7F3', text: '#831843', icon: '#BE185D', btn: '#BE185D', btnText: '#FFFFFF' },
                  { bg: '#ECFDF5', text: '#064E3B', icon: '#059669', btn: '#059669', btnText: '#FFFFFF' },
                ] as const
              ).map((p) => (
                <button
                  key={`${p.bg}_${p.btn}`}
                  type="button"
                  onClick={() =>
                    updateSelectedStyle({
                      backgroundColor: p.bg,
                      textColor: p.text,
                      iconColor: p.icon,
                      buttonBg: p.btn,
                      buttonText: p.btnText,
                    })
                  }
                  className="h-7 rounded-md border border-neutral-200 dark:border-neutral-700 cursor-pointer overflow-hidden flex"
                  title={locale === 'ar' ? 'تطبيق الألوان' : 'Apply preset'}
                >
                  <span className="flex-1" style={{ backgroundColor: p.bg }} />
                  <span className="w-2.5" style={{ backgroundColor: p.btn }} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'خلفية القسم' : 'Section BG'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedSection.style?.backgroundColor || '#FAF6F1'}
                  onChange={(e) => updateSelectedStyle({ backgroundColor: e.target.value })}
                  className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="Default"
                  value={selectedSection.style?.backgroundColor || ''}
                  onChange={(e) =>
                    updateSelectedStyle({ backgroundColor: e.target.value || undefined })
                  }
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'لون النص' : 'Text color'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedSection.style?.textColor || '#24181D'}
                  onChange={(e) => updateSelectedStyle({ textColor: e.target.value })}
                  className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="Default"
                  value={selectedSection.style?.textColor || ''}
                  onChange={(e) => updateSelectedStyle({ textColor: e.target.value || undefined })}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'لون الأيقونات' : 'Icon color'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedSection.style?.iconColor || '#593342'}
                  onChange={(e) => updateSelectedStyle({ iconColor: e.target.value })}
                  className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="Default"
                  value={selectedSection.style?.iconColor || ''}
                  onChange={(e) =>
                    updateSelectedStyle({ iconColor: e.target.value || undefined })
                  }
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'زر · خلفية' : 'Button BG'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedSection.style?.buttonBg || '#593342'}
                  onChange={(e) => updateSelectedStyle({ buttonBg: e.target.value })}
                  className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="Default"
                  value={selectedSection.style?.buttonBg || ''}
                  onChange={(e) =>
                    updateSelectedStyle({ buttonBg: e.target.value || undefined })
                  }
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'زر · نص' : 'Button text'}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={selectedSection.style?.buttonText || '#FFFFFF'}
                  onChange={(e) => updateSelectedStyle({ buttonText: e.target.value })}
                  className="h-6 w-7 rounded border border-neutral-300 cursor-pointer"
                />
                <input
                  type="text"
                  placeholder="Default"
                  value={selectedSection.style?.buttonText || ''}
                  onChange={(e) =>
                    updateSelectedStyle({ buttonText: e.target.value || undefined })
                  }
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-1.5 py-1 text-[10px] font-theme-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">
                {locale === 'ar' ? 'خط القسم' : 'Section font'}
              </label>
              <select
                value={selectedSection.style?.fontFamily || ''}
                onChange={(e) =>
                  updateSelectedStyle({ fontFamily: e.target.value || undefined })
                }
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
              >
                <option value="">{locale === 'ar' ? 'افتراضي (عام)' : 'Default (global)'}</option>
                <option value="var(--font-ui), system-ui, sans-serif">UI Sans</option>
                <option value="Georgia, 'Times New Roman', serif">Serif Display</option>
                <option value="'Playfair Display', Georgia, serif">Playfair</option>
                <option value="'Cairo', 'Tajawal', sans-serif">Cairo / Tajawal</option>
                <option value="'IBM Plex Sans Arabic', sans-serif">IBM Plex Arabic</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">Vertical Spacing</label>
              <select
                value={selectedSection.style?.paddingY || 'normal'}
                onChange={(e) => {
                  updateSelectedStyle({
                    paddingY: e.target.value as 'compact' | 'normal' | 'spacious',
                  });
                  onNotify?.('success', 'Spacing Updated', `Set spacing to ${e.target.value}.`, 2200);
                }}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
              >
                <option value="compact" className="text-neutral-900">Compact</option>
                <option value="normal" className="text-neutral-900">Normal</option>
                <option value="spacious" className="text-neutral-900">Spacious</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-neutral-500 mb-1">Device Visibility</label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !selectedSection.visibleDesktop;
                    updateSections((list) =>
                      list.map((s) =>
                        s.id === selectedSection.id ? { ...s, visibleDesktop: nextVal } : s
                      )
                    );
                    onNotify?.(
                      'success',
                      'Desktop Visibility Updated',
                      `${selectedSection.label[locale]} ${nextVal ? 'shown' : 'hidden'} on Desktop.`,
                      2400
                    );
                  }}
                  className={`flex-1 rounded border py-1 text-[10px] font-semibold cursor-pointer ${
                    selectedSection.visibleDesktop
                      ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-400'
                  }`}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !selectedSection.visibleMobile;
                    updateSections((list) =>
                      list.map((s) =>
                        s.id === selectedSection.id ? { ...s, visibleMobile: nextVal } : s
                      )
                    );
                    onNotify?.(
                      'success',
                      'Mobile Visibility Updated',
                      `${selectedSection.label[locale]} ${nextVal ? 'shown' : 'hidden'} on Mobile.`,
                      2400
                    );
                  }}
                  className={`flex-1 rounded border py-1 text-[10px] font-semibold cursor-pointer ${
                    selectedSection.visibleMobile
                      ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10 text-[var(--theme-primary)]'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-400'
                  }`}
                >
                  Mobile
                </button>
              </div>
            </div>
          </div>

          {/* Per-Section GPU Scroll Motion Transition Selector */}
          <div>
            <label className="block text-[10px] text-neutral-500 mb-1">
              Scroll Motion Animation (Zoom In / Zoom Out / Scale / Reveal)
            </label>
            <select
              value={selectedSection.style?.motionEffect || ''}
              onChange={(e) => {
                const nextEffect = (e.target.value || undefined) as SectionMotionEffect | undefined;
                updateSelectedStyle({ motionEffect: nextEffect });
                onNotify?.(
                  'success',
                  'Scroll Motion Updated',
                  nextEffect
                    ? `Applied "${SECTION_MOTION_LABELS[nextEffect].en}" animation to "${selectedSection.label[locale]}".`
                    : `Using Global Default animation for "${selectedSection.label[locale]}".`,
                  1800
                );
              }}
              className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
            >
              <option value="" className="text-neutral-900">
                Global Default ({SECTION_MOTION_LABELS[config.general.defaultSectionAnimation || 'reveal'].en})
              </option>
              {(Object.keys(SECTION_MOTION_LABELS) as SectionMotionEffect[]).map((key) => (
                <option key={key} value={key} className="text-neutral-900">
                  {SECTION_MOTION_LABELS[key].en}
                </option>
              ))}
            </select>
          </div>

          {/* Custom Editorial Section Content Controls */}
          {selectedSection.type === 'custom_editorial' && selectedSection.customContent && (
            <div className="space-y-2 border-t border-neutral-200 dark:border-neutral-800 pt-2">
              <input
                type="text"
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={selectedSection.customContent.heading[editLang]}
                onChange={(e) =>
                  updateSections((list) =>
                    list.map((s) =>
                      s.id === selectedSection.id && s.customContent
                        ? {
                            ...s,
                            customContent: {
                              ...s.customContent,
                              heading: { ...s.customContent.heading, [editLang]: e.target.value },
                            },
                          }
                        : s
                    )
                  )
                }
                placeholder={`Heading (${editLang.toUpperCase()})`}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
              />
              <textarea
                rows={2}
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={selectedSection.customContent.body[editLang]}
                onChange={(e) =>
                  updateSections((list) =>
                    list.map((s) =>
                      s.id === selectedSection.id && s.customContent
                        ? {
                            ...s,
                            customContent: {
                              ...s.customContent,
                              body: { ...s.customContent.body, [editLang]: e.target.value },
                            },
                          }
                        : s
                    )
                  )
                }
                placeholder={`Description (${editLang.toUpperCase()})`}
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                  value={selectedSection.customContent.ctaText[editLang]}
                  onChange={(e) =>
                    updateSections((list) =>
                      list.map((s) =>
                        s.id === selectedSection.id && s.customContent
                          ? {
                              ...s,
                              customContent: {
                                ...s.customContent,
                                ctaText: { ...s.customContent.ctaText, [editLang]: e.target.value },
                              },
                            }
                          : s
                      )
                    )
                  }
                  placeholder="Button Label"
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                />
                <select
                  value={selectedSection.customContent.customUrl ? '__custom__' : selectedSection.customContent.ctaRoute || 'shop'}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateSections((list) =>
                      list.map((s) =>
                        s.id === selectedSection.id && s.customContent
                          ? {
                              ...s,
                              customContent: {
                                ...s.customContent,
                                ctaRoute: val === '__custom__' ? s.customContent.ctaRoute || 'shop' : (val as StorePageRoute),
                                customUrl: val === '__custom__' ? s.customContent.customUrl || 'https://' : '',
                              },
                            }
                          : s
                      )
                    );
                  }}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
                >
                  <option value="shop" className="text-neutral-900">Link: Shop</option>
                  <option value="cart" className="text-neutral-900">Link: Cart</option>
                  <option value="checkout" className="text-neutral-900">Link: Checkout</option>
                  <option value="tracking" className="text-neutral-900">Link: Track Order</option>
                  <option value="profile" className="text-neutral-900">Link: Profile</option>
                  <option value="__custom__" className="text-neutral-900">Other / Custom URL</option>
                </select>
              </div>
              {Boolean(selectedSection.customContent.customUrl) && (
                <input
                  type="url"
                  dir="ltr"
                  value={selectedSection.customContent.customUrl || ''}
                  onChange={(e) =>
                    updateSections((list) =>
                      list.map((s) =>
                        s.id === selectedSection.id && s.customContent
                          ? {
                              ...s,
                              customContent: {
                                ...s.customContent,
                                customUrl: e.target.value,
                              },
                            }
                          : s
                      )
                    )
                  }
                  placeholder="https://..., tel:+966..., or #section"
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 font-theme-mono text-[10.5px]"
                />
              )}
              <label className="flex items-center justify-center gap-1.5 rounded border border-dashed border-neutral-300 dark:border-neutral-700 py-1.5 text-[10px] font-medium cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900">
                <Upload className="h-3 w-3" aria-hidden="true" />
                <span>Replace Banner Image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    onReadImageFile(e.target.files?.[0], (url) =>
                      updateSections((list) =>
                        list.map((s) =>
                          s.id === selectedSection.id && s.customContent
                            ? { ...s, customContent: { ...s.customContent, image: url } }
                            : s
                        )
                      )
                    )
                  }
                />
              </label>
            </div>
          )}

          {/* Save as Reusable Section Template */}
          <div className="flex items-center gap-1.5 border-t border-neutral-200 dark:border-neutral-800 pt-2">
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Save as template name..."
              className="flex-1 rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-[11px]"
            />
            <button
              type="button"
              onClick={handleSaveReusableTemplate}
              className="inline-flex items-center gap-1 rounded bg-neutral-900 dark:bg-white px-2.5 py-1 text-[10px] font-semibold text-white dark:text-neutral-950 cursor-pointer shrink-0"
            >
              <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>
        </div>
      )}

      {/* Saved Reusable Templates Library */}
      {(config.reusableTemplates?.length ?? 0) > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
            Saved Reusable Templates ({config.reusableTemplates.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {config.reusableTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1 text-[10px]"
              >
                <button
                  type="button"
                  onClick={() => handleInsertTemplate(tpl)}
                  className="font-medium hover:text-[var(--theme-primary)] cursor-pointer"
                >
                  + {tpl.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => ({
                      ...prev,
                      reusableTemplates: prev.reusableTemplates.filter((t) => t.id !== tpl.id),
                    }));
                    onNotify?.('success', 'Template Deleted', `Removed "${tpl.name}" from library.`, 2400);
                  }}
                  aria-label="Remove template"
                  className="text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Global Default Scroll Animation Quick Control */}
      <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold">Default Scroll Animation (All Sections)</span>
          <span className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-semibold">
            GPU Ultra-Fast
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(['reveal', 'zoom_in', 'zoom_out', 'scale', 'slide_up', 'fade', 'none'] as SectionMotionEffect[]).map(
            (effect) => {
              const active = (config.general.defaultSectionAnimation || 'reveal') === effect;
              return (
                <button
                  key={effect}
                  type="button"
                  onClick={() => {
                    updateConfig((prev) => ({
                      ...prev,
                      general: { ...prev.general, defaultSectionAnimation: effect, enableAnimations: effect !== 'none' },
                    }));
                    onNotify?.(
                      'success',
                      'Default Motion Updated',
                      `All sections now use "${SECTION_MOTION_LABELS[effect].en}" scroll transition.`,
                      1800
                    );
                  }}
                  className={`rounded border px-1.5 py-1 text-[9.5px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-white'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-[var(--theme-primary)]'
                  }`}
                >
                  {SECTION_MOTION_LABELS[effect].en}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Deleted Sections History & Date/Time Restore (Hostinger MySQL / Laravel API Synced) */}
      <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/45 dark:bg-amber-950/15 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <History className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-semibold truncate">
              {locale === 'ar' ? 'سجل الأقسام المحذوفة (استعادة بالتاريخ والوقت)' : 'Deleted Sections History (Date & Time Restore)'}
            </span>
          </div>
          <div className="inline-flex rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setDeletedFilter('today')}
              className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold cursor-pointer ${
                deletedFilter === 'today'
                  ? 'bg-[var(--theme-primary)] text-white'
                  : 'text-neutral-500'
              }`}
            >
              Today ({todayDeletedCount})
            </button>
            <button
              type="button"
              onClick={() => setDeletedFilter('all')}
              className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold cursor-pointer ${
                deletedFilter === 'all'
                  ? 'bg-[var(--theme-primary)] text-white'
                  : 'text-neutral-500'
              }`}
            >
              All ({deletedSections.length})
            </button>
          </div>
        </div>

        {visibleDeleted.length === 0 ? (
          <p className="text-[10px] text-neutral-500">
            {deletedFilter === 'today'
              ? 'No sections deleted today. Any deleted section is automatically logged here with date & time for 1-click restore.'
              : 'No deleted sections in history yet. Delete any unlocked section to test 1-click date/time restore.'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-44 overflow-y-auto pe-0.5">
            {visibleDeleted.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold truncate">
                    {rec.section.label[locale] || rec.section.label.en}
                  </p>
                  <p className="flex items-center gap-1 text-[9.5px] text-neutral-500">
                    <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span>{formatDeletedDateTime(rec.deletedAt, locale)}</span>
                    <span>· Row #{rec.originalIndex + 1}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestoreDeletedSection?.(rec)}
                    className="inline-flex h-6 items-center gap-1 rounded bg-emerald-600 px-2 text-[10px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Restore</span>
                  </button>
                  {onPurgeDeletedSection && (
                    <button
                      type="button"
                      onClick={() => onPurgeDeletedSection(rec.id)}
                      title="Remove from history"
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * DYNAMIC STORE ASSURANCES CUSTOMIZER — ONLY 2 GLOBAL-THEME LUXURY DESIGNS
 * 01 Arch Gallery (5 Photo Arch Cards) · 02 Boutique Bag & Feature Strip
 * 100% synced to Global Brand Colors & Global Fonts (Zero Hardcoded Teal!)
 * ========================================================================== */
interface DynamicTrustStripEditorProps {
  config: ThemeConfig;
  locale: Locale;
  editLang: Locale;
  canEditStructure: boolean;
  updateConfig: (updater: (prev: ThemeConfig) => ThemeConfig) => void;
  onReadImageFile: (file: File | undefined, cb: (url: string) => void) => void;
  onNotify?: NotifyFn;
}

export const DynamicTrustStripEditor: React.FC<DynamicTrustStripEditorProps> = ({
  config,
  locale,
  editLang,
  canEditStructure,
  updateConfig,
  onReadImageFile,
  onNotify,
}) => {
  const { trustStrip } = config;
  const [activeItemId, setActiveItemId] = useState<string>(trustStrip.items[0]?.id ?? '');
  const selectedItem =
    trustStrip.items.find((i) => i.id === activeItemId) ?? trustStrip.items[0] ?? null;

  const updateTrust = (patch: Partial<ThemeConfig['trustStrip']>) => {
    updateConfig((prev) => ({
      ...prev,
      trustStrip: { ...prev.trustStrip, ...patch },
    }));
  };

  const updateItem = (id: string, patch: Partial<TrustStripItem>) => {
    updateConfig((prev) => ({
      ...prev,
      trustStrip: {
        ...prev.trustStrip,
        items: prev.trustStrip.items.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const handleAddItem = () => {
    if (trustStrip.items.length >= 5) {
      onNotify?.(
        'warning',
        'Maximum 5 Cards Reached',
        'Both Store Assurance designs display up to 5 balanced cards.',
        3200
      );
      return;
    }
    const newId = `trust_${Date.now()}`;
    const newItem: TrustStripItem = {
      id: newId,
      icon: 'sparkles',
      title: { en: 'Luxury Privilege', ar: 'امتياز فاخر' },
      desc: { en: 'Exclusive boutique benefits on every order.', ar: 'مزايا حصرية على كل طلب.' },
      meta: { en: 'VIP Service', ar: 'خدمة VIP' },
      image: HERO_IMAGES.diriyahAbaya,
      enabled: true,
    };
    updateTrust({ items: [...trustStrip.items, newItem] });
    setActiveItemId(newId);
    onNotify?.('success', 'Feature Card Added', 'Added a new card to Store Assurances.', 2800);
  };

  const handleDeleteItem = (id: string) => {
    if (trustStrip.items.length <= 2) {
      onNotify?.(
        'warning',
        'Minimum 2 Cards Required',
        'Keep at least 2 feature cards for balanced layout.',
        3000
      );
      return;
    }
    const remaining = trustStrip.items.filter((i) => i.id !== id);
    updateTrust({ items: remaining });
    setActiveItemId(remaining[0]?.id ?? '');
    onNotify?.('success', 'Feature Card Removed', 'Card removed from Store Assurances.', 2600);
  };

  return (
    <section className="space-y-3 border-t border-neutral-200 dark:border-neutral-800 pt-4">
      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
        <h3 className="text-xs font-semibold">Store Assurances · 2 Global Designs</h3>
        <button
          type="button"
          onClick={() => {
            updateTrust({ ...DEFAULT_THEME_CONFIG.trustStrip });
            setActiveItemId(DEFAULT_THEME_CONFIG.trustStrip.items[0]?.id ?? '');
            onNotify?.(
              'success',
              'Store Assurances Reset',
              'Restored all 5 default cards and global theme settings.',
              3000
            );
          }}
          className="text-[10px] text-neutral-500 hover:text-[var(--theme-primary)] cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Global Color & Font Auto-Sync Notice */}
      <div className="flex items-start gap-2 rounded-lg border border-[var(--theme-primary)]/25 bg-[var(--theme-primary)]/6 px-2.5 py-2 text-[10px] text-neutral-700 dark:text-neutral-300">
        <Palette className="h-3.5 w-3.5 text-[var(--theme-primary)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>100% Global Brand Sync:</strong> Both designs automatically use your store&apos;s Global Colors &amp; Global Fonts from the Brand tab.
        </span>
      </div>

      {/* Enable Toggle */}
      <label className="flex items-center justify-between text-xs cursor-pointer">
        <span className="font-medium">Show Store Assurances Section</span>
        <input
          type="checkbox"
          checked={trustStrip.enabled}
          onChange={(e) => {
            updateTrust({ enabled: e.target.checked });
            onNotify?.(
              'success',
              e.target.checked ? 'Section Enabled' : 'Section Hidden',
              `Store Assurances is now ${e.target.checked ? 'visible' : 'hidden'}.`,
              2400
            );
          }}
          className="accent-[var(--theme-primary)]"
        />
      </label>

      {/* ONLY 2 Separate Switchable Designs */}
      <div className="grid grid-cols-1 gap-1.5">
        {TRUST_TEMPLATE_OPTIONS.map((tpl) => {
          const active = trustStrip.selectedTemplate === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              disabled={!canEditStructure}
              onClick={() => {
                updateTrust({ selectedTemplate: tpl.id as TrustStripTemplateId });
                onNotify?.(
                  'success',
                  'Design Updated',
                  `Switched Store Assurances to "${tpl.en}".`,
                  2800
                );
              }}
              className={`rounded-lg border p-2.5 text-start transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)]/10'
                  : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
              }`}
            >
              <p className="font-semibold text-[11px]">{locale === 'ar' ? tpl.ar : tpl.en}</p>
              <p className="text-[10px] text-neutral-500 mt-0.5">
                {locale === 'ar' ? tpl.descAr : tpl.descEn}
              </p>
            </button>
          );
        })}
      </div>

      {/* Section Heading & Badge */}
      <div className="grid grid-cols-3 gap-1.5">
        <div>
          <label className="block text-[10px] text-neutral-500 mb-1">Badge #</label>
          <input
            type="text"
            value={
              trustStrip.selectedTemplate === 'trust_boutique_bag_strip'
                ? trustStrip.secondaryBadgeNumber
                : trustStrip.badgeNumber
            }
            onChange={(e) =>
              updateTrust(
                trustStrip.selectedTemplate === 'trust_boutique_bag_strip'
                  ? { secondaryBadgeNumber: e.target.value }
                  : { badgeNumber: e.target.value }
              )
            }
            className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs font-theme-mono"
          />
        </div>
        <div className="col-span-2">
          <label className="block text-[10px] text-neutral-500 mb-1">
            Section Heading ({editLang.toUpperCase()})
          </label>
          <input
            type="text"
            dir={editLang === 'ar' ? 'rtl' : 'ltr'}
            value={trustStrip.heading[editLang]}
            onChange={(e) =>
              updateTrust({ heading: { ...trustStrip.heading, [editLang]: e.target.value } })
            }
            className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
          />
        </div>
      </div>

      {/* Optional Boutique Showcase Image Upload (For Design 02) */}
      {trustStrip.selectedTemplate === 'trust_boutique_bag_strip' && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold">Left Boutique Bag Showcase</span>
            {trustStrip.showcaseImage && (
              <button
                type="button"
                onClick={() => {
                  updateTrust({ showcaseImage: '' });
                  onNotify?.(
                    'success',
                    'Default Global Bag Restored',
                    'Using auto-tinted global primary shopping bag sculpture.',
                    2600
                  );
                }}
                className="text-[10px] text-rose-600 hover:underline cursor-pointer"
              >
                Use Default Global Bag
              </button>
            )}
          </div>
          <label className="flex items-center justify-center gap-1.5 rounded border border-dashed border-neutral-300 dark:border-neutral-700 py-1.5 text-[10px] font-medium cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900">
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>
              {trustStrip.showcaseImage
                ? 'Replace Custom Showcase Photo'
                : 'Optional: Upload Custom Showcase Photo'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                onReadImageFile(e.target.files?.[0], (url) =>
                  updateTrust({ showcaseImage: url })
                )
              }
            />
          </label>
        </div>
      )}

      {/* Per-Item Dynamic Editor (All 5 Feature Cards) */}
      <div className="space-y-2 rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5">
        <div className="flex items-center justify-between gap-1 flex-wrap">
          <span className="text-[11px] font-semibold">
            Feature Cards ({trustStrip.items.length}/5)
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {trustStrip.items.map((it, idx) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setActiveItemId(it.id)}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                  selectedItem?.id === it.id
                    ? 'bg-[var(--theme-primary)] text-white'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                #{idx + 1}
              </button>
            ))}
            {trustStrip.items.length < 5 && (
              <button
                type="button"
                onClick={handleAddItem}
                title="Add Feature Card"
                className="rounded border border-dashed border-[var(--theme-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary)] cursor-pointer"
              >
                +
              </button>
            )}
          </div>
        </div>

        {selectedItem && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-[10px] text-neutral-500 mb-0.5">
                  Title ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                  value={selectedItem.title[editLang]}
                  onChange={(e) =>
                    updateItem(selectedItem.id, {
                      title: { ...selectedItem.title, [editLang]: e.target.value },
                    })
                  }
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-neutral-500 mb-0.5">Icon</label>
                <select
                  value={selectedItem.icon}
                  onChange={(e) => {
                    updateItem(selectedItem.id, { icon: e.target.value as TrustStripIconKey });
                    onNotify?.('success', 'Card Icon Updated', 'Updated icon in live preview.', 2000);
                  }}
                  className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
                >
                  {TRUST_ICON_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key} className="text-neutral-900">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-neutral-500 mb-0.5">
                Subtitle / Badge ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                dir={editLang === 'ar' ? 'rtl' : 'ltr'}
                value={selectedItem.meta?.[editLang] || ''}
                onChange={(e) =>
                  updateItem(selectedItem.id, {
                    meta: { ...selectedItem.meta, [editLang]: e.target.value },
                  })
                }
                className="w-full rounded border border-neutral-200 dark:border-neutral-800 bg-transparent px-2 py-1 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <img
                src={selectedItem.image}
                alt={selectedItem.title[locale]}
                className="h-10 w-10 rounded-t-full rounded-b-md object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
              />
              <label className="flex-1 flex items-center justify-center gap-1.5 rounded border border-dashed border-neutral-300 dark:border-neutral-700 py-1.5 text-[10px] font-medium cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900">
                <Upload className="h-3 w-3" aria-hidden="true" />
                <span>Replace Arch Card Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    onReadImageFile(e.target.files?.[0], (url) =>
                      updateItem(selectedItem.id, { image: url })
                    )
                  }
                />
              </label>
              {trustStrip.items.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleDeleteItem(selectedItem.id)}
                  title="Delete Card"
                  className="rounded border border-rose-200 dark:border-rose-900 p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * GLOBAL COMPONENT LOCK BAR (Top Bar · Header · Footer)
 * ========================================================================== */
interface GlobalComponentLockBarProps {
  title: string;
  locked: boolean;
  onToggleLock: () => void;
  onResetDefault: () => void;
}

export const GlobalComponentLockBar: React.FC<GlobalComponentLockBarProps> = ({
  title,
  locked,
  onToggleLock,
  onResetDefault,
}) => (
  <div
    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
      locked
        ? 'border-amber-300/70 bg-amber-50/70 dark:border-amber-800/50 dark:bg-amber-950/25'
        : 'border-emerald-300/70 bg-emerald-50/60 dark:border-emerald-800/50 dark:bg-emerald-950/25'
    }`}
  >
    <div className="min-w-0">
      <p className="font-semibold flex items-center gap-1.5">
        {locked ? (
          <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
        ) : (
          <Unlock className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{title}</span>
      </p>
      <p className="text-[10px] text-neutral-500">
        {locked
          ? 'Global Lock ON (Synced across all pages · Unlock to edit)'
          : 'Unlocked · Changes sync live across all storefront pages'}
      </p>
    </div>
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={onToggleLock}
        className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer ${
          locked
            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
            : 'border border-neutral-300 dark:border-neutral-700'
        }`}
      >
        {locked ? 'Unlock' : 'Lock'}
      </button>
      <button
        type="button"
        onClick={onResetDefault}
        title="Restore Default"
        className="rounded-md border border-neutral-300 dark:border-neutral-700 p-1 text-neutral-600 dark:text-neutral-300 hover:text-[var(--theme-primary)] cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  </div>
);
