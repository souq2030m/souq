import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Palette,
  Type,
  Shapes,
  History,
  RotateCcw,
  Sliders,
  Zap,
  Save,
  PaintBucket,
  ALargeSmall,
  Minus,
  Plus,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import {
  BRAND_FONTS,
  BRAND_FONT_WEIGHTS,
  BRAND_FONT_WEIGHT_ORDER,
  BRAND_ICON_RADIUS,
  BRAND_PALETTES,
  DEFAULT_BRAND,
  TOP_15_PALETTES,
  applyStoreArabicTypography,
  ensureBrandFontStylesheet,
  parseHexColor,
  readableTextForTheme,
  resolveArFontStack,
  type BrandFontArId,
  type BrandFontEnId,
  type BrandFontId,
  type BrandFontWeight,
  type BrandIconStyle,
  type BrandPaletteId,
  type BrandState,
} from '../../i18n/branding';
import { useToast } from './ToastProvider';
import { fetchPlatformSettings, updatePlatformSettings } from '../../api/tenantApi';
import { isApiEnabled } from '../../api/client';
import { StoreFontSelect } from '../store/fonts/StoreFontSelect';
import {
  STORE_ARABIC_FONT_COUNT,
  STORE_ENGLISH_FONT_COUNT,
  ensureStoreGoogleFontLoaded,
  googleFontsCssUrl,
} from '../../data/storeGoogleFontsCatalog';

type PageColorSnap = {
  bg: string;
  text: string;
  bgOn: boolean;
  textOn: boolean;
  at: number;
};

const PAGE_COLOR_HISTORY_MAX = 12;

/** Holst platform defaults — Page colors (bg / text / button / modal body+header / sidebar / scrollbar / hover). */
const DEFAULT_PAGE_BG = BRAND_PALETTES.holst.p50; // #e2f4f0
const DEFAULT_PAGE_TEXT = BRAND_PALETTES.holst.p950; // #04222b
const DEFAULT_BUTTON_COLOR = BRAND_PALETTES.holst.p600; // #1d8b94
const DEFAULT_MODAL_SURFACE = '#ffffff';
const DEFAULT_MODAL_HEADER = BRAND_PALETTES.holst.p600; // #1d8b94 — never black
const DEFAULT_SIDEBAR_COLOR = '#0f172a';
const DEFAULT_HOVER_TEXT = '#ffffff';
const DEFAULT_SCROLLBAR_COLOR = BRAND_PALETTES.holst.p400; // #4fb8b4

export type StoreUiColorPatch = {
  bg?: string | null;
  text?: string | null;
  button?: string | null;
  modal?: string | null;
  modalHeader?: string | null;
  sidebar?: string | null;
  hoverText?: string | null;
  scrollbar?: string | null;
};

function modalHeaderFgFor(hex: string): string {
  const rgb = parseHexColor(hex);
  if (!rgb) return '#ffffff';
  const luma = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luma < 0.55 ? '#ffffff' : '#04222b';
}

function paintModalHeaderVars(hex: string) {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--modal-header', hex);
  document.documentElement.style.setProperty('--modal-header-fg', modalHeaderFgFor(hex));
}

const historyStorageKey = (scope: string) => `unityteck_page_color_history_${scope}`;

function readStoredColorHistory(scope: string): PageColorSnap[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(historyStorageKey(scope));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PageColorSnap[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s) =>
          s &&
          typeof s.bg === 'string' &&
          typeof s.text === 'string' &&
          typeof s.bgOn === 'boolean' &&
          typeof s.textOn === 'boolean',
      )
      .slice(0, PAGE_COLOR_HISTORY_MAX);
  } catch {
    return [];
  }
}

function writeStoredColorHistory(scope: string, list: PageColorSnap[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(historyStorageKey(scope), JSON.stringify(list.slice(0, PAGE_COLOR_HISTORY_MAX)));
  } catch {
    /* quota / private mode */
  }
}

/** Map catalog family name → BrandFontArId when curated id exists. */
const AR_FAMILY_TO_BRAND_ID: Record<string, BrandFontArId> = {
  'SF Arabic': 'sf-arabic',
  Cairo: 'cairo',
  Tajawal: 'tajawal',
  'Noto Sans Arabic': 'noto',
  'IBM Plex Sans Arabic': 'ibm-plex-ar',
  Almarai: 'almarai',
  'Readex Pro': 'readex-pro',
  'Noto Kufi Arabic': 'noto-kufi',
  Amiri: 'amiri',
  'Markazi Text': 'markazi',
  Changa: 'changa',
  'El Messiri': 'el-messiri',
  Alexandria: 'alexandria',
  'Reem Kufi': 'reem-kufi',
  'Noto Naskh Arabic': 'noto-naskh',
};

const EN_FAMILY_TO_BRAND_ID: Record<string, BrandFontEnId> = {
  'Plus Jakarta Sans': 'jakarta',
  Inter: 'inter',
  'DM Sans': 'dm-sans',
  Manrope: 'manrope',
  Outfit: 'outfit',
  Poppins: 'poppins',
  Urbanist: 'urbanist',
  Roboto: 'roboto',
  'Open Sans': 'open-sans',
  Lato: 'lato',
  Montserrat: 'montserrat',
  'Nunito Sans': 'nunito-sans',
  'Source Sans 3': 'source-sans-3',
  'Work Sans': 'work-sans',
  Rubik: 'rubik',
};

/**
 * Shared Master + Store branding:
 * Top 15 palettes + custom hex · EN/AR fonts · weights · icon shapes.
 * Applies globally via CSS variables (pages, tables, forms, modals).
 * Master: persistPlatform saves branding into platform_settings (live MySQL).
 */
export type StoreTypographyPatch = {
  fontAr?: BrandFontArId;
  fontWeight?: BrandFontWeight;
  customFontFamilyAr?: string | null;
  customFontUrlAr?: string | null;
  fontSizePx?: number;
};

