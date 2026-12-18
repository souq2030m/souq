import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eraser,
  EyeOff,
  Globe,
  Lock,
  ImagePlus,
  Pencil,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { Locale, PageSectionInstance, SectionMotionEffect, UserRole } from '../../types/theme';
import { ShapeDivider } from './ShapeDivider';

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'a,button,input,textarea,select,label,[role="button"],[role="tab"],[contenteditable="true"]',
    ),
  );
}

export const SECTION_MOTION_LABELS: Record<SectionMotionEffect, { en: string; ar: string }> = {
  reveal: { en: 'Reveal', ar: 'كشف سلس' },
  zoom_in: { en: 'Zoom In', ar: 'تكبير تدريجي' },
  zoom_out: { en: 'Zoom Out', ar: 'تصغير تدريجي' },
  scale: { en: 'Scale Pop', ar: 'تمدد انسيابي' },
  slide_up: { en: 'Slide Up', ar: 'انزلاق للأعلى' },
  fade: { en: 'Soft Fade', ar: 'تلاشي ناعم' },
  none: { en: 'Instant (None)', ar: 'فوري (بدون)' },
};

/** Lifetime: never opacity:0 on enter — that paints blank gaps while scrolling. */
function getMotionPreset(effect: SectionMotionEffect) {
  switch (effect) {
    case 'zoom_in':
      return {
        initial: { opacity: 1, scale: 0.985 },
        whileInView: { opacity: 1, scale: 1 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'zoom_out':
      return {
        initial: { opacity: 1, scale: 1.02 },
        whileInView: { opacity: 1, scale: 1 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'scale':
      return {
        initial: { opacity: 1, scale: 0.99, y: 6 },
        whileInView: { opacity: 1, scale: 1, y: 0 },
        transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'slide_up':
      return {
        initial: { opacity: 1, y: 10 },
        whileInView: { opacity: 1, y: 0 },
        transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'fade':
      return {
        initial: { opacity: 1 },
        whileInView: { opacity: 1 },
        transition: { duration: 0.01, ease: 'easeOut' as const },
      };
    case 'reveal':
    default:
      return {
        initial: { opacity: 1, y: 8 },
        whileInView: { opacity: 1, y: 0 },
        transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
      };
  }
}

/* ============================================================================
 * NON-OVERLAPPING VISUAL SECTION STUDIO BAR + ULTRA-FAST GPU SCROLL MOTION
 * Cleanly sits ABOVE each section (never overlaps section headers or content)
 * Supports Per-Section Lock/Unlock, Auto-Duplicate Row, Copy/Paste Below,
 * Move, Hide, Delete, & Scroll Transitions (Reveal / Zoom In / Zoom Out / Scale)
 * ========================================================================== */
interface VisualSectionWrapperProps {
  section: PageSectionInstance;
  index: number;
  total: number;
  role: UserRole;
  locale: Locale;
  isSelected: boolean;
  hasClipboard: boolean;
  clipboardLabel?: string;
  defaultAnimation?: SectionMotionEffect;
  animationsEnabled?: boolean;
  hideControls?: boolean;
  onEdit: (section: PageSectionInstance) => void;
  onToggleLock: (id: string) => void;
  onLockedAttempt: (section: PageSectionInstance, actionLabel: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
  onDuplicate: (id: string) => void;
  onCopy: (section: PageSectionInstance) => void;
  onPasteAfter: (id: string) => void;
  onHide: (id: string) => void;
  onDelete: (id: string) => void;
  /** Elementor-style Clear Editing — reset this section's style overrides */
  onClearEditing?: (id: string) => void;
  children: React.ReactNode;
}

export const VisualSectionWrapper: React.FC<VisualSectionWrapperProps> = ({
  section,
  index,
  total,
  role,
  locale,
  isSelected,
  hasClipboard,
  clipboardLabel,
  defaultAnimation = 'reveal',
  animationsEnabled = true,
  hideControls = false,
  onEdit,
  onToggleLock,
  onLockedAttempt,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onCopy,
  onPasteAfter,
  onHide,
  onDelete,
  onClearEditing,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const effectiveMotion: SectionMotionEffect = section.style?.motionEffect || defaultAnimation;
  // Hero (index 0) paints immediately for 0ms LCP speed; below-the-fold sections animate on GPU scroll
  const shouldAnimate =
    animationsEnabled &&
    !prefersReducedMotion &&
    effectiveMotion !== 'none' &&
    !(index === 0 && section.type === 'hero');

  const paddingClass =
    section.style?.paddingY === 'compact'
      ? 'py-0'
      : section.style?.paddingY === 'spacious'
        ? 'py-4'
        : '';

  const customStyle: React.CSSProperties = {};
  if (section.style?.backgroundColor) {
    customStyle.backgroundColor = section.style.backgroundColor;
  }
  if (section.style?.textColor) {
    customStyle.color = section.style.textColor;
  }
  if (section.style?.fontFamily) {
    customStyle.fontFamily = section.style.fontFamily;
  }
  if (section.style?.textAlign) {
    customStyle.textAlign = section.style.textAlign;
  }
  if (section.style?.borderRadius) {
    customStyle.borderRadius = section.style.borderRadius;
    customStyle.overflow = customStyle.overflow ?? 'hidden';
  }
  if (section.style?.boxShadow) {
    customStyle.boxShadow = section.style.boxShadow;
  }
  if (section.style?.iconColor) {
    (customStyle as React.CSSProperties & Record<string, string>)['--theme-icon'] =
      section.style.iconColor;
    (customStyle as React.CSSProperties & Record<string, string>)['--section-icon'] =
      section.style.iconColor;
  }
  if (section.style?.buttonBg) {
    (customStyle as React.CSSProperties & Record<string, string>)['--theme-primary'] =
      section.style.buttonBg;
    (customStyle as React.CSSProperties & Record<string, string>)['--section-btn-bg'] =
      section.style.buttonBg;
  }
  if (section.style?.buttonText) {
    (customStyle as React.CSSProperties & Record<string, string>)['--section-btn-text'] =
      section.style.buttonText;
    (customStyle as React.CSSProperties & Record<string, string>)['--theme-on-primary'] =
      section.style.buttonText;
  }

  const shapeH = section.style?.shapeDividerHeight || 56;
  const shapeColor =
    section.style?.shapeDividerColor ||
    section.style?.backgroundColor ||
    'var(--theme-bg)';
  const shapeTop = section.style?.shapeDividerTop;
  const shapeBottom = section.style?.shapeDividerBottom;

  const renderAnimatedBody = () => {
    const perfClass = section.type === 'hero' ? '' : 'perf-section';
    const sectionClass = `${perfClass} ${paddingClass} selia-section-skin relative`.trim();
    const shapes = (
      <>
        <ShapeDivider kind={shapeTop} position="top" color={shapeColor} heightPx={shapeH} />
        <ShapeDivider kind={shapeBottom} position="bottom" color={shapeColor} heightPx={shapeH} />
      </>
    );
    if (!shouldAnimate) {
      return (
        <div style={customStyle} className={sectionClass} data-selia-section={section.type}>
          {shapes}
          {children}
        </div>
      );
    }

    const preset = getMotionPreset(effectiveMotion);
    return (
      <motion.div
        key={`${section.id}-${effectiveMotion}`}
        style={customStyle}
        className={sectionClass}
        data-selia-section={section.type}
        initial={preset.initial}
        whileInView={preset.whileInView}
        viewport={{ once: true, amount: 0.01, margin: '120px 0px' }}
        transition={preset.transition}
      >
        {shapes}
        {children}
      </motion.div>
    );
  };

  // Zero visual editor chrome in live customer view or when merchant clicks "Hide Bars" — keeps smooth GPU scroll intact!
  if (role === 'customer' || hideControls) {
    return renderAnimatedBody();
  }

  const isLocked = Boolean(section.locked);

  const guardLocked = (actionLabel: string, fn: () => void) => {
    if (isLocked) {
      onLockedAttempt(section, actionLabel);
      return;
    }
    fn();
  };

  return (
    <div
      id={`studio-sec-${section.id}`}
      className={`group/sec relative transition-colors ${
        isSelected
          ? 'ring-2 ring-[var(--theme-primary)] ring-inset'
          : 'border-t border-neutral-200/80 dark:border-neutral-800/80'
      }`}
    >
      {/* Dedicated Non-Overlapping Section Studio Header Bar (Fixed 38px height on Hero so Transparent Header offsets cleanly below it) */}
      <div
        dir="ltr"
        className={`flex flex-wrap items-center justify-between gap-2 px-3 min-h-[38px] py-1.5 text-[11px] border-b transition-colors ${
          isSelected
            ? 'bg-[var(--theme-primary)]/10 border-[var(--theme-primary)]/35 text-neutral-900 dark:text-white'
            : isLocked
              ? 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/40 text-neutral-800 dark:text-neutral-100'
              : 'bg-neutral-100/95 dark:bg-[#141519] border-neutral-200/90 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200'
        }`}
      >
        {/* Left: Row Number + Section Title + Lock/Unlock + Active Scroll Motion */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded bg-neutral-200/90 dark:bg-neutral-800 px-1.5 font-theme-mono text-[10px] font-bold text-neutral-700 dark:text-neutral-300">
            #{index + 1}
          </span>
          <span className="font-semibold truncate max-w-[170px] sm:max-w-[240px]">
            {section.label[locale]}
          </span>

          <button
            type="button"
            onClick={() => onToggleLock(section.id)}
            title={
              isLocked
                ? 'Unlock this section to move, duplicate, hide, or delete'
                : 'Lock this section to protect its position'
            }
            className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[10px] font-semibold transition-colors cursor-pointer ${
              isLocked
                ? 'border-amber-400/80 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                : 'border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:border-[var(--theme-primary)]'
            }`}
          >
            {isLocked ? (
              <>
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Locked</span>
              </>
            ) : (
              <>
                <Unlock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Unlocked</span>
              </>
            )}
          </button>

          {section.type !== 'hero' && (
            <span className="hidden md:inline-flex items-center gap-1 rounded bg-white/80 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-neutral-800 px-1.5 py-0.5 text-[9.5px] font-medium text-neutral-500 dark:text-neutral-400">
              <Sparkles className="h-2.5 w-2.5 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>{SECTION_MOTION_LABELS[effectiveMotion]?.en || 'Reveal'}</span>
            </span>
          )}
        </div>

        {/* Right: Clear Labeled Action Controls */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(section)}
            title="Edit Section Settings"
            className="inline-flex h-6 items-center gap-1 rounded-md bg-[var(--theme-primary)] px-2.5 font-semibold text-white hover:brightness-110 cursor-pointer"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            <span>Edit</span>
          </button>

          {onClearEditing && (
            <button
              type="button"
              onClick={() => onClearEditing(section.id)}
              title={locale === 'ar' ? 'مسح التحرير' : 'Clear Editing'}
              className="inline-flex h-6 items-center gap-1 rounded-md border border-rose-300/70 dark:border-rose-800/60 bg-white dark:bg-neutral-900 px-2 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <Eraser className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">{locale === 'ar' ? 'مسح' : 'Clear'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onEdit(section)}
            title={locale === 'ar' ? 'فتح التخصيص ورفع الوسائط' : 'Open customize + media upload'}
            className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--theme-primary)]/40 bg-white dark:bg-neutral-900 px-2 font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-primary)]/10 cursor-pointer"
          >
            <ImagePlus className="h-3 w-3" aria-hidden="true" />
            <span>{locale === 'ar' ? 'وسائط' : 'Media'}</span>
          </button>

          <button
            type="button"
            disabled={!isLocked && index === 0}
            onClick={() => guardLocked('Move Up', () => onMoveUp(section.id))}
            title={isLocked ? 'Unlock section first to move up' : 'Move Section Up'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer ${
              isLocked ? 'opacity-45' : ''
            }`}
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!isLocked && index === total - 1}
            onClick={() => guardLocked('Move Down', () => onMoveDown(section.id))}
            title={isLocked ? 'Unlock section first to move down' : 'Move Section Down'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer ${
              isLocked ? 'opacity-45' : ''
            }`}
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => guardLocked('Duplicate', () => onDuplicate(section.id))}
            title="Auto-Duplicate as New Row Below"
            className={`inline-flex h-6 items-center gap-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 font-medium hover:border-[var(--theme-primary)] cursor-pointer ${
              isLocked ? 'opacity-45' : ''
            }`}
          >
            <CopyPlus className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            type="button"
            onClick={() => onCopy(section)}
            title="Copy Section to Clipboard"
            className="inline-flex h-6 items-center gap-1 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 font-medium hover:border-[var(--theme-primary)] cursor-pointer"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Copy</span>
          </button>

          {hasClipboard && (
            <button
              type="button"
              onClick={() => guardLocked('Paste Below', () => onPasteAfter(section.id))}
              title={
                clipboardLabel
                  ? `Paste "${clipboardLabel}" as a new row below`
                  : 'Paste Copied Section as New Row Below'
              }
              className="inline-flex h-6 items-center gap-1 rounded-md bg-emerald-600 px-2.5 font-semibold text-white hover:bg-emerald-700 shadow-xs cursor-pointer"
            >
              <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
              <span>Paste Below</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => guardLocked('Hide', () => onHide(section.id))}
            title={isLocked ? 'Unlock section first to hide' : 'Hide Section'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md hover:bg-white dark:hover:bg-neutral-800 cursor-pointer ${
              isLocked ? 'opacity-45' : ''
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => guardLocked('Delete', () => onDelete(section.id))}
            title={isLocked ? 'Unlock section first to delete' : 'Delete Section (Saved to History)'}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10 cursor-pointer ${
              isLocked ? 'opacity-45' : ''
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Click section (merchant only) → jump into Customize bar for that section */}
      <div
        role="presentation"
        className="relative cursor-pointer"
        title={locale === 'ar' ? 'انقر للتخصيص' : 'Click to customize this section'}
        onClick={(e) => {
          if (isInteractiveTarget(e.target)) return;
          onEdit(section);
        }}
      >
        {renderAnimatedBody()}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover/sec:opacity-100 ring-1 ring-inset ring-[var(--theme-primary)]/25"
        />
      </div>
    </div>
  );
};

/* ============================================================================
 * NON-OVERLAPPING GLOBAL COMPONENT STUDIO BAR (Top Bar · Header · Footer)
 * Gives merchant 1-click Lock/Unlock & Edit right on the canvas without overlap
 * ========================================================================== */
interface GlobalComponentStudioBarProps {
  role: UserRole;
  label: string;
  locked: boolean;
  hideControls?: boolean;
  onToggleLock: () => void;
  onEdit: () => void;
  onClearEditing?: () => void;
  onHideAllBars?: () => void;
}

export const GlobalComponentStudioBar: React.FC<GlobalComponentStudioBarProps> = ({
  role,
  label,
  locked,
  hideControls = false,
  onToggleLock,
  onEdit,
  onClearEditing,
  onHideAllBars,
}) => {
  if (role === 'customer' || hideControls) return null;

  return (
    <div
      dir="ltr"
      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1 text-[10px] border-b transition-colors ${
        locked
          ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/40 text-amber-900 dark:text-amber-200'
          : 'bg-emerald-50/85 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-800/40 text-emerald-900 dark:text-emerald-200'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Globe className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
        <span className="inline-flex items-center gap-1 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">
          Live Edit
        </span>
        <span className="font-semibold truncate">{label}</span>
        <span className="hidden sm:inline opacity-70">
          {locked
            ? '· Protected from accidental movement (Global Sync)'
            : '· Unlocked · Live Global Sync Across All Pages'}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleLock}
          className={`inline-flex h-5 items-center gap-1 rounded px-2 font-semibold cursor-pointer ${
            locked
              ? 'bg-amber-600 text-white hover:bg-amber-700'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          {locked ? (
            <>
              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Unlock</span>
            </>
          ) : (
            <>
              <Unlock className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Lock</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-5 items-center gap-1 rounded border border-current/25 bg-white/80 dark:bg-neutral-900/80 px-2 font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-white cursor-pointer"
        >
          <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
          <span>Edit</span>
        </button>

        {onClearEditing && (
          <button
            type="button"
            onClick={onClearEditing}
            title="Clear Editing"
            className="inline-flex h-5 items-center gap-1 rounded border border-rose-300/60 bg-white/90 dark:bg-neutral-900/80 px-2 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 cursor-pointer"
          >
            <Eraser className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}

        <button
          type="button"
          onClick={onEdit}
          title="Open customize + media upload"
          className="inline-flex h-5 items-center gap-1 rounded border border-current/25 bg-white/80 dark:bg-neutral-900/80 px-2 font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-white cursor-pointer"
        >
          <ImagePlus className="h-2.5 w-2.5" aria-hidden="true" />
          <span>Media</span>
        </button>

        {onHideAllBars && (
          <button
            type="button"
            onClick={onHideAllBars}
            title="Hide all Global & Section Edit Bars (Restore anytime from top Studio Bar)"
            aria-label="Hide all edit bars"
            className="inline-flex h-5 items-center gap-1 rounded border border-current/25 bg-white/80 dark:bg-neutral-900/80 px-2 font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-white cursor-pointer"
          >
            <EyeOff className="h-2.5 w-2.5" aria-hidden="true" />
            <span className="hidden md:inline">Hide</span>
          </button>
        )}
      </div>
    </div>
  );
};