export const BrandingPanel: React.FC<{
  title?: string;
  activePalette?: BrandPaletteId | null;
  onPaletteSelect?: (id: BrandPaletteId) => void;
  storeScoped?: boolean;
  /** Master Settings — load/save branding via /platform/settings */
  persistPlatform?: boolean;
  /** Store Appearance: sync UI colors into per-store chromeBrand for Save appearance */
  onStoreColorsChange?: (next: StoreUiColorPatch) => void;
  /** Store Appearance: sync Arabic font + weight into per-store chromeBrand */
  onStoreTypographyChange?: (next: StoreTypographyPatch) => void;
  /** Hydrate Arabic font dropdown from this store's chromeBrand */
  initialStoreTypography?: StoreTypographyPatch | null;
  /** Persist History/Restore per store_id (or master/platform scope) */
  colorHistoryKey?: string;
  /** Hydrate UI color rows from this store's chromeBrand */
  initialStoreUiColors?: StoreUiColorPatch | null;
  /**
   * Master gate: when false (store default), Holst look only — colors/fonts/radius locked.
   * Master Appearance panel stays editable (pass true / omit).
   */
  customizeEnabled?: boolean;
  /** Owner fonts unlock — colors still follow customizeEnabled. */
  fontsEnabled?: boolean;
}> = ({
  title,
  activePalette,
  onPaletteSelect,
  storeScoped = false,
  persistPlatform = false,
  onStoreColorsChange,
  onStoreTypographyChange,
  initialStoreTypography = null,
  colorHistoryKey,
  initialStoreUiColors = null,
  customizeEnabled = true,
  fontsEnabled = false,
}) => {
  const {
    brand,
    setBrand,
    setPalette,
    setFont,
    setIconStyle,
    setFontWeight,
    locale,
  } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const historyScope =
    colorHistoryKey || (storeScoped ? 'store' : persistPlatform ? 'platform' : 'master');
  const [customHex, setCustomHex] = useState(
    brand.customAccentHex || initialStoreUiColors?.button || DEFAULT_BUTTON_COLOR,
  );
  const [scrollbarHex, setScrollbarHex] = useState(
    brand.customScrollbarHex || initialStoreUiColors?.scrollbar || DEFAULT_SCROLLBAR_COLOR,
  );
  const [bgHex, setBgHex] = useState(
    brand.customBgHex || initialStoreUiColors?.bg || DEFAULT_PAGE_BG,
  );
  const [textHex, setTextHex] = useState(
    brand.customTextHex || initialStoreUiColors?.text || DEFAULT_PAGE_TEXT,
  );
  const [modalHex, setModalHex] = useState(initialStoreUiColors?.modal || DEFAULT_MODAL_SURFACE);
  const [modalHeaderHex, setModalHeaderHex] = useState(
    brand.customModalHeaderHex || initialStoreUiColors?.modalHeader || DEFAULT_MODAL_HEADER,
  );
  const [sidebarHex, setSidebarHex] = useState(
    initialStoreUiColors?.sidebar || DEFAULT_SIDEBAR_COLOR,
  );
  const [hoverHex, setHoverHex] = useState(initialStoreUiColors?.hoverText || DEFAULT_HOVER_TEXT);
  const [modalActive, setModalActive] = useState(Boolean(initialStoreUiColors?.modal));
  const [modalHeaderActive, setModalHeaderActive] = useState(
    Boolean(brand.customModalHeaderHex || initialStoreUiColors?.modalHeader),
  );
  const [sidebarActive, setSidebarActive] = useState(Boolean(initialStoreUiColors?.sidebar));
  const [hoverActive, setHoverActive] = useState(Boolean(initialStoreUiColors?.hoverText));
  const [buttonActive, setButtonActive] = useState(
    Boolean(brand.customAccentHex || initialStoreUiColors?.button),
  );
  const [scrollbarActive, setScrollbarActive] = useState(
    Boolean(brand.customScrollbarHex || initialStoreUiColors?.scrollbar),
  );
  const [storeBgActive, setStoreBgActive] = useState(Boolean(brand.customBgHex));
  const [storeTextActive, setStoreTextActive] = useState(Boolean(brand.customTextHex));
  const [storeWeight, setStoreWeight] = useState<BrandFontWeight | null>(null);
  const [storeFontSizePx, setStoreFontSizePx] = useState<number | null>(null);
  const [colorHistory, setColorHistory] = useState<PageColorSnap[]>(() =>
    readStoredColorHistory(historyScope),
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyMenuRef = useRef<HTMLDivElement | null>(null);
  const [customFontName, setCustomFontName] = useState(brand.customFontFamilyAr || '');
  const [customFontUrl, setCustomFontUrl] = useState(brand.customFontUrlAr || '');
  const [platformBusy, setPlatformBusy] = useState(false);
  const [platformHydrated, setPlatformHydrated] = useState(!persistPlatform);
  const isDark = false;
  const effectiveWeight: BrandFontWeight =
    (storeScoped && storeWeight) || brand.fontWeight || 'regular';
  const effectiveFontSizePx =
    storeScoped && storeFontSizePx != null ? storeFontSizePx : brand.fontSizePx || 16;
  const weightMeta = BRAND_FONT_WEIGHTS[effectiveWeight];
  const showClearBg = storeScoped ? storeBgActive : Boolean(brand.customBgHex);
  const showClearText = storeScoped ? storeTextActive : Boolean(brand.customTextHex);

  const readPageColorSnap = (): PageColorSnap => ({
    bg: (bgHex || DEFAULT_PAGE_BG).startsWith('#') ? bgHex || DEFAULT_PAGE_BG : `#${bgHex}`,
    text: (textHex || DEFAULT_PAGE_TEXT).startsWith('#')
      ? textHex || DEFAULT_PAGE_TEXT
      : `#${textHex}`,
    bgOn: showClearBg,
    textOn: showClearText,
    at: Date.now(),
  });

  const pushPageColorHistory = (snap: PageColorSnap) => {
    setColorHistory((prev) => {
      const last = prev[0];
      if (
        last &&
        last.bg === snap.bg &&
        last.text === snap.text &&
        last.bgOn === snap.bgOn &&
        last.textOn === snap.textOn
      ) {
        return prev;
      }
      const next = [snap, ...prev].slice(0, PAGE_COLOR_HISTORY_MAX);
      writeStoredColorHistory(historyScope, next);
      return next;
    });
  };

  const applyPageColorSnap = (snap: PageColorSnap) => {
    const bg = snap.bgOn ? snap.bg : null;
    const text = snap.textOn ? snap.text : null;
    setBgHex(snap.bg);
    setTextHex(snap.text);
    if (storeScoped) {
      setStoreBgActive(snap.bgOn);
      setStoreTextActive(snap.textOn);
      onStoreColorsChange?.({ bg, text });
    } else {
      setBrand({
        customBgHex: bg,
        customTextHex: text,
      });
    }
  };

  useEffect(() => {
    if (brand.customAccentHex) setCustomHex(brand.customAccentHex);
  }, [brand.customAccentHex]);

  useEffect(() => {
    if (brand.customScrollbarHex) setScrollbarHex(brand.customScrollbarHex);
  }, [brand.customScrollbarHex]);

  useEffect(() => {
    if (brand.customModalHeaderHex) {
      setModalHeaderHex(brand.customModalHeaderHex);
      setModalHeaderActive(true);
      paintModalHeaderVars(brand.customModalHeaderHex);
    } else if (!storeScoped) {
      setModalHeaderActive(false);
      paintModalHeaderVars(DEFAULT_MODAL_HEADER);
    }
  }, [brand.customModalHeaderHex, storeScoped]);

  useEffect(() => {
    if (brand.customBgHex) {
      setBgHex(brand.customBgHex);
      setStoreBgActive(true);
    } else if (!storeScoped) {
      setStoreBgActive(false);
    }
  }, [brand.customBgHex, storeScoped]);

  useEffect(() => {
    if (brand.customTextHex) {
      setTextHex(brand.customTextHex);
      setStoreTextActive(true);
    } else if (!storeScoped) {
      setStoreTextActive(false);
    }
  }, [brand.customTextHex, storeScoped]);

  useEffect(() => {
    if (brand.customFontFamilyAr) setCustomFontName(brand.customFontFamilyAr);
  }, [brand.customFontFamilyAr]);

  useEffect(() => {
    if (brand.customFontUrlAr) setCustomFontUrl(brand.customFontUrlAr);
  }, [brand.customFontUrlAr]);

  /** Hydrate modern UI color rows from store chrome (skip when Master locked → Holst only) */
  useEffect(() => {
    if (!storeScoped || !initialStoreUiColors || !customizeEnabled) return;
    if (initialStoreUiColors.bg) {
      setBgHex(initialStoreUiColors.bg);
      setStoreBgActive(true);
    }
    if (initialStoreUiColors.text) {
      setTextHex(initialStoreUiColors.text);
      setStoreTextActive(true);
    }
    if (initialStoreUiColors.button) {
      const btn = String(initialStoreUiColors.button).trim().toLowerCase();
      // Platform / legacy navy = Holst default, not a merchant override
      if (btn === '#1e293b' || btn === DEFAULT_BUTTON_COLOR.toLowerCase()) {
        setCustomHex(DEFAULT_BUTTON_COLOR);
        setButtonActive(false);
      } else {
        setCustomHex(initialStoreUiColors.button);
        setButtonActive(true);
      }
    }
    if (initialStoreUiColors.modal) {
      setModalHex(initialStoreUiColors.modal);
      setModalActive(true);
    }
    if (initialStoreUiColors.modalHeader) {
      setModalHeaderHex(initialStoreUiColors.modalHeader);
      setModalHeaderActive(true);
    }
    if (initialStoreUiColors.sidebar) {
      setSidebarHex(initialStoreUiColors.sidebar);
      setSidebarActive(true);
    }
    if (initialStoreUiColors.hoverText) {
      setHoverHex(initialStoreUiColors.hoverText);
      setHoverActive(true);
    }
    if (initialStoreUiColors.scrollbar) {
      setScrollbarHex(initialStoreUiColors.scrollbar);
      setScrollbarActive(true);
    }
  }, [
    storeScoped,
    customizeEnabled,
    initialStoreUiColors?.bg,
    initialStoreUiColors?.text,
    initialStoreUiColors?.button,
    initialStoreUiColors?.modal,
    initialStoreUiColors?.modalHeader,
    initialStoreUiColors?.sidebar,
    initialStoreUiColors?.hoverText,
    initialStoreUiColors?.scrollbar,
  ]);

  /** Store-isolated hydrate: this store's chromeBrand typography → live prefs */
  useEffect(() => {
    if (!storeScoped || !initialStoreTypography) return;
    const patch: Partial<BrandState> = {};
    if (initialStoreTypography.fontAr) {
      patch.fontAr = initialStoreTypography.fontAr;
      patch.font = initialStoreTypography.fontAr;
    }
    if (initialStoreTypography.fontWeight) {
      patch.fontWeight = initialStoreTypography.fontWeight;
    }
    if (typeof initialStoreTypography.fontSizePx === 'number') {
      patch.fontSizePx = initialStoreTypography.fontSizePx;
    }
    if (initialStoreTypography.customFontFamilyAr !== undefined) {
      patch.customFontFamilyAr = initialStoreTypography.customFontFamilyAr;
      if (initialStoreTypography.customFontFamilyAr) {
        setCustomFontName(initialStoreTypography.customFontFamilyAr);
      }
    }
    if (initialStoreTypography.customFontUrlAr !== undefined) {
      patch.customFontUrlAr = initialStoreTypography.customFontUrlAr;
      if (initialStoreTypography.customFontUrlAr) {
        setCustomFontUrl(initialStoreTypography.customFontUrlAr);
      }
    }
    if (Object.keys(patch).length) setBrand(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once per store chrome snapshot
  }, [storeScoped, initialStoreTypography?.fontAr, initialStoreTypography?.fontWeight, initialStoreTypography?.fontSizePx]);

  const pushStoreTypography = (next: StoreTypographyPatch) => {
    if (storeScoped) onStoreTypographyChange?.(next);
  };

  useEffect(() => {
    if (!persistPlatform || !isApiEnabled()) {
      setPlatformHydrated(true);
      return;
    }
    let cancelled = false;
    void fetchPlatformSettings()
      .then((res) => {
        if (cancelled) return;
        const raw = (res.data?.branding || {}) as Partial<BrandState>;
        const next: Partial<BrandState> = {
          palette: (raw.palette as BrandPaletteId) || DEFAULT_BRAND.palette,
          fontEn: (raw.fontEn as BrandFontEnId) || DEFAULT_BRAND.fontEn,
          fontAr: (raw.fontAr as BrandFontArId) || DEFAULT_BRAND.fontAr,
          iconStyle: (raw.iconStyle as BrandIconStyle) || DEFAULT_BRAND.iconStyle,
          fontWeight: (raw.fontWeight as BrandFontWeight) || DEFAULT_BRAND.fontWeight,
          customAccentHex: raw.customAccentHex ?? null,
          customScrollbarHex: raw.customScrollbarHex ?? null,
          customBgHex: raw.customBgHex ?? null,
          customTextHex: raw.customTextHex ?? null,
          customModalHeaderHex: raw.customModalHeaderHex ?? null,
          customFontFamilyAr: raw.customFontFamilyAr ?? null,
          customFontUrlAr: raw.customFontUrlAr ?? null,
        };
        const activeFont =
          locale === 'ar'
            ? (next.fontAr as BrandFontId) || DEFAULT_BRAND.font
            : (next.fontEn as BrandFontId) || DEFAULT_BRAND.font;
        setBrand({ ...next, font: activeFont });
        if (next.customAccentHex) setCustomHex(String(next.customAccentHex));
        if (next.customScrollbarHex) setScrollbarHex(String(next.customScrollbarHex));
        if (next.customBgHex) setBgHex(String(next.customBgHex));
        if (next.customTextHex) setTextHex(String(next.customTextHex));
        if (next.customModalHeaderHex) {
          setModalHeaderHex(String(next.customModalHeaderHex));
          setModalHeaderActive(true);
          paintModalHeaderVars(String(next.customModalHeaderHex));
        }
        if (next.customFontFamilyAr) setCustomFontName(String(next.customFontFamilyAr));
        if (next.customFontUrlAr) setCustomFontUrl(String(next.customFontUrlAr));
        setPlatformHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setPlatformHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [persistPlatform, locale, setBrand]);

  const savePlatformBranding = async () => {
    if (!persistPlatform) return;
    if (!isApiEnabled()) {
      toast(isAr ? 'الخادم غير متصل — لا يمكن الحفظ' : 'API offline — cannot save', 'warning');
      return;
    }
    if (platformBusy) return;
    setPlatformBusy(true);
    try {
      await updatePlatformSettings({
        branding: {
          palette: brand.palette,
          fontEn: brand.fontEn || DEFAULT_BRAND.fontEn,
          fontAr: brand.fontAr || DEFAULT_BRAND.fontAr,
          iconStyle: brand.iconStyle,
          fontWeight: brand.fontWeight || 'regular',
          customAccentHex: brand.customAccentHex ?? null,
          customScrollbarHex: brand.customScrollbarHex ?? null,
          customBgHex: brand.customBgHex ?? null,
          customTextHex: brand.customTextHex ?? null,
          customModalHeaderHex: brand.customModalHeaderHex ?? null,
          customFontFamilyAr: brand.customFontFamilyAr ?? null,
          customFontUrlAr: brand.customFontUrlAr ?? null,
        },
      });
      toast(
        isAr ? 'تم حفظ الألوان والخطوط في إعدادات المنصة' : 'Theme & fonts saved to platform settings',
        'success',
      );
    } catch {
      toast(isAr ? 'فشل حفظ الهوية' : 'Failed to save branding', 'error');
    } finally {
      setPlatformBusy(false);
    }
  };

  const panelTitle =
    title ||
    (isAr ? 'الهوية · الألوان · الخطوط · الأيقونات' : 'Branding · Color · Font · Icons');

  const emitStoreUiColors = (patch: StoreUiColorPatch) => {
    if (!storeScoped) return;
    onStoreColorsChange?.({
      bg: storeBgActive ? bgHex || null : brand.customBgHex ?? null,
      text: storeTextActive ? textHex || null : brand.customTextHex ?? null,
      button: buttonActive ? customHex || null : null,
      modal: modalActive ? modalHex || null : null,
      modalHeader: modalHeaderActive ? modalHeaderHex || null : null,
      sidebar: sidebarActive ? sidebarHex || null : null,
      hoverText: hoverActive ? hoverHex || null : null,
      scrollbar: scrollbarActive ? scrollbarHex || null : null,
      ...patch,
    });
  };

  const applyCustomAccent = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setCustomHex(normalized);
    setButtonActive(true);
    if (storeScoped) {
      emitStoreUiColors({ button: normalized });
    } else {
      setBrand({ customAccentHex: normalized });
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون الزر' : 'Button color applied', 'success');
  };

  const clearCustomAccent = () => {
    setCustomHex(DEFAULT_BUTTON_COLOR);
    setButtonActive(false);
    if (storeScoped) {
      emitStoreUiColors({ button: null });
    } else {
      setBrand({ customAccentHex: null });
    }
    toast(isAr ? 'تم إلغاء اللون المخصص' : 'Custom color cleared', 'success');
  };

  const applyScrollbarColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setScrollbarHex(normalized);
    setScrollbarActive(true);
    if (storeScoped) {
      emitStoreUiColors({ scrollbar: normalized });
    } else {
      setBrand({ customScrollbarHex: normalized });
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون شريط التمرير' : 'Scrollbar color applied', 'success');
  };

  const clearScrollbarColor = () => {
    setScrollbarHex(DEFAULT_SCROLLBAR_COLOR);
    setScrollbarActive(false);
    if (storeScoped) {
      emitStoreUiColors({ scrollbar: null });
    } else {
      setBrand({ customScrollbarHex: null });
    }
    toast(
      isAr ? 'شريط التمرير يتبع لون الهوية الآن' : 'Scrollbar now follows brand color',
      'success',
    );
  };

  const applyModalColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setModalHex(normalized);
    setModalActive(true);
    if (storeScoped) {
      emitStoreUiColors({ modal: normalized });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--surface', normalized);
      document.documentElement.style.setProperty('--modal-surface', normalized);
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون النافذة' : 'Modal color applied', 'success');
  };

  const clearModalColor = () => {
    setModalHex(DEFAULT_MODAL_SURFACE);
    setModalActive(false);
    if (storeScoped) {
      emitStoreUiColors({ modal: null });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.removeProperty('--modal-surface');
    }
    toast(isAr ? 'النافذة تتبع الافتراضي' : 'Modal follows default surface', 'success');
  };

  const applyModalHeaderColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setModalHeaderHex(normalized);
    setModalHeaderActive(true);
    paintModalHeaderVars(normalized);
    if (storeScoped) {
      emitStoreUiColors({ modalHeader: normalized });
    } else {
      setBrand({ customModalHeaderHex: normalized });
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون رأس النافذة' : 'Modal header color applied', 'success');
  };

  const clearModalHeaderColor = () => {
    setModalHeaderHex(DEFAULT_MODAL_HEADER);
    setModalHeaderActive(false);
    paintModalHeaderVars(DEFAULT_MODAL_HEADER);
    if (storeScoped) {
      emitStoreUiColors({ modalHeader: null });
    } else {
      setBrand({ customModalHeaderHex: null });
    }
    toast(
      isAr ? 'رأس النافذة يتبع التركواز الافتراضي' : 'Modal header follows Holst teal',
      'success',
    );
  };

  const applySidebarColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setSidebarHex(normalized);
    setSidebarActive(true);
    if (storeScoped) {
      emitStoreUiColors({ sidebar: normalized });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--chrome-sidebar-bg', normalized);
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون الشريط الجانبي' : 'Sidebar color applied', 'success');
  };

  const clearSidebarColor = () => {
    setSidebarHex(DEFAULT_SIDEBAR_COLOR);
    setSidebarActive(false);
    if (storeScoped) {
      emitStoreUiColors({ sidebar: null });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.removeProperty('--chrome-sidebar-bg');
    }
    toast(isAr ? 'الشريط يتبع الزجاج الافتراضي' : 'Sidebar follows default glass', 'success');
  };

  const applyHoverTextColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    setHoverHex(normalized);
    setHoverActive(true);
    if (storeScoped) {
      emitStoreUiColors({ hoverText: normalized });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--sidebar-idle-hover-text', normalized);
      document.documentElement.style.setProperty('--hover-fg', normalized);
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون نص التحويم' : 'Hover text color applied', 'success');
  };

  const clearHoverTextColor = () => {
    setHoverHex(DEFAULT_HOVER_TEXT);
    setHoverActive(false);
    if (storeScoped) {
      emitStoreUiColors({ hoverText: null });
    } else if (typeof document !== 'undefined') {
      document.documentElement.style.removeProperty('--hover-fg');
    }
    toast(isAr ? 'نص التحويم يتبع الافتراضي' : 'Hover text follows default', 'success');
  };

  const applyBgColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    pushPageColorHistory(readPageColorSnap());
    setBgHex(normalized);
    // Store Appearance: chromeBrand + paint only — skip Prefs setBrand (full admin re-render hang)
    if (storeScoped) {
      setStoreBgActive(true);
      emitStoreUiColors({
        bg: normalized,
        text: storeTextActive ? textHex || null : brand.customTextHex ?? null,
      });
    } else {
      setBrand({ customBgHex: normalized });
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون الخلفية' : 'Background color applied', 'success');
  };

  const clearBgColor = () => {
    pushPageColorHistory(readPageColorSnap());
    if (storeScoped) {
      setBgHex(DEFAULT_PAGE_BG);
      setStoreBgActive(false);
      emitStoreUiColors({
        bg: null,
        text: storeTextActive ? textHex || null : brand.customTextHex ?? null,
      });
    } else {
      setBgHex(DEFAULT_PAGE_BG);
      setBrand({ customBgHex: null });
    }
    toast(isAr ? 'الخلفية تتبع الوضع والهوية الآن' : 'Background now follows theme & brand', 'success');
  };

  const applyTextColor = (hex: string, quiet = false) => {
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) {
      if (!quiet) toast(isAr ? 'رمز لون غير صالح' : 'Invalid color code', 'error');
      return;
    }
    const readable = readableTextForTheme(normalized, isDark) || normalized;
    pushPageColorHistory(readPageColorSnap());
    setTextHex(readable);
    if (storeScoped) {
      setStoreTextActive(true);
      emitStoreUiColors({
        bg: storeBgActive ? bgHex || null : brand.customBgHex ?? null,
        text: readable,
      });
    } else {
      setBrand({ customTextHex: readable });
    }
    if (readable !== normalized) {
      if (!quiet) {
        toast(
          isAr
            ? 'الوضع الداكن: تم ضبط لون نص فاتح ليبقى واضحاً'
            : 'Dark mode: text color lifted for readability',
          'success',
        );
      }
      return;
    }
    if (!quiet) toast(isAr ? 'تم تطبيق لون النص' : 'Text color applied', 'success');
  };

  const applyColorRowLive = (key: string, hex: string) => {
    if (!storeScoped || locked) return;
    const normalized = hex.startsWith('#') ? hex : `#${hex}`;
    if (!parseHexColor(normalized)) return;
    if (key === 'bg') applyBgColor(normalized, true);
    else if (key === 'text') applyTextColor(normalized, true);
    else if (key === 'button') applyCustomAccent(normalized, true);
    else if (key === 'modal') applyModalColor(normalized, true);
    else if (key === 'modalHeader') applyModalHeaderColor(normalized, true);
    else if (key === 'sidebar') applySidebarColor(normalized, true);
    else if (key === 'scrollbar') applyScrollbarColor(normalized, true);
    else if (key === 'hover') applyHoverTextColor(normalized, true);
  };

  const preloadFontFace = (id: BrandFontId) => {
    const meta = BRAND_FONTS[id];
    if (!meta?.googleFamily) return;
    ensureBrandFontStylesheet(
      `https://fonts.googleapis.com/css2?family=${meta.googleFamily}&display=swap`,
      `unityteck-font-${id}`,
    );
  };

  const applyCustomArabicFont = () => {
    const name = customFontName.trim();
    if (!name) {
      toast(isAr ? 'اكتب اسم عائلة الخط المخصص' : 'Enter a custom font family name', 'error');
      return;
    }
    const url = customFontUrl.trim() || null;
    if (url) ensureBrandFontStylesheet(url, 'unityteck-custom-font-ar');
    const weight = brand.fontWeight || 'regular';
    setBrand({
      font: 'custom-ar',
      fontAr: 'custom-ar',
      customFontFamilyAr: name,
      customFontUrlAr: url,
      fontWeight: weight,
    });
    applyStoreArabicTypography(
      {
        fontAr: 'custom-ar',
        fontWeight: weight,
        customFontFamilyAr: name,
        customFontUrlAr: url,
      },
      locale === 'ar' ? 'ar' : 'en',
    );
    pushStoreTypography({
      fontAr: 'custom-ar',
      fontWeight: weight,
      customFontFamilyAr: name,
      customFontUrlAr: url,
    });
    toast(isAr ? 'تم تطبيق الخط العربي المخصص' : 'Custom Arabic font applied', 'success');
  };

  const selectArabicFont = (id: BrandFontArId) => {
    // Store-scoped: after platform defaults, merchant font change applies store-wide (serif packs: Amiri / Markazi).
    preloadFontFace(id);
    const weight = brand.fontWeight || 'regular';
    setFont(id);
    applyStoreArabicTypography(
      {
        fontAr: id,
        fontWeight: weight,
        customFontFamilyAr: id === 'custom-ar' ? customFontName.trim() || null : null,
        customFontUrlAr: id === 'custom-ar' ? customFontUrl.trim() || null : null,
      },
      locale === 'ar' ? 'ar' : 'en',
    );
    pushStoreTypography({
      fontAr: id,
      fontWeight: weight,
      customFontFamilyAr: id === 'custom-ar' ? brand.customFontFamilyAr ?? null : null,
      customFontUrlAr: id === 'custom-ar' ? brand.customFontUrlAr ?? null : null,
    });
    toast(isAr ? 'تم تحديث الخط العربي' : 'Arabic font updated', 'success');
  };

  const selectEnglishFont = (id: BrandFontEnId) => {
    preloadFontFace(id);
    setFont(id);
    toast(isAr ? 'تم تحديث الخط الإنجليزي' : 'English font updated', 'success');
  };

  const arabicCatalogValue =
    (brand.fontAr || brand.font) === 'custom-ar'
      ? String(brand.customFontFamilyAr || customFontName || '').trim()
      : BRAND_FONTS[(brand.fontAr || 'tajawal') as BrandFontArId]?.label || 'Tajawal';

  const englishCatalogValue =
    BRAND_FONTS[(brand.fontEn || 'jakarta') as BrandFontEnId]?.label || 'Plus Jakarta Sans';

  const selectArabicFamilyFromCatalog = (family: string) => {
    const clean = family.trim();
    if (!clean) return;
    const known = AR_FAMILY_TO_BRAND_ID[clean];
    if (known) {
      selectArabicFont(known);
      return;
    }
    ensureStoreGoogleFontLoaded(clean);
    const url = googleFontsCssUrl(clean);
    ensureBrandFontStylesheet(url, 'unityteck-custom-font-ar');
    setCustomFontName(clean);
    setCustomFontUrl(url);
    const weight = brand.fontWeight || 'regular';
    setBrand({
      font: 'custom-ar',
      fontAr: 'custom-ar',
      customFontFamilyAr: clean,
      customFontUrlAr: url,
      fontWeight: weight,
    });
    applyStoreArabicTypography(
      {
        fontAr: 'custom-ar',
        fontWeight: weight,
        customFontFamilyAr: clean,
        customFontUrlAr: url,
      },
      locale === 'ar' ? 'ar' : 'en',
    );
    pushStoreTypography({
      fontAr: 'custom-ar',
      fontWeight: weight,
      customFontFamilyAr: clean,
      customFontUrlAr: url,
    });
    toast(isAr ? 'تم تحديث الخط العربي' : 'Arabic font updated', 'success');
  };

  const selectEnglishFamilyFromCatalog = (family: string) => {
    const clean = family.trim();
    if (!clean) return;
    const known = EN_FAMILY_TO_BRAND_ID[clean];
    if (known) {
      selectEnglishFont(known);
      return;
    }
    // Unmapped EN faces still load + apply via Jakarta id stack override is not available;
    // load face and keep nearest curated id so Holst stays typed.
    ensureStoreGoogleFontLoaded(clean);
    ensureBrandFontStylesheet(googleFontsCssUrl(clean), `unityteck-font-en-${clean.replace(/\s+/g, '-')}`);
    selectEnglishFont('jakarta');
    toast(
      isAr
        ? `تم تحميل ${clean} — للوحة التحكم استخدم خطاً من القائمة المعتمدة أو المخصّص العربي للمتجر`
        : `${clean} loaded — dashboard EN uses curated Holst faces; storefront theme has the full list`,
      'info',
    );
  };

  const selectFontWeight = (wKey: BrandFontWeight) => {
    const arId = (brand.fontAr || 'tajawal') as BrandFontArId;
    applyStoreArabicTypography(
      {
        fontAr: arId,
        fontWeight: wKey,
        customFontFamilyAr: brand.customFontFamilyAr ?? null,
        customFontUrlAr: brand.customFontUrlAr ?? null,
      },
      locale === 'ar' ? 'ar' : 'en',
    );
    pushStoreTypography({
      fontAr: arId,
      fontWeight: wKey,
      customFontFamilyAr: brand.customFontFamilyAr ?? null,
      customFontUrlAr: brand.customFontUrlAr ?? null,
    });
    // Store: local chip state + chromeBrand only — Prefs setBrand re-renders whole admin (hang).
    if (storeScoped) {
      setStoreWeight(wKey);
    } else {
      setFontWeight(wKey);
      toast(isAr ? 'تم تحديث سماكة الخط' : 'Font weight updated', 'success');
    }
  };

  /** Explicit Save / Apply for typography (store chrome + live CSS). */
  const saveApplyTypography = () => {
    const arId = (brand.fontAr || 'tajawal') as BrandFontArId;
    const enId = (brand.fontEn || 'jakarta') as BrandFontEnId;
    const weight = brand.fontWeight || 'regular';
    preloadFontFace(enId);
    preloadFontFace(arId);
    if (arId === 'custom-ar') {
      const name = customFontName.trim();
      if (!name) {
        toast(isAr ? 'اكتب اسم الخط المخصص أولاً' : 'Enter a custom font name first', 'error');
        return;
      }
      const url = customFontUrl.trim() || null;
      if (url) ensureBrandFontStylesheet(url, 'unityteck-custom-font-ar');
      setBrand({
        font: 'custom-ar',
        fontAr: 'custom-ar',
        fontEn: enId,
        fontWeight: weight,
        customFontFamilyAr: name,
        customFontUrlAr: url,
      });
      applyStoreArabicTypography(
        {
          fontAr: 'custom-ar',
          fontWeight: weight,
          customFontFamilyAr: name,
          customFontUrlAr: url,
        },
        locale === 'ar' ? 'ar' : 'en',
      );
      pushStoreTypography({
        fontAr: 'custom-ar',
        fontWeight: weight,
        customFontFamilyAr: name,
        customFontUrlAr: url,
      });
    } else {
      setBrand({
        font: locale === 'ar' ? arId : enId,
        fontAr: arId,
        fontEn: enId,
        fontWeight: weight,
      });
      applyStoreArabicTypography(
        {
          fontAr: arId,
          fontWeight: weight,
          customFontFamilyAr: brand.customFontFamilyAr ?? null,
          customFontUrlAr: brand.customFontUrlAr ?? null,
        },
        locale === 'ar' ? 'ar' : 'en',
      );
      pushStoreTypography({
        fontAr: arId,
        fontWeight: weight,
        customFontFamilyAr: brand.customFontFamilyAr ?? null,
        customFontUrlAr: brand.customFontUrlAr ?? null,
      });
    }
    if (persistPlatform) {
      void savePlatformBranding();
      return;
    }
    toast(
      isAr
        ? storeScoped
          ? 'تم تطبيق الخطوط — اضغط حفظ المظهر لتثبيتها لهذا المتجر'
          : 'تم تطبيق الخطوط على كل الصفحات'
        : storeScoped
          ? 'Fonts applied — click Save appearance to lock for this store'
          : 'Fonts applied across all pages',
      'success',
    );
  };

  const clearTextColor = () => {
    pushPageColorHistory(readPageColorSnap());
    if (storeScoped) {
      setTextHex(DEFAULT_PAGE_TEXT);
      setStoreTextActive(false);
      emitStoreUiColors({
        bg: storeBgActive ? bgHex || null : brand.customBgHex ?? null,
        text: null,
      });
    } else {
      setTextHex(DEFAULT_PAGE_TEXT);
      setBrand({ customTextHex: null });
    }
    toast(isAr ? 'لون النص يتبع الوضع والهوية الآن' : 'Text color now follows theme & brand', 'success');
  };

  /** Restore Holst defaults for all UI color rows. */
  const resetPageColorsToDefaults = () => {
    pushPageColorHistory(readPageColorSnap());
    setBgHex(DEFAULT_PAGE_BG);
    setTextHex(DEFAULT_PAGE_TEXT);
    setCustomHex(DEFAULT_BUTTON_COLOR);
    setModalHex(DEFAULT_MODAL_SURFACE);
    setModalHeaderHex(DEFAULT_MODAL_HEADER);
    setSidebarHex(DEFAULT_SIDEBAR_COLOR);
    setHoverHex(DEFAULT_HOVER_TEXT);
    setScrollbarHex(DEFAULT_SCROLLBAR_COLOR);
    setStoreBgActive(false);
    setStoreTextActive(false);
    setButtonActive(false);
    setModalActive(false);
    setModalHeaderActive(false);
    setSidebarActive(false);
    setHoverActive(false);
    setScrollbarActive(false);
    paintModalHeaderVars(DEFAULT_MODAL_HEADER);
    if (storeScoped) {
      onStoreColorsChange?.({
        bg: null,
        text: null,
        button: null,
        modal: null,
        modalHeader: null,
        sidebar: null,
        hoverText: null,
        scrollbar: null,
      });
    } else {
      setBrand({
        customBgHex: null,
        customTextHex: null,
        customAccentHex: null,
        customScrollbarHex: null,
        customModalHeaderHex: null,
      });
    }
    setHistoryOpen(false);
    toast(
      isAr ? 'تمت إعادة ألوان الواجهة إلى الافتراضي' : 'UI colors reset to Holst defaults',
      'success',
    );
  };

  const restoreLastPageColors = () => {
    const prev = colorHistory[0];
    if (!prev) {
      // No history yet — fall back to Holst defaults (undo accidental Apply)
      resetPageColorsToDefaults();
      return;
    }
    const current = readPageColorSnap();
    applyPageColorSnap(prev);
    // Keep current on stack so Restore can toggle back (simple undo/redo).
    setColorHistory((list) => {
      const next = [current, ...list.slice(1)].slice(0, PAGE_COLOR_HISTORY_MAX);
      writeStoredColorHistory(historyScope, next);
      return next;
    });
    setHistoryOpen(false);
    toast(isAr ? 'تمت استعادة الألوان السابقة' : 'Previous colors restored', 'success');
  };

  const restorePageColorFromHistory = (snap: PageColorSnap, index: number) => {
    const current = readPageColorSnap();
    applyPageColorSnap(snap);
    setColorHistory((list) => {
      const without = list.filter((_, i) => i !== index);
      const next = [current, ...without].slice(0, PAGE_COLOR_HISTORY_MAX);
      writeStoredColorHistory(historyScope, next);
      return next;
    });
    setHistoryOpen(false);
    toast(isAr ? 'تمت استعادة الألوان من السجل' : 'Colors restored from history', 'success');
  };

  useEffect(() => {
    if (!historyOpen) return;
    const onDoc = (e: MouseEvent) => {
      const el = historyMenuRef.current;
      if (el && !el.contains(e.target as Node)) setHistoryOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [historyOpen]);

  // Master OFF → force Holst defaults (no merchant color/font chrome drift / no navy blue)
  useEffect(() => {
    if (!storeScoped || customizeEnabled) return;
    setBgHex(DEFAULT_PAGE_BG);
    setTextHex(DEFAULT_PAGE_TEXT);
    setCustomHex(DEFAULT_BUTTON_COLOR);
    setModalHex(DEFAULT_MODAL_SURFACE);
    setModalHeaderHex(DEFAULT_MODAL_HEADER);
    paintModalHeaderVars(DEFAULT_MODAL_HEADER);
    setSidebarHex(DEFAULT_SIDEBAR_COLOR);
    setHoverHex(DEFAULT_HOVER_TEXT);
    setScrollbarHex(DEFAULT_SCROLLBAR_COLOR);
    setStoreBgActive(false);
    setStoreTextActive(false);
    setButtonActive(false);
    setModalActive(false);
    setModalHeaderActive(false);
    setSidebarActive(false);
    setHoverActive(false);
    setScrollbarActive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lock gate only
  }, [storeScoped, customizeEnabled]);

  useEffect(() => {
    setColorHistory(readStoredColorHistory(historyScope));
  }, [historyScope]);

  const colorsLocked = storeScoped && !customizeEnabled;
  const fontsLocked = colorsLocked && !fontsEnabled;
  const locked = colorsLocked;

  return (
    <div
      className={`u-settings-luxe space-y-6 ${persistPlatform ? 'u-settings-luxe--accent' : ''}`}
      style={{
        fontFamily: 'var(--font-ui)',
        /* Panel ink stays dark even when page chrome --text is light on dark shell */
        color: 'var(--plan-ink, var(--text, #0f172a))',
      }}
    >
      <div
        className="flex items-center gap-3 border-b pb-3.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          style={{
            background: 'color-mix(in srgb, var(--accent) 15%, var(--surface))',
            color: 'var(--accent)',
          }}
        >
          <Palette className="w-5 h-5" />
        </div>
        <div>
          <h3
            className="font-extrabold text-sm tracking-tight u-settings-luxe__title"
            style={{ color: 'var(--text, #0f172a)' }}
          >
            {panelTitle}
          </h3>
          <p className="text-[11px] mt-0.5 u-settings-luxe__muted" style={{ color: 'var(--muted, #475569)' }}>
            {storeScoped
              ? colorsLocked
                ? isAr
                  ? fontsLocked
                    ? 'المظهر الافتراضي (هولست) — يفعّل المشرف العام التخصيص لهذا المتجر.'
                    : 'الألوان مقفلة على هولست — الخطوط قابلة للتغيير لهذا المتجر.'
                  : fontsLocked
                    ? 'Holst default look — Master Admin enables customize for this store.'
                    : 'Colors stay Holst — fonts can be changed for this store.'
                : isAr
                  ? 'ألوان الصفحة · الخطوط — تصميم واضح وسريع لهذا المتجر.'
                  : 'Page colors · fonts — clean, fast controls for this store.'
              : isAr
                ? 'المظهر · الخلفية · لون النص · ١٥ لوحة ألوان · خطوط عربية وإنجليزية · تحكم كامل لكل خيار'
                : 'Appearance · Background · Text color · 15 palettes · English and Arabic fonts · Full per-control apply'}
          </p>
        </div>
      </div>

      {colorsLocked ? (
        <div
          className="rounded-2xl border px-4 py-3 text-[12px] font-semibold"
          style={{
            borderColor: 'color-mix(in srgb, var(--accent) 35%, var(--border))',
            background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
            color: 'var(--text)',
          }}
          role="status"
        >
          {isAr
            ? fontsLocked
              ? 'التخصيص مغلق: الألوان والخطوط والحدود المستديرة تتبع الافتراضي. افتح من لوحة المشرف → المتاجر → «تخصيص المظهر».'
              : 'الألوان والخلفيات مقفلة على هولست. الخطوط مفتوحة — غيّروا ثم احفظوا المظهر.'
            : fontsLocked
              ? 'Customize locked: colors, fonts, and round borders stay Holst defaults. Master → Stores → «Appearance: ON».'
              : 'Colors and backgrounds stay Holst. Fonts are open — change them, then save appearance.'}
        </div>
      ) : null}

      <div className="space-y-6">
      <div
        className={colorsLocked ? 'pointer-events-none select-none opacity-55 space-y-6' : 'space-y-6'}
        aria-disabled={colorsLocked || undefined}
      >

      {/* ── Page BG + text colors (Master + Store) — luxury 2-col ── */}
      <div
        className="space-y-4 p-4 sm:p-5 rounded-2xl border"
        style={{
          borderColor: 'var(--border)',
          background: 'var(--surface)',
          color: 'var(--text)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <PaintBucket className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{isAr ? 'ألوان الصفحة' : 'Page colors'}</span>
            </div>
            <p className="text-[11px] mt-1 u-settings-luxe__muted" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'الخلفية والنص والأزرار ورأس النافذة — الافتراضي هولست، مع تغيير واستعادة وسجل.'
                : 'Background, text, buttons, modal header/body — Holst defaults, with change, restore, and history.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {[
                { hex: bgHex || DEFAULT_PAGE_BG, labelEn: 'BG', labelAr: 'خلفية' },
                { hex: textHex || DEFAULT_PAGE_TEXT, labelEn: 'Text', labelAr: 'نص' },
                { hex: customHex || DEFAULT_BUTTON_COLOR, labelEn: 'Button', labelAr: 'زر' },
                { hex: modalHex || DEFAULT_MODAL_SURFACE, labelEn: 'Modal body', labelAr: 'نافذة' },
                {
                  hex: modalHeaderHex || DEFAULT_MODAL_HEADER,
                  labelEn: 'Modal hdr',
                  labelAr: 'رأس',
                },
                { hex: sidebarHex || DEFAULT_SIDEBAR_COLOR, labelEn: 'Sidebar', labelAr: 'شريط' },
                { hex: scrollbarHex || DEFAULT_SCROLLBAR_COLOR, labelEn: 'Scroll', labelAr: 'تمرير' },
                { hex: hoverHex || DEFAULT_HOVER_TEXT, labelEn: 'Hover', labelAr: 'تحويم' },
              ].map((d) => (
                <span
                  key={d.labelEn}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--bg)',
                    color: 'var(--text)',
                  }}
                  title={`${isAr ? d.labelAr : d.labelEn} ${d.hex}`}
                >
                  <span
                    className="w-3 h-3 rounded-sm border shrink-0"
                    style={{
                      background: d.hex,
                      borderColor: 'var(--border)',
                      boxShadow:
                        d.hex === '#ffffff' || d.hex === DEFAULT_HOVER_TEXT
                          ? 'inset 0 0 0 1px #e2e8f0'
                          : undefined,
                    }}
                    aria-hidden
                  />
                  <span className="opacity-70">{isAr ? d.labelAr : d.labelEn}</span>
                  <span className="font-mono">{d.hex}</span>
                </span>
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2" ref={historyMenuRef}>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setHistoryOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border cursor-pointer"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--bg)',
                    color: 'var(--text)',
                    borderRadius: 'var(--radius-ctrl)',
                  }}
                  aria-expanded={historyOpen}
                  aria-haspopup="listbox"
                >
                  <History className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} aria-hidden />
                  {isAr ? 'السجل' : 'History'}
                  {colorHistory.length ? (
                    <span
                      className="min-w-[1.1rem] h-4 px-1 rounded-full text-[10px] inline-flex items-center justify-center text-white"
                      style={{ background: 'var(--accent)' }}
                    >
                      {colorHistory.length}
                    </span>
                  ) : null}
                </button>
                {historyOpen ? (
                  <div
                    role="listbox"
                    className="absolute z-40 mt-1.5 w-[min(100vw-2rem,17rem)] max-h-56 overflow-auto rounded-xl border p-1.5 shadow-lg"
                    style={{
                      borderColor: 'var(--border)',
                      background: 'var(--surface)',
                      insetInlineStart: 0,
                    }}
                  >
                    {colorHistory.length === 0 ? (
                      <p className="px-2 py-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                        {isAr
                          ? 'لا يوجد سجل بعد — طبّق لوناً أولاً.'
                          : 'No history yet — apply a color first.'}
                      </p>
                    ) : (
                      colorHistory.map((snap, index) => (
                        <button
                          key={`${snap.at}-${snap.bg}-${snap.text}-${index}`}
                          type="button"
                          role="option"
                          onClick={() => restorePageColorFromHistory(snap, index)}
                          className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-start cursor-pointer hover:opacity-90"
                          style={{ color: 'var(--text)' }}
                        >
                          <span
                            className="w-8 h-8 rounded-lg border shrink-0"
                            style={{
                              borderColor: 'var(--border)',
                              background: snap.bgOn ? snap.bg : DEFAULT_PAGE_BG,
                              color: snap.textOn ? snap.text : DEFAULT_PAGE_TEXT,
                            }}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[11px] font-mono truncate">
                              {snap.bgOn ? snap.bg : '—'} · {snap.textOn ? snap.text : '—'}
                            </span>
                            <span className="block text-[10px]" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'استعادة' : 'Restore'}
                            </span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={restoreLastPageColors}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                  borderRadius: 'var(--radius-ctrl)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} aria-hidden />
                {isAr ? 'استعادة' : 'Restore'}
              </button>
              <button
                type="button"
                onClick={resetPageColorsToDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border cursor-pointer"
                style={{
                  borderColor: 'var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                  borderRadius: 'var(--radius-ctrl)',
                }}
              >
                <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} aria-hidden />
                {isAr ? 'افتراضي' : 'Defaults'}
              </button>
            </div>
          </div>
          <div
            className="shrink-0 w-full sm:w-44 h-16 rounded-xl border flex items-center justify-center px-3 text-center"
            style={{
              borderColor: 'var(--border)',
              background: parseHexColor(bgHex)
                ? bgHex.startsWith('#')
                  ? bgHex
                  : `#${bgHex}`
                : brand.customBgHex || DEFAULT_PAGE_BG,
              color: parseHexColor(textHex)
                ? textHex.startsWith('#')
                  ? textHex
                  : `#${textHex}`
                : brand.customTextHex || DEFAULT_PAGE_TEXT,
              borderRadius: 'var(--radius-ctrl)',
            }}
            aria-hidden
          >
            <span className="text-xs font-bold truncate">
              {isAr ? 'معاينة النص' : 'Text preview'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {(
            [
              {
                key: 'bg',
                labelEn: 'Background',
                labelAr: 'الخلفية',
                value: bgHex || DEFAULT_PAGE_BG,
                def: DEFAULT_PAGE_BG,
                set: setBgHex,
                apply: () => applyBgColor(bgHex),
                clear: showClearBg ? clearBgColor : undefined,
                active: showClearBg,
              },
              {
                key: 'text',
                labelEn: 'Text',
                labelAr: 'النص',
                value: textHex || DEFAULT_PAGE_TEXT,
                def: DEFAULT_PAGE_TEXT,
                set: setTextHex,
                apply: () => applyTextColor(textHex),
                clear: showClearText ? clearTextColor : undefined,
                active: showClearText,
              },
              {
                key: 'button',
                labelEn: 'Button',
                labelAr: 'الزر',
                value: customHex || DEFAULT_BUTTON_COLOR,
                def: DEFAULT_BUTTON_COLOR,
                set: setCustomHex,
                apply: () => applyCustomAccent(customHex),
                clear: buttonActive ? clearCustomAccent : undefined,
                active: buttonActive,
              },
              {
                key: 'modal',
                labelEn: 'Modal body',
                labelAr: 'محتوى النافذة',
                value: modalHex || DEFAULT_MODAL_SURFACE,
                def: DEFAULT_MODAL_SURFACE,
                set: setModalHex,
                apply: () => applyModalColor(modalHex),
                clear: modalActive ? clearModalColor : undefined,
                active: modalActive,
              },
              {
                key: 'modalHeader',
                labelEn: 'Modal header',
                labelAr: 'رأس النافذة',
                value: modalHeaderHex || DEFAULT_MODAL_HEADER,
                def: DEFAULT_MODAL_HEADER,
                set: setModalHeaderHex,
                apply: () => applyModalHeaderColor(modalHeaderHex),
                clear: modalHeaderActive ? clearModalHeaderColor : undefined,
                active: modalHeaderActive,
              },
              {
                key: 'sidebar',
                labelEn: 'Sidebar',
                labelAr: 'الشريط الجانبي',
                value: sidebarHex || DEFAULT_SIDEBAR_COLOR,
                def: DEFAULT_SIDEBAR_COLOR,
                set: setSidebarHex,
                apply: () => applySidebarColor(sidebarHex),
                clear: sidebarActive ? clearSidebarColor : undefined,
                active: sidebarActive,
              },
              {
                key: 'scrollbar',
                labelEn: 'Scrollbar',
                labelAr: 'شريط التمرير',
                value: scrollbarHex || DEFAULT_SCROLLBAR_COLOR,
                def: DEFAULT_SCROLLBAR_COLOR,
                set: setScrollbarHex,
                apply: () => applyScrollbarColor(scrollbarHex),
                clear: scrollbarActive ? clearScrollbarColor : undefined,
                active: scrollbarActive,
              },
              {
                key: 'hover',
                labelEn: 'Hover text',
                labelAr: 'نص التحويم',
                value: hoverHex || DEFAULT_HOVER_TEXT,
                def: DEFAULT_HOVER_TEXT,
                set: setHoverHex,
                apply: () => applyHoverTextColor(hoverHex),
                clear: hoverActive ? clearHoverTextColor : undefined,
                active: hoverActive,
              },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="space-y-2 min-w-0 p-3 rounded-2xl border transition-shadow"
              style={{
                borderColor: row.active
                  ? 'color-mix(in srgb, var(--accent) 45%, var(--border))'
                  : 'var(--border)',
                background: 'var(--bg)',
                boxShadow: row.active
                  ? '0 0 0 1px color-mix(in srgb, var(--accent) 18%, transparent)'
                  : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold" style={{ color: 'var(--text)' }}>
                  {isAr ? row.labelAr : row.labelEn}
                </span>
                <span className="text-[10px] font-mono opacity-60" dir="ltr">
                  {row.def}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="color"
                  value={
                    parseHexColor(row.value)
                      ? row.value.startsWith('#')
                        ? row.value
                        : `#${row.value}`
                      : row.def
                  }
                  onChange={(e) => {
                    row.set(e.target.value);
                    applyColorRowLive(row.key, e.target.value);
                  }}
                  className="w-10 h-9 rounded-lg border cursor-pointer bg-transparent shrink-0"
                  style={{ borderColor: 'var(--border)' }}
                  aria-label={isAr ? row.labelAr : row.labelEn}
                />
                <input
                  type="text"
                  value={row.value}
                  onChange={(e) => {
                    row.set(e.target.value);
                    applyColorRowLive(row.key, e.target.value);
                  }}
                  placeholder={row.def}
                  dir="ltr"
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono rounded-xl border"
                  style={{
                    borderColor: 'var(--border)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    borderRadius: 'var(--radius-ctrl)',
                  }}
                />
                <button
                  type="button"
                  onClick={row.apply}
                  className="px-2.5 py-2 text-[11px] font-bold rounded-xl text-white cursor-pointer shrink-0"
                  style={{ background: 'var(--portal-cta)', borderRadius: 'var(--radius-ctrl)' }}
                >
                  {isAr ? 'تطبيق' : 'Apply'}
                </button>
                {row.clear ? (
                  <button
                    type="button"
                    onClick={row.clear}
                    className="px-2.5 py-2 text-[11px] font-semibold rounded-xl border cursor-pointer shrink-0"
                    style={{
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                      borderRadius: 'var(--radius-ctrl)',
                    }}
                  >
                    {isAr ? 'افتراضي' : 'Default'}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Master only — palette swatches (button/scrollbar live in modern Page colors grid) */}
      {!storeScoped ? (
      <div className="space-y-2.5 p-4 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>
              {isAr ? 'لوحات الألوان المختارة (١٥ لون مميز)' : 'Top 15 Color Palettes'}
            </span>
          </div>
          <span className="text-[10px] font-mono opacity-65">
            {isAr ? '١٥ مظهر' : '15 themes'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {TOP_15_PALETTES.map((id: BrandPaletteId) => {
            const p = BRAND_PALETTES[id];
            const active =
              !brand.customAccentHex &&
              (activePalette === null ? false : (activePalette ?? brand.palette) === id);
            const label = isAr ? p.labelAr : p.label;

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (onPaletteSelect) {
                    onPaletteSelect(id);
                    setBrand({ customAccentHex: null });
                    setButtonActive(false);
                    return;
                  }
                  setPalette(id);
                  setButtonActive(false);
                  toast(isAr ? 'تم تحديث اللون' : 'Color palette updated', 'success');
                }}
                className={`text-start p-2.5 rounded-xl border cursor-pointer transition-all duration-150 ${
                  active ? 'ring-2 ring-offset-2' : 'hover:border-slate-400'
                }`}
                style={{
                  borderColor: active ? p.p600 : 'var(--border)',
                  background: active
                    ? `color-mix(in srgb, ${p.p50} 85%, var(--surface))`
                    : 'var(--bg)',
                  borderRadius: 'var(--radius-ctrl)',
                }}
              >
                <div className="flex gap-1 mb-2 items-center">
                  <span
                    className="w-4 h-4 rounded-full shadow-xs border border-black/10 shrink-0"
                    style={{ background: p.p600 }}
                  />
                  <div className="flex flex-1 gap-0.5">
                    {[p.p900, p.p800, p.p400, p.p200].map((c) => (
                      <span key={c} className="h-3 flex-1 rounded-xs" style={{ background: c }} />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold leading-tight truncate">{label}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: p.p600 }} />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      ) : null}
      </div>

      {/* ── Typography card: weight · EN · AR · custom · Save ── */}
      <div
        className={fontsLocked ? 'pointer-events-none select-none opacity-55 space-y-4 p-4 rounded-2xl border' : 'space-y-4 p-4 rounded-2xl border'}
        style={{
          borderColor: 'var(--border)',
          background: 'var(--surface)',
          color: 'var(--text)',
        }}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <Type className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>{isAr ? 'الخطوط والوزن' : 'Fonts & weight'}</span>
        </div>

        {/* Weight — compact segment */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
            <Sliders className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'الوزن: خفيف · عادي · عريض · متوسط' : 'Weight: Light · Regular · Bold · Medium'}</span>
          </div>
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-xl border"
            style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
            role="group"
            aria-label={isAr ? 'وزن الخط' : 'Font weight'}
          >
            {BRAND_FONT_WEIGHT_ORDER.map((wKey) => {
              const wMeta = BRAND_FONT_WEIGHTS[wKey];
              const active = effectiveWeight === wKey;
              const wLabel = isAr ? wMeta.labelAr : wMeta.label;
              return (
                <button
                  key={wKey}
                  type="button"
                  onClick={() => selectFontWeight(wKey)}
                  data-brand-chip={active ? 'active' : 'idle'}
                  className="py-2.5 px-1 text-xs cursor-pointer transition-all flex flex-col items-center gap-0.5 rounded-lg"
                  style={{
                    borderRadius: 'var(--radius-ctrl)',
                    background: active ? 'var(--active-bg, #0f172a)' : 'transparent',
                    color: active ? '#ffffff' : 'var(--text, #0f172a)',
                    fontWeight: wMeta.sample,
                    boxShadow: active ? '0 0 0 1px var(--accent)' : undefined,
                  }}
                >
                  <span style={{ color: 'inherit' }}>{wLabel}</span>
                  <span
                    className="text-[10px] font-mono opacity-80"
                    style={{ color: active ? '#ffffff' : 'var(--muted)' }}
                  >
                    {wMeta.body}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Font size — increase / decrease dashboard text */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
            <ALargeSmall className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            <span>{isAr ? 'حجم الخط' : 'Font size'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label={isAr ? 'تصغير الخط' : 'Decrease font size'}
              disabled={effectiveFontSizePx <= 13}
              onClick={() => {
                const next = Math.max(13, effectiveFontSizePx - 1);
                if (storeScoped) setStoreFontSizePx(next);
                else setBrand({ fontSizePx: next });
                pushStoreTypography({
                  fontAr: brand.fontAr,
                  fontWeight: effectiveWeight,
                  customFontFamilyAr: brand.customFontFamilyAr ?? null,
                  customFontUrlAr: brand.customFontUrlAr ?? null,
                  fontSizePx: next,
                });
              }}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                borderRadius: 'var(--radius-ctrl)',
              }}
            >
              <Minus className="w-4 h-4" aria-hidden />
            </button>
            <div
              className="min-w-[4.5rem] text-center text-sm font-bold px-3 py-2 rounded-xl border"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--bg)',
                color: 'var(--text)',
                borderRadius: 'var(--radius-ctrl)',
              }}
              aria-live="polite"
            >
              {effectiveFontSizePx}px
            </div>
            <button
              type="button"
              aria-label={isAr ? 'تكبير الخط' : 'Increase font size'}
              disabled={effectiveFontSizePx >= 20}
              onClick={() => {
                const next = Math.min(20, effectiveFontSizePx + 1);
                if (storeScoped) setStoreFontSizePx(next);
                else setBrand({ fontSizePx: next });
                pushStoreTypography({
                  fontAr: brand.fontAr,
                  fontWeight: effectiveWeight,
                  customFontFamilyAr: brand.customFontFamilyAr ?? null,
                  customFontUrlAr: brand.customFontUrlAr ?? null,
                  fontSizePx: next,
                });
              }}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                borderRadius: 'var(--radius-ctrl)',
              }}
            >
              <Plus className="w-4 h-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => {
                if (storeScoped) setStoreFontSizePx(16);
                else setBrand({ fontSizePx: 16 });
                pushStoreTypography({
                  fontAr: brand.fontAr,
                  fontWeight: effectiveWeight,
                  customFontFamilyAr: brand.customFontFamilyAr ?? null,
                  customFontUrlAr: brand.customFontUrlAr ?? null,
                  fontSizePx: 16,
                });
              }}
              className="px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--text)',
                background: 'var(--surface)',
                borderRadius: 'var(--radius-ctrl)',
              }}
            >
              {isAr ? 'افتراضي' : 'Reset'}
            </button>
          </div>
        </div>

        {/* Live bilingual preview — large & readable */}
        <div
          className="rounded-xl border px-4 py-3 space-y-2"
          style={{
            borderColor: 'var(--border)',
            background: 'var(--bg)',
          }}
        >
          <p
            className="text-base sm:text-lg leading-relaxed"
            style={{
              fontFamily:
                BRAND_FONTS[(brand.fontEn || 'jakarta') as BrandFontEnId]?.stack ||
                'var(--font-ui)',
              fontWeight: weightMeta.sample,
              color: 'var(--text)',
            }}
            dir="ltr"
            lang="en"
          >
            Welcome to Souq · Aa Bb Cc
          </p>
          <p
            className="text-base sm:text-lg leading-relaxed"
            style={{
              fontFamily: resolveArFontStack(
                brand,
                (brand.fontAr || 'tajawal') as BrandFontArId,
              ),
              fontWeight: weightMeta.sample,
              color: 'var(--text)',
            }}
            dir="rtl"
            lang="ar"
          >
            مرحباً بك في سوق · أبجد هوز
          </p>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
            {isAr
              ? `الوزن الحالي: ${weightMeta.labelAr} (${weightMeta.body})`
              : `Current weight: ${weightMeta.label} (${weightMeta.body})`}
          </p>
        </div>

        {/* EN + AR dropdowns — full shared catalog (same every store) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold" style={{ color: 'var(--text)' }}>
              {isAr
                ? `الإنجليزية (${STORE_ENGLISH_FONT_COUNT})`
                : `English (${STORE_ENGLISH_FONT_COUNT})`}
            </label>
            <StoreFontSelect
              isAr={isAr}
              value={englishCatalogValue}
              onChange={selectEnglishFamilyFromCatalog}
              categories={['Latin']}
              aria-label={isAr ? 'اختر الخط الإنجليزي' : 'Select English font'}
              style={{
                borderRadius: 'var(--radius-ctrl)',
                fontFamily:
                  BRAND_FONTS[(brand.fontEn || 'jakarta') as BrandFontEnId]?.stack ||
                  'var(--font-ui)',
                fontWeight: weightMeta.sample,
              }}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold" style={{ color: 'var(--text)' }}>
              {isAr
                ? `العربية (${STORE_ARABIC_FONT_COUNT})`
                : `Arabic (${STORE_ARABIC_FONT_COUNT})`}
            </label>
            <StoreFontSelect
              isAr={isAr}
              value={arabicCatalogValue}
              onChange={selectArabicFamilyFromCatalog}
              categories={['Arabic']}
              aria-label={isAr ? 'اختر الخط العربي' : 'Select Arabic font'}
              style={{
                borderRadius: 'var(--radius-ctrl)',
                fontFamily: resolveArFontStack(
                  brand,
                  (brand.fontAr || 'tajawal') as BrandFontArId,
                ),
                fontWeight: weightMeta.sample,
              }}
            />
          </div>
        </div>

        {/* Custom Arabic — always visible, easy + readable */}
        <div
          className="space-y-2.5 p-3 rounded-xl border"
          style={{
            borderColor:
              (brand.fontAr || brand.font) === 'custom-ar'
                ? 'var(--accent)'
                : 'var(--border)',
            background: 'var(--bg)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
              {isAr ? 'خط عربي مخصص (سهل)' : 'Custom Arabic font (easy)'}
            </div>
            <button
              type="button"
              onClick={() => selectArabicFont('custom-ar')}
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                color:
                  (brand.fontAr || brand.font) === 'custom-ar'
                    ? '#ffffff'
                    : 'var(--text)',
                background:
                  (brand.fontAr || brand.font) === 'custom-ar'
                    ? 'var(--active-bg, #0f172a)'
                    : 'var(--surface)',
                borderRadius: 'var(--radius-ctrl)',
              }}
            >
              {isAr ? 'تفعيل المخصص' : 'Use custom'}
            </button>
          </div>
          <input
            type="text"
            value={customFontName}
            onChange={(e) => setCustomFontName(e.target.value)}
            placeholder={
              isAr ? 'اسم الخط — مثال: Cairo أو Tajawal' : 'Font name — e.g. Cairo or Tajawal'
            }
            className="w-full px-3 py-2.5 text-sm rounded-xl border"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface)',
              color: 'var(--text)',
              borderRadius: 'var(--radius-ctrl)',
              fontFamily: customFontName.trim()
                ? `'${customFontName.replace(/['"]/g, '')}', var(--font-ui)`
                : 'var(--font-ui)',
              fontWeight: weightMeta.sample,
            }}
            dir="auto"
          />
          <input
            type="url"
            value={customFontUrl}
            onChange={(e) => setCustomFontUrl(e.target.value)}
            placeholder={
              isAr
                ? 'رابط Google Fonts CSS (اختياري)'
                : 'Google Fonts CSS URL (optional)'
            }
            className="w-full px-3 py-2 text-xs rounded-xl border font-mono"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface)',
              color: 'var(--text)',
              borderRadius: 'var(--radius-ctrl)',
            }}
            dir="ltr"
          />
          {/* Large readable custom preview — min weight 500 so Light never washes out */}
          <div
            className="rounded-xl px-3 py-3 border"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface)',
              fontFamily: customFontName.trim()
                ? `'${customFontName.replace(/['"]/g, '')}', ${resolveArFontStack(brand, 'cairo')}`
                : resolveArFontStack(brand, (brand.fontAr || 'tajawal') as BrandFontArId),
              fontWeight: Math.max(weightMeta.sample, 500),
              color: 'var(--text, #0f172a)',
            }}
            dir="rtl"
            lang="ar"
          >
            <p
              className="text-lg sm:text-xl leading-relaxed"
              dir="rtl"
              lang="ar"
              style={{ color: 'var(--text, #0f172a)', fontWeight: Math.max(weightMeta.sample, 600) }}
            >
              {customFontName.trim()
                ? 'مرحباً بك في سوق — هذا خطك المخصص'
                : isAr
                  ? 'اكتب اسم الخط أعلاه لمعاينة واضحة'
                  : 'Type a font name above for a clear preview'}
            </p>
            <p
              className="text-sm mt-1 font-semibold"
              dir={isAr ? 'rtl' : 'ltr'}
              lang={isAr ? 'ar' : 'en'}
              style={{ color: 'var(--muted, #475569)', fontWeight: 600 }}
            >
              {customFontName.trim()
                ? isAr
                  ? `${customFontName.trim()} · ${weightMeta.labelAr} ${weightMeta.body}`
                  : `${customFontName.trim()} · ${weightMeta.label} ${weightMeta.body}`
                : isAr
                  ? 'المعاينة تظهر هنا بوضوح'
                  : 'Readable preview appears here'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyCustomArabicFont}
              className="px-3.5 py-2 text-xs font-bold rounded-xl text-white cursor-pointer"
              style={{
                background: 'var(--portal-cta)',
                borderRadius: 'var(--radius-ctrl)',
                color: '#ffffff',
              }}
            >
              <span style={{ color: '#ffffff', fontWeight: 700 }}>
                {isAr ? 'تطبيق المخصص' : 'Apply custom'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCustomFontName('');
                setCustomFontUrl('');
                selectArabicFont('tajawal');
                setBrand({
                  font: 'tajawal',
                  fontAr: 'tajawal',
                  customFontFamilyAr: null,
                  customFontUrlAr: null,
                });
                pushStoreTypography({
                  fontAr: 'tajawal',
                  fontWeight: brand.fontWeight || 'regular',
                  customFontFamilyAr: null,
                  customFontUrlAr: null,
                });
              }}
              className="px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--text)',
                background: 'var(--surface)',
                borderRadius: 'var(--radius-ctrl)',
              }}
            >
              {isAr ? 'افتراضي' : 'Reset default'}
            </button>
          </div>
          <p
            className="text-[11px] leading-relaxed font-medium"
            style={{ color: 'var(--muted, #475569)' }}
          >
            {isAr
              ? 'الصق رابط مثل: https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;700&display=swap ثم اكتب Cairo في الاسم.'
              : 'Paste a URL like https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;700&display=swap and type Cairo as the name.'}
          </p>
        </div>

        {/* Save / Apply */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p
            className="text-[11px] leading-relaxed font-medium"
            style={{ color: 'var(--muted, #475569)' }}
          >
            {isAr
              ? storeScoped
                ? 'طبّق الآن، ثم احفظ المظهر أسفل الصفحة لتثبيت الخط لهذا المتجر فقط.'
                : 'اضغط تطبيق الخطوط لتثبيت الوزن والخط على كل الصفحات والنوافذ.'
              : storeScoped
                ? 'Apply now, then Save appearance below to lock fonts for this store only.'
                : 'Click Apply fonts to lock weight and faces across pages and modals.'}
          </p>
          <button
            type="button"
            onClick={saveApplyTypography}
            className="unity-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white rounded-xl cursor-pointer shrink-0"
            style={{
              background: 'var(--portal-cta)',
              borderRadius: 'var(--radius-ctrl)',
              color: '#ffffff',
            }}
          >
            <Save className="w-4 h-4 shrink-0" aria-hidden style={{ color: '#ffffff' }} />
            <span style={{ color: '#ffffff', fontWeight: 700 }}>
              {isAr ? 'تطبيق وحفظ الخطوط' : 'Apply & save fonts'}
            </span>
          </button>
        </div>
      </div>

      <div
        className={colorsLocked ? 'pointer-events-none select-none opacity-55 space-y-6' : 'space-y-6'}
        aria-disabled={colorsLocked || undefined}
      >
      {/* ── Icon / Button Corner Radius Style ── */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <Shapes className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>
            {isAr ? 'نمط وحواف الأزرار والأيقونات' : 'Button & Icon Corner Radius'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(BRAND_ICON_RADIUS) as BrandIconStyle[]).map((id) => {
            const meta = BRAND_ICON_RADIUS[id];
            const active = brand.iconStyle === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setIconStyle(id);
                  toast(isAr ? 'تم تحديث شكل الحواف' : 'Corner style updated', 'success');
                }}
                data-brand-chip={active ? 'active' : 'idle'}
                className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border cursor-pointer transition-all duration-150 ${
                  active ? 'shadow-xs font-bold ring-2' : ''
                }`}
                style={{
                  borderRadius: meta.px,
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  background: active ? 'var(--active-bg, #0f172a)' : 'var(--surface, #ffffff)',
                  color: active ? '#ffffff' : 'var(--text, #0f172a)',
                }}
              >
                <span
                  className="w-5 h-5 flex items-center justify-center text-[10px] font-black shrink-0"
                  style={{
                    background: 'var(--portal-cta)',
                    borderRadius: meta.px,
                    color: '#ffffff',
                  }}
                >
                  {isAr ? 'أ' : 'Aa'}
                </span>
                <span style={{ color: 'inherit', fontWeight: 700 }}>
                  {isAr ? meta.labelAr : meta.label} ({meta.px})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{ borderColor: 'var(--plan-line, var(--border))' }}
      >
        <p className="text-[11px] leading-relaxed flex items-start gap-1.5" style={{ color: 'var(--plan-muted, var(--muted))' }}>
          <Zap className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
          <span>
            {!platformHydrated
              ? isAr
                ? 'جاري تحميل هوية المنصة…'
                : 'Loading platform branding…'
              : isAr
                ? storeScoped
                  ? 'الألوان والخط يُحفظان لهذا المتجر ويُطبَّقان فوراً على الصفحات والنوافذ.'
                  : persistPlatform
                    ? 'طبّق فوراً ثم احفظ في قاعدة المنصة — اختبار إدخال حقيقي لكل خيار.'
                    : 'كل تغيير في اللون أو الخط يُطبَّق فوراً على كل الصفحات والجداول والنوافذ دون إعادة تحميل.'
                : storeScoped
                  ? 'Colors and fonts save for this store and apply instantly to pages and modals.'
                  : persistPlatform
                    ? 'Preview instantly, then save to live platform settings — real entry for every option.'
                    : 'Color and font changes apply instantly across pages, tables, and modals with no reload.'}
          </span>
        </p>
        {persistPlatform ? (
          <button
            type="button"
            className="unity-btn-primary text-xs inline-flex items-center gap-1.5 shrink-0"
            disabled={platformBusy || !platformHydrated || colorsLocked}
            aria-busy={platformBusy}
            onClick={() => void savePlatformBranding()}
          >
            <Save className="w-3.5 h-3.5" aria-hidden />
            {platformBusy
              ? isAr
                ? 'جاري الحفظ…'
                : 'Saving…'
              : isAr
                ? 'حفظ في المنصة'
                : 'Save to platform'}
          </button>
        ) : null}
      </div>
      </div>
      </div>
    </div>
  );
};
