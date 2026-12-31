import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Download,
  Crown,
  Shapes,
  Type,
  Palette,
  CloudUpload,
  Upload,
  SlidersHorizontal,
  FolderOpen,
  Wand2,
  Crop,
  Maximize2,
  Pen,
  ChevronDown,
  Cloud,
  Undo2,
  Redo2,
  Share2,
  X,
  Star,
  Heart,
  Circle,
  Square,
  Zap,
  Tag,
  QrCode,
  Play,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  Move,
  Lock,
  Unlock,
  Copy,
  Trash2,
  Plus,
  Eye,
  EyeOff,
  ChevronUp,
  Grid3x3,
  CircleHelp,
  Layers,
  FlipHorizontal2,
  FlipVertical2,
  ArrowUpToLine,
  ArrowDownToLine,
  Search,
  RotateCw,
  ImagePlus,
  Sparkles,
} from 'lucide-react';
import type { Store } from '../../types';
import type { StoreStudioDesignRow } from '../../services/storeStudioDesigns';
import { renderLayersToCompositeThumb } from '../../services/canvaStudioPreview';
import { generateStudioImage } from '../../services/storeAiStudioApi';
import { fetchMedia, uploadMediaFile } from '../../api/tenantApi';
import { exportDesignToPptx, exportDesignToPsd } from './exportFormats';
import { floodFillBgRemovePreview } from './bgRemovePreview';
import { ICON_ITEMS, SHAPE_ITEMS, renderVectorElement } from './shapesAndIcons';
import { buildModernTemplateLayers } from './modernTemplates';
import {
  SUPPORTED_IMPORT_ACCEPT,
  formatImportError,
  importDesignFromFile,
  type NormalizedImportResult,
} from './importService';
import { SouqDesignImportModal, type ImportModalTab } from './SouqDesignImportModal';
import type {
  DesignTemplate,
  EditorOpenOptions,
  EditorPanelKey,
  EditorToolbarTab,
  ElementShapeKind,
  Lang,
  SouqDesignJson,
  SouqDesignLayer,
  SouqDesignPageState,
} from './types';
import { BRAND_COLORS, DEFAULT_COLORS, FONTS, SIZE_PRESETS, editorTypeForKind } from './templates';

type Props = {
  lang: Lang;
  store: Store;
  credits: number | null;
  template: DesignTemplate | null;
  design: StoreStudioDesignRow | null;
  designs: StoreStudioDesignRow[];
  initialImageUrl?: string | null;
  initialLayers?: SouqDesignLayer[];
  initialPages?: SouqDesignPageState[];
  openOpts?: EditorOpenOptions | null;
  onBack: () => void;
  onSaved: (row: StoreStudioDesignRow) => void;
  onRefreshQuota?: () => void;
  onOpenDesign: (row: StoreStudioDesignRow) => void;
  saveDesign: (payload: {
    id?: string;
    editor_type: 'banner' | 'logo' | 'product_card';
    category?: string;
    title: string;
    width: number;
    height: number;
    design_json: Record<string, unknown>;
    source?: string;
  }) => Promise<StoreStudioDesignRow>;
};

const ELEMENT_SHAPES: { kind: ElementShapeKind; icon: React.ComponentType }[] = [
  { kind: 'star', icon: Star },
  { kind: 'heart', icon: Heart },
  { kind: 'circle', icon: Circle },
  { kind: 'square', icon: Square },
  { kind: 'bolt', icon: Zap },
  { kind: 'crown', icon: Crown },
  { kind: 'tag', icon: Tag },
];

function renderVectorShape(kind: ElementShapeKind, color: string): React.ReactNode {
  switch (kind) {
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M12 2.4l2.92 5.92 6.53.95-4.73 4.6 1.12 6.51L12 17.3l-5.84 3.08 1.12-6.51-4.73-4.6 6.53-.95L12 2.4z" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
    case 'square':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M3 18h18v2H3v-2zm0-2L5 7l4.5 4L12 5l2.5 6L19 7l2 9H3z" />
        </svg>
      );
    case 'tag':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM6.5 8C5.67 8 5 7.33 5 6.5S5.67 5 6.5 5 8 5.67 8 6.5 7.33 8 6.5 8z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <rect x="2" y="6" width="20" height="12" rx="6" />
        </svg>
      );
  }
}

function asJson(row: StoreStudioDesignRow | null): Partial<SouqDesignJson> {
  const raw = row?.design_json;
  if (!raw || typeof raw !== 'object') return {};
  return raw as Partial<SouqDesignJson>;
}

function readBlobBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function previewChromaKeyBgRemove(src: string, tolerance: number): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
    img.src = src;
  });
  const c = document.createElement('canvas');
  c.width = Math.min(1200, img.naturalWidth || 800);
  c.height = Math.round(c.width * ((img.naturalHeight || 800) / Math.max(1, img.naturalWidth || 800)));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const imgData = ctx.getImageData(0, 0, c.width, c.height);
  const d = imgData.data;
  const bgR = d[0];
  const bgG = d[1];
  const bgB = d[2];
  const threshold = Math.max(12, Math.round(tolerance * 2.2));
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.sqrt((d[i] - bgR) ** 2 + (d[i + 1] - bgG) ** 2 + (d[i + 2] - bgB) ** 2);
    if (dist <= threshold) d[i + 3] = 0;
    else if (dist <= threshold + 22) d[i + 3] = Math.round(((dist - threshold) / 22) * d[i + 3]);
  }
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

function makePageId(): string {
  return `pg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildStarterLayersForTemplate(
  tpl: DesignTemplate,
  ar: boolean,
  storeLabel: string,
): SouqDesignLayer[] {
  return buildModernTemplateLayers(tpl, ar, storeLabel);
}

export default function SouqDesignEditor({
  lang,
  store,
  credits,
  template,
  design,
  designs,
  initialImageUrl,
  initialLayers,
  initialPages: initialPagesProp,
  openOpts,
  onBack,
  onSaved,
  onRefreshQuota,
  onOpenDesign,
  saveDesign,
}: Props) {
  const ar = lang === 'ar';
  const t = (en: string, arText: string) => (ar ? arText : en);
  const savedJson = asJson(design);
  const storeName = ar ? store.nameAr || store.name : store.nameEn || store.name;
  const storeHost = store.custom_domain || store.domain || '';
  const storeUrl = storeHost ? (storeHost.startsWith('http') ? storeHost : `https://${storeHost}`) : '';
  const storePhone = store.contactPhone || store.phone || '';
  const storeLogo = store.logo || '';

  const defaultGradient: [string, string] =
    (savedJson.gradient as [string, string] | undefined) || template?.gradient || ['#f4f1ea', '#e7dfd2'];
  const defaultTitle =
    design?.title ||
    openOpts?.title ||
    (template ? (ar ? template.nameAr : template.nameEn) : t('Untitled design', 'تصميم بدون عنوان'));

  const initialPages = useMemo<SouqDesignPageState[]>(() => {
    if (Array.isArray(initialPagesProp) && initialPagesProp.length > 0) return initialPagesProp;
    if (Array.isArray(savedJson.pages) && savedJson.pages.length > 0) return savedJson.pages;
    const startImg = savedJson.imageUrl || initialImageUrl || template?.previewUrl || '';
    const rawLayers = initialLayers && initialLayers.length > 0 ? initialLayers : savedJson.layers || [];
    const startLayers =
      rawLayers.length > 0
        ? rawLayers
        : template && !template.sourcePptx
          ? buildStarterLayersForTemplate(template, ar, storeName)
          : [];
    const hasEditableLayers = startLayers.length > 0;
    return [
      {
        id: 'pg-1',
        title: defaultTitle,
        headline: savedJson.headline || (template ? (ar ? template.headlineAr : template.headlineEn) : storeName) || '',
        subline: savedJson.subline || (template ? (ar ? template.subAr : template.subEn || template.subAr) : '') || '',
        imageUrl: startImg,
        originalImageUrl: startImg,
        gradient: defaultGradient,
        layers: startLayers,
        overlayText: !startImg && !hasEditableLayers,
        showPptxLayers: hasEditableLayers,
        hidden: false,
        locked: false,
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [title, setTitle] = useState(defaultTitle);
  const [pages, setPages] = useState<SouqDesignPageState[]>(initialPages);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  const [font, setFont] = useState(FONTS.find((f) => f.name === savedJson.fontName) || FONTS[0]);
  const [fontSearch, setFontSearch] = useState('');
  const [size, setSize] = useState(savedJson.size || 44);
  const [color, setColor] = useState(savedJson.color || '#1f2430');
  const [bold, setBold] = useState(savedJson.bold ?? true);
  const [italic, setItalic] = useState(savedJson.italic ?? false);
  const [underline, setUnderline] = useState(savedJson.underline ?? false);
  const [strike, setStrike] = useState(savedJson.strike ?? false);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>(savedJson.align || 'center');
  const [letterSpacing, setLetterSpacing] = useState(savedJson.letterSpacing || 0);
  const [lineHeight, setLineHeight] = useState(savedJson.lineHeight || 1.3);
  const [shadow, setShadow] = useState(savedJson.shadow ?? false);
  const [outline, setOutline] = useState(savedJson.outline ?? false);
  const [textHighlight, setTextHighlight] = useState(savedJson.textHighlight ?? false);
  const [textCurve, setTextCurve] = useState(savedJson.textCurve ?? false);
  const [animation, setAnimation] = useState(savedJson.animation || 'none');

  const [panel, setPanel] = useState<EditorPanelKey>(
    openOpts?.initialPanel && openOpts.initialPanel !== 'templates' ? openOpts.initialPanel : 'elements',
  );
  const [drawerOpen, setDrawerOpen] = useState(() => {
    if (openOpts?.initialPanel) return true;
    return typeof window !== 'undefined' ? window.innerWidth >= 960 : true;
  });
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalTab, setImportModalTab] = useState<ImportModalTab>('local');

  const [tab, setTab] = useState<EditorToolbarTab>(openOpts?.initialToolbarTab || 'font');
  const [showToolsBar, setShowToolsBar] = useState(Boolean(openOpts?.openToolbar));
  const [toolbarPanelOpen, setToolbarPanelOpen] = useState(Boolean(openOpts?.openToolbar));
  const [zoom, setZoom] = useState(100);
  const [shareOpen, setShareOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [resizeOpen, setResizeOpen] = useState(false);
  const [previewModal, setPreviewModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const [designId, setDesignId] = useState(design?.id);
  const [width, setWidth] = useState(
    design?.width || template?.width || openOpts?.width || savedJson.width || 1080,
  );
  const [height, setHeight] = useState(
    design?.height || template?.height || openOpts?.height || savedJson.height || 1349,
  );
  const [draftW, setDraftW] = useState(width);
  const [draftH, setDraftH] = useState(height);

  const adj = savedJson.adjustments || {};
  const [corner, setCorner] = useState(adj.corner ?? 0);
  const [brightness, setBrightness] = useState(adj.brightness ?? 100);
  const [contrast, setContrast] = useState(adj.contrast ?? 100);
  const [saturation, setSaturation] = useState(adj.saturation ?? 100);
  const [blur, setBlur] = useState(adj.blur ?? 0);
  const [imgOpacity, setImgOpacity] = useState(adj.opacity ?? 100);
  const [borderWidth, setBorderWidth] = useState(adj.borderWidth ?? 0);
  const [borderColor, setBorderColor] = useState(adj.borderColor || '#7c3aed');
  const [imageShadow, setImageShadow] = useState(adj.imageShadow ?? false);
  const [tolerance, setTolerance] = useState(57);
  const [flipX, setFlipX] = useState(adj.flipX ?? false);
  const [flipY, setFlipY] = useState(adj.flipY ?? false);
  const [imageFit, setImageFit] = useState<'cover' | 'contain'>(adj.imageFit || 'cover');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [gridOn, setGridOn] = useState(false);
  const [fitW, setFitW] = useState(360);
  const replaceImgRef = useRef<HTMLInputElement | null>(null);

  const [brandColors, setBrandColors] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`souqdesign:brand-colors:${store.id}`);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      const base = [store.accentColor, ...parsed, ...BRAND_COLORS].filter(Boolean) as string[];
      return Array.from(new Set(base)).slice(0, 12);
    } catch {
      return Array.from(new Set([store.accentColor, ...BRAND_COLORS].filter(Boolean) as string[]));
    }
  });
  const [newBrandHex, setNewBrandHex] = useState(store.accentColor || '#0f766e');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [storeMediaLoaded, setStoreMediaLoaded] = useState(false);

  // Load merchant's isolated Hostinger store media when Uploads drawer opens
  useEffect(() => {
    if (panel !== 'uploads' || storeMediaLoaded || !store.id) return;
    setStoreMediaLoaded(true);
    void fetchMedia(store.id, { page: '1', per_page: '24' })
      .then((assets) => {
        const urls = assets
          .filter((a) => !a.mimeType || a.mimeType.startsWith('image/'))
          .map((a) => a.optimizedUrl || a.originalUrl || a.thumbnailUrl)
          .filter((u): u is string => Boolean(u));
        if (urls.length > 0) {
          setUploadedUrls((prev) => Array.from(new Set([...prev, ...urls])));
        }
      })
      .catch(() => {
        /* stay empty on auth/network error — zero mock */
      });
  }, [panel, store.id, storeMediaLoaded]);

  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const pageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const layerNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    corner?: 'tl' | 'tr' | 'bl' | 'br';
    pageIdx: number;
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origFs: number;
    scale: number;
    lastScreenDx?: number;
    lastScreenDy?: number;
    rafId?: number;
  } | null>(null);

  const activePage = pages[Math.min(activePageIndex, Math.max(0, pages.length - 1))] || pages[0];
  const selectedLayer = useMemo(
    () => activePage?.layers.find((l) => l.id === selectedLayerId) || null,
    [activePage, selectedLayerId],
  );
  const hasPptxLayers = useMemo(() => Boolean(activePage?.layers.some((l) => l.fromPptx)), [activePage]);

  const kind =
    template?.kind ||
    (design?.editor_type === 'logo' ? 'logo' : design?.editor_type === 'banner' ? 'banner' : 'post');
  const fonts = useMemo(() => {
    const q = fontSearch.trim().toLowerCase();
    if (!q) return FONTS;
    return FONTS.filter((f) => f.name.toLowerCase().includes(q) || f.nameAr.includes(fontSearch.trim()));
  }, [fontSearch]);
  const canvasW = Math.max(160, Math.round(fitW * (zoom / 100)));
  const displayZoomPct = Math.round((canvasW / Math.max(width, 1)) * 100);

  const blobPoolRef = useRef<Map<string, string>>(new Map());
  const blobPoolRevRef = useRef<Map<string, string>>(new Map());
  const dehydrateUrl = (u?: string) => {
    if (!u || u.length < 4000 || !u.startsWith('data:')) return u;
    const hit = blobPoolRevRef.current.get(u);
    if (hit) return hit;
    const tok = `@blob:${blobPoolRef.current.size + 1}`;
    blobPoolRef.current.set(tok, u);
    blobPoolRevRef.current.set(u, tok);
    return tok;
  };
  const hydrateUrl = (u?: string) => (u && u.startsWith('@blob:') ? blobPoolRef.current.get(u) || '' : u);

  const serializeState = (nextPages = pages) => {
    const leanPages = nextPages.map((pg) => ({
      ...pg,
      imageUrl: dehydrateUrl(pg.imageUrl) || '',
      originalImageUrl: dehydrateUrl(pg.originalImageUrl),
      layers: pg.layers.map((l) => ({
        ...l,
        imageUrl: dehydrateUrl(l.imageUrl),
        originalImageUrl: dehydrateUrl(l.originalImageUrl),
      })),
    }));
    return JSON.stringify({
      title,
      pages: leanPages,
      width,
      height,
      font: font.name,
      size,
      color,
      bold,
      italic,
      underline,
      strike,
      align,
      letterSpacing,
      lineHeight,
      shadow,
      outline,
      textHighlight,
      textCurve,
      animation,
    });
  };

  const pushHistory = (nextPages?: SouqDesignPageState[]) => {
    setDirty(true);
    setHistory((h) => [...h.slice(-14), serializeState(nextPages || pages)]);
    setFuture([]);
  };

  const pushHistoryRef = useRef(pushHistory);
  pushHistoryRef.current = pushHistory;

  const restoreHistory = (raw: string) => {
    try {
      const s = JSON.parse(raw) as Record<string, unknown>;
      if (typeof s.title === 'string') setTitle(s.title);
      if (Array.isArray(s.pages) && s.pages.length > 0) {
        const hydrated = (s.pages as SouqDesignPageState[]).map((pg) => ({
          ...pg,
          imageUrl: hydrateUrl(pg.imageUrl) || '',
          originalImageUrl: hydrateUrl(pg.originalImageUrl),
          layers: pg.layers.map((l) => ({
            ...l,
            imageUrl: hydrateUrl(l.imageUrl),
            originalImageUrl: hydrateUrl(l.originalImageUrl),
          })),
        }));
        setPages(hydrated);
      }
      if (typeof s.width === 'number') setWidth(s.width);
      if (typeof s.height === 'number') setHeight(s.height);
      if (typeof s.font === 'string') setFont(FONTS.find((f) => f.name === s.font) || FONTS[0]);
      if (typeof s.size === 'number') setSize(s.size);
      if (typeof s.color === 'string') setColor(s.color);
      setBold(Boolean(s.bold));
      setItalic(Boolean(s.italic));
      setUnderline(Boolean(s.underline));
      setStrike(Boolean(s.strike));
      setAlign((s.align as 'left' | 'center' | 'right') || 'center');
      setLetterSpacing(Number(s.letterSpacing) || 0);
      setLineHeight(Number(s.lineHeight) || 1.3);
      setShadow(Boolean(s.shadow));
      setOutline(Boolean(s.outline));
      setTextHighlight(Boolean(s.textHighlight));
      setTextCurve(Boolean(s.textCurve));
      if (typeof s.animation === 'string') setAnimation(s.animation);
    } catch {
      /* ignore */
    }
  };

  const updateActivePage = (updater: (pg: SouqDesignPageState) => SouqDesignPageState, record = true) => {
    setPages((prev) => {
      const next = prev.map((pg, idx) => (idx === activePageIndex ? updater(pg) : pg));
      if (record) {
        setDirty(true);
        setHistory((h) => [...h.slice(-14), serializeState(next)]);
        setFuture([]);
      }
      return next;
    });
  };

  const updateSelectedLayer = (patch: Partial<SouqDesignLayer>, record = true) => {
    if (!selectedLayerId) return;
    updateActivePage(
      (pg) => ({
        ...pg,
        layers: pg.layers.map((l) => (l.id === selectedLayerId ? { ...l, ...patch } : l)),
      }),
      record,
    );
  };

  useEffect(() => {
    if (!selectedLayer) {
      setEditingLayerId(null);
      return;
    }
    setShowToolsBar(true);
    if (selectedLayer.imageUrl) {
      setTab('image');
    } else if (selectedLayer.shapeKind) {
      setTab('color');
    } else {
      setTab('font');
    }
    if (selectedLayer.fontFamily) {
      const match = FONTS.find((f) => f.family === selectedLayer.fontFamily || f.name === selectedLayer.fontFamily);
      if (match) setFont(match);
    }
    if (selectedLayer.fontSize) setSize(selectedLayer.fontSize);
    if (selectedLayer.fontColor) setColor(selectedLayer.fontColor);
    if (typeof selectedLayer.isBold === 'boolean') setBold(selectedLayer.isBold);
    if (typeof selectedLayer.isItalic === 'boolean') setItalic(selectedLayer.isItalic);
    if (typeof selectedLayer.isUnderline === 'boolean') setUnderline(selectedLayer.isUnderline);
    if (typeof selectedLayer.isStrike === 'boolean') setStrike(selectedLayer.isStrike);
    if (selectedLayer.textAlign) setAlign(selectedLayer.textAlign);
    if (typeof selectedLayer.letterSpacing === 'number') setLetterSpacing(selectedLayer.letterSpacing);
    if (typeof selectedLayer.lineHeight === 'number') setLineHeight(selectedLayer.lineHeight);
    if (typeof selectedLayer.textShadow === 'boolean') setShadow(selectedLayer.textShadow);
    if (typeof selectedLayer.textOutline === 'boolean') setOutline(selectedLayer.textOutline);
    if (typeof selectedLayer.textHighlight === 'boolean') setTextHighlight(selectedLayer.textHighlight);
    if (typeof selectedLayer.textCurve === 'boolean') setTextCurve(selectedLayer.textCurve);
    setRotationDeg(selectedLayer.rotation ?? 0);
    setImgOpacity(Math.round((selectedLayer.opacity ?? 1) * 100));
    setCorner(selectedLayer.borderRadius ?? 0);
    setBorderWidth(selectedLayer.borderWidth ?? 0);
    if (selectedLayer.borderColor) setBorderColor(selectedLayer.borderColor);
    setImageShadow(Boolean(selectedLayer.dropShadow));
    setBrightness(selectedLayer.brightness ?? 100);
    setContrast(selectedLayer.contrast ?? 100);
    setSaturation(selectedLayer.saturation ?? 100);
    setBlur(selectedLayer.blur ?? 0);
    setFlipX(Boolean(selectedLayer.flipX));
    setFlipY(Boolean(selectedLayer.flipY));
    setImageFit(selectedLayer.imageFit || 'contain');
  }, [selectedLayerId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let pendingEvent: PointerEvent | null = null;
    const flushFrame = () => {
      const drag = dragRef.current;
      const e = pendingEvent;
      pendingEvent = null;
      if (!drag) return;
      drag.rafId = undefined;
      if (!e) return;

      const screenDx = e.clientX - drag.startX;
      const screenDy = e.clientY - drag.startY;
      drag.lastScreenDx = screenDx;
      drag.lastScreenDy = screenDy;

      // GPU-accelerated 0-rerender drag for 'move' (independent CSS translate composes cleanly with rotation/flip)
      if (drag.mode === 'move') {
        const node = layerNodeRefs.current[drag.layerId];
        if (node) {
          node.style.translate = `${screenDx}px ${screenDy}px`;
          return;
        }
      }

      const dx = screenDx / Math.max(0.05, drag.scale);
      const dy = screenDy / Math.max(0.05, drag.scale);
      setPages((prev) =>
        prev.map((pg, idx) =>
          idx === drag.pageIdx
            ? {
                ...pg,
                layers: pg.layers.map((l) => {
                  if (l.id !== drag.layerId) return l;
                  if (drag.mode === 'move') {
                    return { ...l, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) };
                  }
                  const sx = drag.corner === 'tl' || drag.corner === 'bl' ? -1 : 1;
                  const sy = drag.corner === 'tl' || drag.corner === 'tr' ? -1 : 1;
                  const nextW = Math.max(24, Math.round(drag.origW + dx * sx));
                  const nextH = Math.max(20, Math.round(drag.origH + dy * sy));
                  const ratio = nextW / Math.max(24, drag.origW);
                  const isText = !l.imageUrl && !l.shapeKind;
                  return {
                    ...l,
                    width: nextW,
                    height: nextH,
                    x: Math.round(drag.origX + ((nextW - drag.origW) / 2) * sx),
                    y: Math.round(drag.origY + ((nextH - drag.origH) / 2) * sy),
                    fontSize: isText ? Math.max(10, Math.min(240, Math.round(drag.origFs * ratio))) : l.fontSize,
                  };
                }),
              }
            : pg,
        ),
      );
    };

    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      pendingEvent = e;
      if (drag.rafId == null) {
        drag.rafId = window.requestAnimationFrame(flushFrame);
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.rafId != null) {
        window.cancelAnimationFrame(drag.rafId);
        drag.rafId = undefined;
      }
      if (pendingEvent) {
        drag.lastScreenDx = pendingEvent.clientX - drag.startX;
        drag.lastScreenDy = pendingEvent.clientY - drag.startY;
        pendingEvent = null;
      }
      dragRef.current = null;

      if (drag.mode === 'move') {
        const node = layerNodeRefs.current[drag.layerId];
        if (node) node.style.translate = '';
        const screenDx = drag.lastScreenDx ?? 0;
        const screenDy = drag.lastScreenDy ?? 0;
        if (Math.abs(screenDx) >= 1 || Math.abs(screenDy) >= 1) {
          const dx = screenDx / Math.max(0.05, drag.scale);
          const dy = screenDy / Math.max(0.05, drag.scale);
          setPages((prev) => {
            const next = prev.map((pg, idx) =>
              idx === drag.pageIdx
                ? {
                    ...pg,
                    layers: pg.layers.map((l) =>
                      l.id === drag.layerId
                        ? { ...l, x: Math.round(drag.origX + dx), y: Math.round(drag.origY + dy) }
                        : l,
                    ),
                  }
                : pg,
            );
            pushHistoryRef.current(next);
            return next;
          });
        }
      } else {
        pushHistoryRef.current();
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  // Delete / Backspace removes selected unlocked layer when not typing
  const deleteSelectedRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (!selectedLayerId || editingLayerId) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
        return;
      }
      if (selectedLayer?.locked) return;
      e.preventDefault();
      deleteSelectedRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLayerId, editingLayerId, selectedLayer?.locked]);

  useEffect(() => {
    if (openOpts?.autoQr) void makeQr();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const snapshot = (): SouqDesignJson => ({
    souqDesign: true,
    templateId: template?.id || savedJson.templateId || null,
    headline: activePage.headline,
    subline: activePage.subline,
    fontName: font.name,
    size,
    color,
    bold,
    italic,
    underline,
    strike,
    align,
    letterSpacing,
    lineHeight,
    shadow,
    outline,
    textHighlight,
    textCurve,
    animation,
    imageUrl: activePage.imageUrl || null,
    width,
    height,
    gradient: activePage.gradient,
    accent: template?.accent || savedJson.accent || '#ffffff',
    fullBleed: Boolean(activePage.imageUrl) && !activePage.overlayText,
    layers: activePage.layers,
    pages,
    adjustments: {
      corner,
      brightness,
      contrast,
      saturation,
      blur,
      opacity: imgOpacity,
      borderWidth,
      borderColor,
      imageShadow,
      flipX,
      flipY,
      imageFit,
    },
  });

  const withCleanCanvas = async <T,>(run: (node: HTMLElement) => Promise<T>): Promise<T | null> => {
    const node = pageRefs.current[activePage.id];
    if (!node) return null;
    node.classList.add('is-exporting');
    try {
      return await run(node);
    } finally {
      node.classList.remove('is-exporting');
    }
  };

  const capturePreview = async (): Promise<string | null> => {
    const visible = (activePage.layers || []).filter((layer) => !layer.hidden);
    if (visible.length > 0) {
      try {
        const composed = await renderLayersToCompositeThumb(visible, width, height, 900);
        if (composed && composed.startsWith('data:image')) return composed;
      } catch {
        /* fall through to canvas capture */
      }
    }
    const node = pageRefs.current[activePage.id];
    if (!node) return activePage.imageUrl || null;
    try {
      const { default: html2canvas } = await import('html2canvas');
      const data = await withCleanCanvas(async (el) => {
        const boxW = Math.max(1, el.clientWidth || Math.round(width / 3));
        const scale = Math.min(2, Math.max(1, 900 / boxW));
        const canvas = await html2canvas(el, {
          backgroundColor: '#ffffff',
          scale,
          useCORS: true,
          width: el.clientWidth,
          height: el.clientHeight,
        });
        return canvas.toDataURL('image/jpeg', 0.88);
      });
      return data || activePage.imageUrl || null;
    } catch {
      return activePage.imageUrl || null;
    }
  };

  const persist = async (): Promise<boolean> => {
    setSaving(true);
    setNotice('');
    try {
      const preview = await capturePreview();
      const row = await saveDesign({
        id: designId,
        editor_type: editorTypeForKind(kind),
        category: template?.category || design?.category || 'social',
        title: title.trim() || t('Untitled design', 'تصميم بدون عنوان'),
        width,
        height,
        design_json: { ...snapshot(), previewDataUrl: preview } as unknown as Record<string, unknown>,
        source: 'souqdesign',
      });
      setDesignId(row.id);
      setDirty(false);
      onSaved(row);
      setNotice(t('Saved to this store.', 'تم الحفظ لهذا المتجر.'));
      return true;
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const needsLogin = /login|sign in|unauth|401|تسجيل الدخول|يلزم تسجيل/i.test(raw);
      setNotice(
        needsLogin
          ? t('Sign in to save this design.', 'يلزم تسجيل الدخول للمتابعة.')
          : raw || t('Save failed.', 'فشل الحفظ.'),
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const leaveToHome = async () => {
    if (saving) return;
    if (dirty) {
      const ok = await persist();
      if (!ok) return;
    }
    onBack();
  };

  const exportWebm = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setNotice(t('WebM recording is not supported in this browser.', 'تسجيل الفيديو غير مدعوم في هذا المتصفح.'));
      return;
    }
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
    if (!mimeType) {
      setNotice(t('WebM recording is not supported in this browser.', 'تسجيل الفيديو غير مدعوم في هذا المتصفح.'));
      return;
    }
    setNotice(t('Rendering WebM animation…', 'جارٍ إنشاء الفيديو المتحرك…'));
    try {
      const { default: html2canvas } = await import('html2canvas');
      const baseCanvas = await withCleanCanvas((node) =>
        html2canvas(node, { backgroundColor: '#ffffff', scale: 1.5, useCORS: true }),
      );
      if (!baseCanvas) throw new Error('canvas');
      const recCanvas = document.createElement('canvas');
      recCanvas.width = Math.min(1080, baseCanvas.width);
      recCanvas.height = Math.round(recCanvas.width * (baseCanvas.height / Math.max(1, baseCanvas.width)));
      const ctx = recCanvas.getContext('2d');
      if (!ctx) throw new Error('ctx');
      const stream = recCanvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });
      recorder.start();
      const totalFrames = 60;
      const animMode = animation === 'none' ? 'pop' : animation;
      for (let f = 0; f < totalFrames; f += 1) {
        const p = f / (totalFrames - 1);
        ctx.clearRect(0, 0, recCanvas.width, recCanvas.height);
        ctx.save();
        if (animMode === 'fade') ctx.globalAlpha = Math.min(1, 0.25 + p * 0.9);
        else if (animMode === 'rise') {
          ctx.translate(0, Math.round((1 - Math.min(1, p * 1.4)) * 40));
          ctx.globalAlpha = Math.min(1, 0.35 + p * 0.9);
        } else if (animMode === 'pan') ctx.translate(Math.round((1 - p) * -28), 0);
        else {
          const s = 0.96 + 0.04 * Math.sin(p * Math.PI);
          ctx.translate(recCanvas.width / 2, recCanvas.height / 2);
          ctx.scale(s, s);
          ctx.translate(-recCanvas.width / 2, -recCanvas.height / 2);
        }
        ctx.drawImage(baseCanvas, 0, 0, recCanvas.width, recCanvas.height);
        ctx.restore();
        await new Promise((r) => window.setTimeout(r, 33));
      }
      recorder.stop();
      const blob = await done;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${(title || 'souqdesign').replace(/\s+/g, '-')}.webm`;
      a.click();
      setNotice(t('WebM video downloaded.', 'تم تنزيل الفيديو المتحرك.'));
    } catch {
      setNotice(t('WebM export failed.', 'فشل تصدير الفيديو.'));
    }
  };

  const exportCanvas = async (format: 'png' | 'jpg' | 'webp' | 'pdf' | 'pptx' | 'psd' | 'json' | 'webm') => {
    setDownloadOpen(false);
    setFileOpen(false);
    const base = (title || 'souqdesign').replace(/\s+/g, '-');
    if (format === 'webm') {
      await exportWebm();
      return;
    }
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${base}.json`;
      a.click();
      return;
    }
    if (!pageRefs.current[activePage.id]) return;
    try {
      const { default: html2canvas } = await import('html2canvas');
      if (format === 'pdf' || format === 'pptx') {
        const slideCanvases: HTMLCanvasElement[] = [];
        for (const pg of pages) {
          const node = pageRefs.current[pg.id];
          if (!node) continue;
          node.classList.add('is-exporting');
          try {
            const c = await html2canvas(node, { backgroundColor: '#ffffff', scale: 2, useCORS: true });
            slideCanvases.push(c);
          } finally {
            node.classList.remove('is-exporting');
          }
        }
        if (slideCanvases.length === 0) throw new Error('canvas');
        if (format === 'pptx') {
          setNotice(t('Generating PowerPoint (.pptx)…', 'جارٍ إنشاء ملف العرض التقديمي…'));
          await exportDesignToPptx(
            slideCanvases.map((c) => c.toDataURL('image/png')),
            width,
            height,
            base,
          );
          setNotice(t('PowerPoint (.pptx) downloaded.', 'تم تنزيل ملف العرض التقديمي.'));
          return;
        }
        const { jsPDF } = await import('jspdf');
        const pdf = new jsPDF({
          orientation: width >= height ? 'landscape' : 'portrait',
          unit: 'px',
          format: [width, height],
        });
        slideCanvases.forEach((c, i) => {
          if (i > 0) pdf.addPage([width, height], width >= height ? 'landscape' : 'portrait');
          pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height);
        });
        pdf.save(`${base}.pdf`);
        return;
      }

      const canvas = await withCleanCanvas((node) =>
        html2canvas(node, { backgroundColor: format === 'png' || format === 'webp' || format === 'psd' ? null : '#ffffff', scale: 2, useCORS: true }),
      );
      if (!canvas) throw new Error('canvas');

      if (format === 'psd') {
        setNotice(t('Generating Photoshop (.psd)…', 'جارٍ إنشاء ملف الفوتوشوب…'));
        await exportDesignToPsd(canvas, activePage.layers, base);
        setNotice(t('Photoshop (.psd) downloaded.', 'تم تنزيل ملف الفوتوشوب.'));
        return;
      }

      const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
      const a = document.createElement('a');
      a.href = canvas.toDataURL(mime, 0.92);
      a.download = `${base}.${format}`;
      a.click();
    } catch {
      setNotice(t('Download failed.', 'فشل التنزيل.'));
    }
  };

  const applyImportResult = (result: NormalizedImportResult) => {
    setWidth(result.width);
    setHeight(result.height);
    setTitle(result.title);
    setPages(result.pages);
    setActivePageIndex(0);
    setSelectedLayerId(null);
    setEditingLayerId(null);
    if (result.designJsonPatch?.fontName) {
      setFont(FONTS.find((f) => f.name === result.designJsonPatch?.fontName) || FONTS[0]);
    }
    if (result.designJsonPatch?.size) setSize(result.designJsonPatch.size);
    if (result.designJsonPatch?.color) setColor(result.designJsonPatch.color);
    pushHistory(result.pages);
    const totalLayers = result.pages.reduce((acc, p) => acc + p.layers.length, 0);
    setNotice(
      result.pages.length > 1
        ? t(
            `Imported ${result.pages.length} slides (${totalLayers} editable layers).`,
            `تم استيراد ${result.pages.length} شرائح (${totalLayers} طبقة قابلة للتحرير).`,
          )
        : t(
            `Imported “${result.title}” (${totalLayers} editable layers).`,
            `تم استيراد «${result.title}» (${totalLayers} طبقة قابلة للتحرير).`,
          ),
    );
  };

  const onImportFile = async (file: File) => {
    setLoadingTemplate(true);
    setNotice(t('Importing editable layers…', 'جارٍ استيراد الطبقات القابلة للتحرير…'));
    try {
      const result = await importDesignFromFile(file);
      applyImportResult(result);
    } catch (err) {
      setNotice(formatImportError(err, ar));
    } finally {
      setLoadingTemplate(false);
    }
  };

  const onUpload = async (file: File) => {
    try {
      const asset = await uploadMediaFile(store.id, file, { folder: 'marketing', alt: file.name });
      const url = asset.optimizedUrl || asset.originalUrl || asset.thumbnailUrl;
      if (!url) throw new Error(t('Upload returned no URL.', 'الرفع لم يُرجع رابطاً.'));
      setUploadedUrls((prev) => [url, ...prev.filter((u) => u !== url)]);
      updateActivePage((pg) => ({ ...pg, imageUrl: url, originalImageUrl: url }));
      setNotice(t('Image uploaded to this store media.', 'تم رفع الصورة إلى وسائط هذا المتجر.'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t('Upload failed.', 'فشل الرفع.'));
    }
  };

  const addImageLayer = (url: string, label: string) => {
    const id = `img-${Date.now()}`;
    updateActivePage((pg) => ({
      ...pg,
      layers: [
        ...pg.layers,
        {
          id,
          type: 'image',
          text: label,
          imageUrl: url,
          x: Math.round(width / 2),
          y: Math.round(height / 2),
          width: Math.round(width * 0.42),
          height: Math.round(width * 0.42),
          fontSize: 16,
          fontColor: color,
          opacity: 1,
        },
      ],
    }));
    setSelectedLayerId(id);
  };

  const resolveBgRemoveTarget = (): { layer: SouqDesignLayer | null; src: string; originalSrc: string } => {
    if (selectedLayer?.imageUrl) {
      return {
        layer: selectedLayer,
        src: selectedLayer.imageUrl,
        originalSrc: selectedLayer.originalImageUrl || selectedLayer.imageUrl,
      };
    }
    // Auto-pick foreground product image layer on PPTX templates if user didn't click one first
    const fgImg = [...activePage.layers]
      .reverse()
      .find(
        (l) =>
          Boolean(l.imageUrl) &&
          !l.id.startsWith('bg-') &&
          !(l.width >= width * 0.96 && l.height >= height * 0.96),
      );
    if (fgImg?.imageUrl) {
      setSelectedLayerId(fgImg.id);
      return {
        layer: fgImg,
        src: fgImg.imageUrl,
        originalSrc: fgImg.originalImageUrl || fgImg.imageUrl,
      };
    }
    return {
      layer: null,
      src: activePage.imageUrl,
      originalSrc: activePage.originalImageUrl || activePage.imageUrl,
    };
  };

  const applyAdjustPatch = (patch: Partial<SouqDesignLayer>, pageSetter: () => void) => {
    pageSetter();
    if (selectedLayer) {
      updateSelectedLayer(patch, false);
    }
  };

  const onReplaceSelectedImage = async (file: File) => {
    try {
      const asset = await uploadMediaFile(store.id, file, { folder: 'marketing', alt: file.name });
      const url = asset.optimizedUrl || asset.originalUrl || asset.thumbnailUrl;
      if (!url) throw new Error(t('Upload returned no URL.', 'الرفع لم يُرجع رابطاً.'));
      setUploadedUrls((prev) => [url, ...prev.filter((u) => u !== url)]);
      if (selectedLayer) {
        updateSelectedLayer({ imageUrl: url, originalImageUrl: url });
        setNotice(t('Layer image replaced.', 'تم استبدال صورة الطبقة.'));
      } else {
        updateActivePage((pg) => ({ ...pg, imageUrl: url, originalImageUrl: url }));
        setNotice(t('Page image replaced.', 'تم استبدال صورة الصفحة.'));
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t('Upload failed.', 'فشل الرفع.'));
    }
  };

  const previewBgRemove = async () => {
    const target = resolveBgRemoveTarget();
    if (!target.src) {
      setNotice(t('Select or upload an image first.', 'اختر صورة أو ارفع صورة أولاً.'));
      return;
    }
    setNotice(t('Generating edge flood-fill preview (0 credits)…', 'جارٍ معاينة إزالة الخلفية (بدون رصيد)…'));
    try {
      const cutUrl = await floodFillBgRemovePreview(target.originalSrc, tolerance);
      if (target.layer) {
        updateActivePage((pg) => ({
          ...pg,
          layers: pg.layers.map((l) =>
            l.id === target.layer!.id
              ? { ...l, originalImageUrl: l.originalImageUrl || l.imageUrl, imageUrl: cutUrl }
              : l,
          ),
        }));
      } else {
        updateActivePage((pg) => ({
          ...pg,
          originalImageUrl: pg.originalImageUrl || pg.imageUrl,
          imageUrl: cutUrl,
        }));
      }
      setNotice(
        t(
          'Local BG removal preview applied (0 credits). Adjust Tolerance, click Apply AI for complex photos, or Restore original.',
          'تمت معاينة إزالة الخلفية محلياً (بدون رصيد). عدّل الحساسية أو اضغط تطبيق بالذكاء للصور المعقدة أو استعادة الأصل.',
        ),
      );
    } catch {
      setNotice(
        t(
          'Local preview blocked by cross-origin image. Click Apply AI for server removal.',
          'المعاينة المحلية غير متاحة لهذه الصورة؛ اضغط تطبيق بالذكاء للإزالة من الخادم.',
        ),
      );
    }
  };

  const applyBgRemove = async () => {
    const target = resolveBgRemoveTarget();
    if (!target.originalSrc) {
      setNotice(t('Select or upload an image first.', 'اختر صورة أو ارفع صورة أولاً.'));
      return;
    }
    if (credits != null && credits <= 0) {
      setNotice(t('Not enough AI credits for BG remove.', 'رصيد الذكاء غير كافٍ لإزالة الخلفية.'));
      return;
    }
    setAiBusy(true);
    setNotice(t('Removing background with AI…', 'جارٍ إزالة الخلفية بالذكاء…'));
    try {
      const res = await fetch(target.originalSrc);
      const blob = await res.blob();
      const generated = await generateStudioImage(
        {
          prompt: `Remove background cleanly, isolate subject on transparent background, tolerance ${tolerance}`,
          action_type: 'remove_bg',
          product_image_base64: await readBlobBase64(blob),
          product_image_mime: blob.type || 'image/png',
        },
        store.id,
      );
      const next = generated.image?.url || generated.image?.preview_data_url;
      if (!generated.ok || !next) {
        throw new Error(generated.message || t('Background remove failed.', 'فشلت إزالة الخلفية.'));
      }
      if (target.layer) {
        updateActivePage((pg) => ({
          ...pg,
          layers: pg.layers.map((l) =>
            l.id === target.layer!.id
              ? { ...l, originalImageUrl: l.originalImageUrl || l.imageUrl, imageUrl: next }
              : l,
          ),
        }));
      } else {
        updateActivePage((pg) => ({
          ...pg,
          originalImageUrl: pg.originalImageUrl || pg.imageUrl,
          imageUrl: next,
        }));
      }
      onRefreshQuota?.();
      setNotice(t('Background removed via AI.', 'تمت إزالة الخلفية بالذكاء.'));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t('Background remove is not connected.', 'إزالة الخلفية غير متصلة.'));
    } finally {
      setAiBusy(false);
    }
  };

  const runAiSceneTool = async (mode: 'replace_bg' | 'text_to_image') => {
    const prompt = aiPrompt.trim();
    if (prompt.length < 3) {
      setNotice(t('Enter at least 3 characters describing the image or background.', 'اكتب وصفاً من 3 أحرف على الأقل للصورة أو الخلفية.'));
      return;
    }
    if (credits != null && credits <= 0) {
      setNotice(t('Not enough AI credits.', 'رصيد الذكاء غير كافٍ.'));
      return;
    }
    const target = mode === 'replace_bg' ? resolveBgRemoveTarget() : null;
    if (mode === 'replace_bg' && !target?.originalSrc) {
      setNotice(t('Select or upload a product image first to replace its background.', 'اختر أو ارفع صورة منتج أولاً لاستبدال خلفيتها.'));
      return;
    }
    setAiBusy(true);
    setNotice(
      mode === 'replace_bg'
        ? t('Replacing background with AI…', 'جارٍ استبدال الخلفية بالذكاء…')
        : t('Generating AI image…', 'جارٍ توليد الصورة بالذكاء…'),
    );
    try {
      let productB64: string | undefined;
      let productMime: string | undefined;
      if (mode === 'replace_bg' && target?.originalSrc) {
        const res = await fetch(target.originalSrc);
        const blob = await res.blob();
        productB64 = await readBlobBase64(blob);
        productMime = blob.type || 'image/png';
      }
      const generated = await generateStudioImage(
        {
          prompt,
          action_type: mode,
          product_image_base64: productB64,
          product_image_mime: productMime,
        },
        store.id,
      );
      const next = generated.image?.url || generated.image?.preview_data_url;
      if (!generated.ok || !next) {
        throw new Error(generated.message || t('AI generation failed.', 'فشل التوليد بالذكاء.'));
      }
      if (mode === 'replace_bg' && target?.layer) {
        updateActivePage((pg) => ({
          ...pg,
          layers: pg.layers.map((l) =>
            l.id === target.layer!.id
              ? { ...l, originalImageUrl: l.originalImageUrl || l.imageUrl, imageUrl: next }
              : l,
          ),
        }));
      } else if (mode === 'replace_bg') {
        updateActivePage((pg) => ({
          ...pg,
          originalImageUrl: pg.originalImageUrl || pg.imageUrl,
          imageUrl: next,
        }));
      } else {
        addImageLayer(next, prompt.slice(0, 28));
      }
      onRefreshQuota?.();
      setNotice(
        mode === 'replace_bg'
          ? t('Background replaced via AI.', 'تم استبدال الخلفية بالذكاء.')
          : t('AI image added to canvas.', 'تمت إضافة الصورة المولدة إلى اللوحة.'),
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : t('AI studio is not connected.', 'استوديو الذكاء غير متصل.'));
    } finally {
      setAiBusy(false);
    }
  };

  const restoreOriginalImage = () => {
    if (selectedLayer?.originalImageUrl) {
      updateSelectedLayer({ imageUrl: selectedLayer.originalImageUrl });
      setNotice(t('Original layer image restored.', 'تمت استعادة صورة الطبقة الأصلية.'));
      return;
    }
    if (activePage.originalImageUrl) {
      updateActivePage((pg) => ({ ...pg, imageUrl: pg.originalImageUrl || pg.imageUrl }));
      setNotice(t('Original image restored.', 'تمت استعادة الصورة الأصلية.'));
      return;
    }
    setNotice(t('No original image to restore.', 'لا توجد صورة أصلية لاستعادتها.'));
  };

  const addShapeLayer = (shapeKind: ElementShapeKind) => {
    const id = `el-${Date.now()}`;
    updateActivePage((pg) => ({
      ...pg,
      layers: [
        ...pg.layers,
        {
          id,
          type: 'element',
          shapeKind,
          text: '',
          x: Math.round(width / 2),
          y: Math.round(height / 2),
          width: 160,
          height: 160,
          fontSize: 48,
          fontColor: color,
          textAlign: 'center',
          opacity: 1,
        },
      ],
    }));
    setSelectedLayerId(id);
  };

  const addTextLayer = (variant: 'heading' | 'subheading' | 'body') => {
    const id = `txt-${Date.now()}`;
    const preset =
      variant === 'heading'
        ? { text: t('Add a heading', 'أضف عنواناً'), fs: 64, bold: true, y: Math.round(height * 0.28) }
        : variant === 'subheading'
          ? { text: t('Add a subheading', 'أضف عنواناً فرعياً'), fs: 38, bold: true, y: Math.round(height * 0.45) }
          : { text: t('Add body text', 'أضف نصاً تفصيلياً'), fs: 26, bold: false, y: Math.round(height * 0.6) };
    updateActivePage((pg) => ({
      ...pg,
      layers: [
        ...pg.layers,
        {
          id,
          type: 'text',
          text: preset.text,
          x: Math.round(width / 2),
          y: preset.y,
          width: Math.round(width * 0.78),
          height: Math.round(preset.fs * 2.1),
          fontSize: preset.fs,
          fontColor: color,
          fontFamily: font.family,
          isBold: preset.bold,
          textAlign: align,
          letterSpacing,
          lineHeight,
          opacity: 1,
        },
      ],
    }));
    setSelectedLayerId(id);
    setTab('font');
    setShowToolsBar(true);
    setToolbarPanelOpen(true);
  };

  const makeQr = async () => {
    if (!storeUrl) {
      setNotice(t('No store domain yet.', 'لا يوجد نطاق للمتجر بعد.'));
      return;
    }
    try {
      const QRCode = (await import('qrcode')).default;
      const dataUrl = await QRCode.toDataURL(storeUrl, { width: 512, margin: 1 });
      addImageLayer(dataUrl, t('Store QR', 'رمز المتجر'));
    } catch {
      setNotice(t('QR code failed.', 'فشل إنشاء رمز الاستجابة السريعة.'));
    }
  };

  const applyTextFormat = (patch: Partial<SouqDesignLayer>, stateFn: () => void, record = true) => {
    stateFn();
    if (
      selectedLayer &&
      ((!selectedLayer.imageUrl && selectedLayer.type !== 'shape') || Boolean(selectedLayer.shapeKind))
    ) {
      updateSelectedLayer(patch, record);
    } else if (selectedLayer && selectedLayer.type === 'shape' && patch.fontColor && !selectedLayer.imageUrl) {
      updateSelectedLayer({ bgColor: patch.fontColor }, record);
    } else if (record) {
      pushHistory();
    }
  };

  const toggleListFormat = () => {
    const toggleBullets = (str: string) => {
      const lines = str.split('\n');
      const allBulleted = lines.every((line) => line.trim().startsWith('• '));
      return lines
        .map((line) => (allBulleted ? line.replace(/^\s*•\s*/, '') : `• ${line.trim()}`))
        .join('\n');
    };
    if (selectedLayer && !selectedLayer.imageUrl && !selectedLayer.shapeKind) {
      updateSelectedLayer({ text: toggleBullets(selectedLayer.text) });
    } else {
      updateActivePage((pg) => ({ ...pg, headline: toggleBullets(pg.headline) }));
    }
  };

  const toggleCaseFormat = () => {
    const flip = (str: string) => (str === str.toUpperCase() ? str.toLowerCase() : str.toUpperCase());
    if (selectedLayer && !selectedLayer.imageUrl && !selectedLayer.shapeKind) {
      updateSelectedLayer({ text: flip(selectedLayer.text) });
    } else {
      updateActivePage((pg) => ({ ...pg, headline: flip(pg.headline) }));
    }
  };

  const reorderSelectedLayer = (dir: 'front' | 'back' | 'forward' | 'backward') => {
    if (!selectedLayerId) return;
    updateActivePage((pg) => {
      const idx = pg.layers.findIndex((l) => l.id === selectedLayerId);
      if (idx < 0) return pg;
      const copy = [...pg.layers];
      const [item] = copy.splice(idx, 1);
      if (dir === 'front') copy.push(item);
      else if (dir === 'back') copy.unshift(item);
      else if (dir === 'forward') copy.splice(Math.min(copy.length, idx + 1), 0, item);
      else copy.splice(Math.max(0, idx - 1), 0, item);
      return { ...pg, layers: copy };
    });
  };

  const alignSelectedLayer = (pos: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
    if (!selectedLayer) {
      if (pos === 'left') setAlign('left');
      else if (pos === 'right') setAlign('right');
      else if (pos === 'centerH') setAlign('center');
      pushHistory();
      return;
    }
    const halfW = Math.round(selectedLayer.width / 2);
    const halfH = Math.round(selectedLayer.height / 2);
    if (pos === 'left') updateSelectedLayer({ x: halfW + 24 });
    else if (pos === 'centerH') updateSelectedLayer({ x: Math.round(width / 2) });
    else if (pos === 'right') updateSelectedLayer({ x: width - halfW - 24 });
    else if (pos === 'top') updateSelectedLayer({ y: halfH + 24 });
    else if (pos === 'centerV') updateSelectedLayer({ y: Math.round(height / 2) });
    else if (pos === 'bottom') updateSelectedLayer({ y: height - halfH - 24 });
  };

  const duplicateSelectedLayer = () => {
    if (!selectedLayer) return;
    const id = `copy-${Date.now()}`;
    updateActivePage((pg) => ({
      ...pg,
      layers: [...pg.layers, { ...selectedLayer, id, x: selectedLayer.x + 28, y: selectedLayer.y + 28, fromPptx: false }],
    }));
    setSelectedLayerId(id);
  };

  const deleteSelectedLayer = () => {
    if (!selectedLayerId) return;
    updateActivePage((pg) => ({ ...pg, layers: pg.layers.filter((l) => l.id !== selectedLayerId) }));
    setSelectedLayerId(null);
  };
  deleteSelectedRef.current = deleteSelectedLayer;

  const movePage = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      pushHistory(copy);
      return copy;
    });
    setActivePageIndex(nextIdx);
  };

  const duplicatePage = (idx: number) => {
    const src = pages[idx];
    if (!src) return;
    const clone: SouqDesignPageState = {
      ...src,
      id: makePageId(),
      layers: src.layers.map((l) => ({ ...l, id: `${l.id}-c${Date.now()}` })),
    };
    setPages((prev) => {
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      pushHistory(copy);
      return copy;
    });
    setActivePageIndex(idx + 1);
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => {
      const copy = prev.filter((_, i) => i !== idx);
      pushHistory(copy);
      return copy;
    });
    setActivePageIndex(Math.max(0, idx - 1));
  };

  const addBlankPage = () => {
    const nextPage: SouqDesignPageState = {
      id: makePageId(),
      title,
      headline: t('New page headline', 'عنوان الصفحة الجديدة'),
      subline: '',
      imageUrl: '',
      originalImageUrl: '',
      gradient: activePage.gradient,
      layers: [],
      overlayText: true,
      showPptxLayers: false,
      hidden: false,
      locked: false,
    };
    setPages((prev) => {
      const copy = [...prev, nextPage];
      pushHistory(copy);
      return copy;
    });
    setActivePageIndex(pages.length);
  };

  const addBrandColor = () => {
    if (!/^#[0-9a-fA-F]{3,8}$/.test(newBrandHex.trim())) return;
    const next = Array.from(new Set([newBrandHex.trim(), ...brandColors])).slice(0, 12);
    setBrandColors(next);
    try {
      localStorage.setItem(`souqdesign:brand-colors:${store.id}`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    setHistory([serializeState(initialPages)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const compact = el.clientWidth < 640;
      const padX = compact ? 24 : el.clientWidth < 960 ? 44 : 64;
      const padY = compact ? 110 : el.clientHeight < 620 ? 120 : 152;
      const availW = Math.max(150, el.clientWidth - padX);
      const availH = Math.max(180, el.clientHeight - padY);
      const byW = availW;
      const byH = availH * (width / Math.max(height, 1));
      const isLandscape = width > height;
      const maxCap = compact
        ? availW
        : isLandscape
          ? Math.min(780, el.clientWidth - padX)
          : el.clientWidth >= 1150
            ? 560
            : 480;
      setFitW(Math.max(150, Math.min(byW, byH, maxCap)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [width, height, drawerOpen, toolbarPanelOpen]);

  const railItems = [
    { key: 'layers' as const, icon: Layers, en: 'Layers', arText: 'الطبقات' },
    { key: 'elements' as const, icon: Shapes, en: 'Elements', arText: 'العناصر' },
    { key: 'text' as const, icon: Type, en: 'Text', arText: 'النص' },
    { key: 'brand' as const, icon: Palette, en: 'Brand', arText: 'الهوية' },
    { key: 'uploads' as const, icon: CloudUpload, en: 'Uploads', arText: 'الرفع' },
    { key: 'tools' as const, icon: SlidersHorizontal, en: 'Tools', arText: 'الأدوات' },
    { key: 'projects' as const, icon: FolderOpen, en: 'Projects', arText: 'المشاريع' },
  ];

  return (
    <div className="editor">
      <input
        ref={importJsonRef}
        type="file"
        hidden
        accept={SUPPORTED_IMPORT_ACCEPT}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImportFile(f);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={replaceImgRef}
        type="file"
        hidden
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onReplaceSelectedImage(f);
          e.currentTarget.value = '';
        }}
      />

      {/* Gradient Topbar — 3-zone layout prevents left/right clipping across all widths */}
      <header className="sd-ed-topbar">
        <div className="sd-et-left">
          <button type="button" className="sd-et-btn" onClick={() => void leaveToHome()} disabled={saving}>
            <ChevronLeft /> <span>{t('Home', 'الرئيسية')}</span>
          </button>

          <div className="sd-menu-wrap">
            <button
              type="button"
              className="sd-et-btn"
              onClick={() => {
                setFileOpen((v) => !v);
                setDownloadOpen(false);
              }}
            >
              {t('File', 'ملف')}
            </button>
            {fileOpen && (
              <div className="sd-dropdown sd-dropdown-start" style={{ minWidth: 204 }}>
                <button type="button" onClick={() => { setFileOpen(false); void persist(); }}>
                  {t('Save to store', 'حفظ للمتجر')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFileOpen(false);
                    setImportModalTab('local');
                    setImportModalOpen(true);
                  }}
                >
                  {t('Import (Device / Drive / URL)', 'استيراد (جهاز / درايف / رابط)')}
                </button>
                <button type="button" onClick={() => void exportCanvas('pptx')}>
                  {t('Export PowerPoint (.pptx)', 'تصدير عرض تقديمي')}
                </button>
                <button type="button" onClick={() => void exportCanvas('psd')}>
                  {t('Export Photoshop (.psd)', 'تصدير ملف فوتوشوب')}
                </button>
                <button type="button" onClick={() => void exportCanvas('json')}>
                  {t('Export JSON', 'تصدير ملف التصميم')}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sd-et-btn"
            onClick={() => {
              setImportModalTab('local');
              setImportModalOpen(true);
            }}
          >
            <Upload /> <span className="sd-et-lbl">{t('Import', 'استيراد')}</span>
          </button>

          <button
            type="button"
            className="sd-et-btn"
            onClick={() => {
              setDraftW(width);
              setDraftH(height);
              setResizeOpen((v) => !v);
            }}
          >
            <Maximize2 /> <span className="sd-et-lbl">{t('Resize', 'تغيير الحجم')}</span>
          </button>

          <button
            type="button"
            className={showToolsBar ? 'sd-et-btn active' : 'sd-et-btn'}
            onClick={() => {
              setShowToolsBar((v) => {
                const next = !v;
                if (!next) setToolbarPanelOpen(false);
                return next;
              });
            }}
          >
            <Pen /> <span className="sd-et-lbl">{t('Editing', 'التحرير')}</span> <ChevronDown />
          </button>

          <button
            type="button"
            className="sd-et-saved"
            onClick={() => void persist()}
            disabled={saving}
            title={t('Save to store', 'حفظ للمتجر')}
          >
            <Cloud />{' '}
            <span className="sd-et-saved-lbl">
              {saving ? t('Saving…', 'جارٍ الحفظ…') : dirty ? t('Unsaved', 'غير محفوظ') : t('Saved', 'تم الحفظ')}
            </span>
          </button>
        </div>

        <div className="sd-et-center">
          <input
            className="et-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            onBlur={() => pushHistory()}
            aria-label={t('Design title', 'عنوان التصميم')}
          />
        </div>

        <div className="sd-et-right">
          <button
            type="button"
            className="sd-et-icon"
            aria-label={t('Undo', 'تراجع')}
            disabled={history.length < 2}
            onClick={() => {
              const prev = history[history.length - 2];
              if (!prev) return;
              setFuture((f) => [history[history.length - 1], ...f]);
              setHistory((h) => h.slice(0, -1));
              restoreHistory(prev);
            }}
          >
            <Undo2 />
          </button>
          <button
            type="button"
            className="sd-et-icon"
            aria-label={t('Redo', 'إعادة')}
            disabled={future.length === 0}
            onClick={() => {
              const next = future[0];
              if (!next) return;
              setFuture((f) => f.slice(1));
              setHistory((h) => [...h, next]);
              restoreHistory(next);
            }}
          >
            <Redo2 />
          </button>

          <span className="sd-pill sd-pill-credits-light">
            <Crown /> <span>{credits == null ? '—' : credits}</span>
            <span className="sd-credits-lbl"> {t('AI credits', 'رصيد ذكاء')}</span>
          </span>
          <span className="sd-avatar sd-avatar-light">{(storeName || 'S').slice(0, 1).toUpperCase()}</span>

          <button type="button" className="sd-pill sd-pill-white sd-et-share" onClick={() => setShareOpen((v) => !v)}>
            <Share2 /> <span className="sd-btn-lbl">{t('Share', 'مشاركة')}</span>
          </button>

          <div className="sd-menu-wrap">
            <button
              type="button"
              className="sd-pill sd-pill-dark sd-et-download"
              onClick={() => {
                setDownloadOpen((v) => !v);
                setFileOpen(false);
              }}
            >
              <Download /> <span className="sd-btn-lbl">{t('Download', 'تنزيل')}</span>
            </button>
            {downloadOpen && (
              <div className="sd-dropdown" style={{ minWidth: 176 }}>
                <button type="button" onClick={() => void exportCanvas('png')}>
                  {t('PNG (High Quality)', 'صورة عالية الدقة')}
                </button>
                <button type="button" onClick={() => void exportCanvas('jpg')}>
                  {t('JPG (Compact)', 'صورة مضغوطة')}
                </button>
                <button type="button" onClick={() => void exportCanvas('webp')}>
                  {t('WebP (Fast Web)', 'صورة ويب سريعة')}
                </button>
                <button type="button" onClick={() => void exportCanvas('pdf')}>
                  {t('PDF (Print Ready)', 'مستند قابل للطباعة')}
                </button>
                <button type="button" onClick={() => void exportCanvas('pptx')}>
                  {t('PPTX (PowerPoint)', 'عرض تقديمي')}
                </button>
                <button type="button" onClick={() => void exportCanvas('psd')}>
                  {t('PSD (Photoshop)', 'ملف فوتوشوب')}
                </button>
                <button type="button" onClick={() => void exportCanvas('webm')}>
                  {t('WebM (Video)', 'فيديو متحرك')}
                </button>
                <button type="button" onClick={() => void exportCanvas('json')}>
                  {t('JSON (Design File)', 'ملف التصميم')}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {resizeOpen && (
        <div className="sd-resize-bar">
          <label>
            {t('Width', 'العرض')}
            <input
              className="sd-field-input"
              type="number"
              min={320}
              value={draftW}
              onChange={(e) => setDraftW(Number(e.target.value) || width)}
            />
          </label>
          <label>
            {t('Height', 'الارتفاع')}
            <input
              className="sd-field-input"
              type="number"
              min={320}
              value={draftH}
              onChange={(e) => setDraftH(Number(e.target.value) || height)}
            />
          </label>
          <button
            type="button"
            className="sd-pill sd-pill-primary"
            onClick={() => {
              if (draftW > 0 && draftH > 0) {
                setWidth(draftW);
                setHeight(draftH);
                pushHistory();
              }
              setResizeOpen(false);
            }}
          >
            {t('Apply', 'تطبيق')}
          </button>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SIZE_PRESETS.slice(0, 6).map((p) => (
              <button
                type="button"
                key={p.id}
                className={width === p.width && height === p.height ? 'sd-size-pill active' : 'sd-size-pill'}
                onClick={() => {
                  setDraftW(p.width);
                  setDraftH(p.height);
                  setWidth(p.width);
                  setHeight(p.height);
                  pushHistory();
                  setResizeOpen(false);
                }}
              >
                {ar ? p.ar : p.en} ({p.width}×{p.height})
              </button>
            ))}
          </div>
        </div>
      )}

      {shareOpen && (
        <aside className="sd-share-panel">
          <div className="sd-share-head">
            <strong>{t('Share design', 'مشاركة التصميم')}</strong>
            <button type="button" aria-label={t('Close', 'إغلاق')} onClick={() => setShareOpen(false)}>
              <X />
            </button>
          </div>
          <label className="sd-share-field">
            {t('People with access', 'الأشخاص الذين لديهم وصول')}
            <input className="sd-field-input" placeholder={t('Email address', 'البريد الإلكتروني')} />
          </label>
          <label className="sd-share-field">
            {t('Access level', 'مستوى الوصول')}
            <select className="sd-select" defaultValue="edit">
              <option value="edit">{t('Can edit', 'يمكنه التحرير')}</option>
              <option value="view">{t('Can view', 'يمكنه العرض')}</option>
            </select>
          </label>
          <button
            type="button"
            className="sd-pill sd-pill-primary sd-pill-wide"
            onClick={() => {
              if (!storeUrl) {
                setNotice(t('No store domain yet.', 'لا يوجد نطاق للمتجر بعد.'));
                return;
              }
              void navigator.clipboard.writeText(storeUrl);
              setNotice(t('Store link copied. Publishing stays manual.', 'تم نسخ رابط المتجر. النشر يدوي.'));
            }}
          >
            {t('Copy link', 'نسخ الرابط')}
          </button>
          <div className="sd-share-social">
            {(
              [
                ['Instagram', 'إنستغرام'],
                ['Facebook', 'فيسبوك'],
                ['YouTube', 'يوتيوب'],
                ['TikTok', 'تيك توك'],
                ['WhatsApp', 'واتساب'],
              ] as const
            ).map(([en, arName]) => (
              <button
                type="button"
                key={en}
                onClick={() => {
                  const name = t(en, arName);
                  void exportCanvas('png');
                  void navigator.clipboard.writeText(`${title} — ${storeUrl || storeName}`);
                  setNotice(
                    t(
                      `${name}: design downloaded and caption copied. No auto publish.`,
                      `${name}: تم تنزيل التصميم ونسخ الوصف. بدون نشر تلقائي.`,
                    ),
                  );
                }}
              >
                {t(en, arName)}
              </button>
            ))}
          </div>
          <p className="sd-share-note">
            {t(
              'More ways to publish: Present, Embed, Website, Send to phone.',
              'طرق نشر أخرى: عرض، تضمين، موقع، إرسال للهاتف.',
            )}
          </p>
        </aside>
      )}

      <div className="sd-ed-body">
        {/* Left Icon Rail */}
        <nav className="sd-ed-rail" aria-label={t('Editor panels', 'لوحات المحرر')}>
          {railItems.map((item) => (
            <button
              type="button"
              key={item.key}
              className={drawerOpen && panel === item.key ? 'sd-rail-item active' : 'sd-rail-item'}
              onClick={() => {
                if (drawerOpen && panel === item.key) setDrawerOpen(false);
                else {
                  setPanel(item.key);
                  setDrawerOpen(true);
                }
              }}
            >
              <item.icon />
              <span>{t(item.en, item.arText)}</span>
            </button>
          ))}
        </nav>

        {/* Collapsible Left Drawer (overlay backdrop on mobile/tablet) */}
        {drawerOpen && (
          <div
            className="sd-drawer-backdrop"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
        )}
        {drawerOpen && (
          <aside className="sd-ed-drawer">
            <div className="sd-drawer-head">
              <h3>
                {railItems.find((r) => r.key === panel)
                  ? t(
                      railItems.find((r) => r.key === panel)!.en,
                      railItems.find((r) => r.key === panel)!.arText,
                    )
                  : t('Elements', 'العناصر')}
              </h3>
              <button
                type="button"
                className="sd-drawer-close"
                aria-label={t('Close panel', 'إغلاق اللوحة')}
                onClick={() => setDrawerOpen(false)}
              >
                <X />
              </button>
            </div>

            <div className="sd-drawer-scroll">
              {panel === 'layers' && (
                <>
                  <div className="sd-drawer-subhead" style={{ marginTop: 0 }}>
                    {t('All Layers', 'كل الطبقات')} <span>{activePage.layers.length}</span>
                  </div>
                  <p className="sd-drawer-hint">
                    {t(
                      'Select any text, icon, shape, or background photo to edit, replace, hide, lock, or reorder.',
                      'اختر أي نص أو أيقونة أو شكل أو صورة خلفية لتحريرها أو استبدالها أو إخفائها أو إعادة ترتيبها.',
                    )}
                  </p>
                  {activePage.layers.length === 0 ? (
                    <p className="sd-empty">{t('No layers on this page yet.', 'لا توجد طبقات في هذه الصفحة بعد.')}</p>
                  ) : (
                    <div className="sd-layers-list">
                      {[...activePage.layers].reverse().map((layer, revIdx) => {
                        const isText = !layer.imageUrl && !layer.shapeKind && layer.type !== 'shape';
                        const isSelected = selectedLayerId === layer.id;
                        const label = isText
                          ? layer.text.replace(/\s+/g, ' ').slice(0, 34)
                          : layer.type === 'shape'
                            ? t('Vector Shape', 'شكل متجه')
                            : layer.shapeKind
                              ? t(`Icon · ${layer.shapeKind}`, `أيقونة · ${layer.shapeKind}`)
                              : layer.id.startsWith('bg-') || (layer.width >= width * 0.96 && layer.height >= height * 0.96)
                                ? t('Background Image', 'صورة الخلفية')
                                : layer.text || t(`Image #${activePage.layers.length - revIdx}`, `صورة #${activePage.layers.length - revIdx}`);
                        return (
                          <div
                            key={layer.id}
                            className={`sd-layer-row${isSelected ? ' active' : ''}${layer.hidden ? ' is-hidden' : ''}`}
                            onClick={() => {
                              setSelectedLayerId(layer.id);
                              setShowToolsBar(true);
                            }}
                          >
                            <span className="sd-layer-thumb">
                              {layer.imageUrl ? (
                                <img src={layer.imageUrl} alt="" />
                              ) : isText ? (
                                <Type />
                              ) : (
                                <Shapes />
                              )}
                            </span>
                            <span className="sd-layer-label" dir="auto" title={label}>
                              {label}
                            </span>
                            <div className="sd-layer-btns" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                aria-label={layer.hidden ? t('Show', 'إظهار') : t('Hide', 'إخفاء')}
                                onClick={() =>
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.map((l) =>
                                      l.id === layer.id ? { ...l, hidden: !l.hidden } : l,
                                    ),
                                  }))
                                }
                              >
                                {layer.hidden ? <EyeOff /> : <Eye />}
                              </button>
                              <button
                                type="button"
                                aria-label={layer.locked ? t('Unlock', 'فتح القفل') : t('Lock', 'قفل')}
                                onClick={() =>
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.map((l) =>
                                      l.id === layer.id ? { ...l, locked: !l.locked } : l,
                                    ),
                                  }))
                                }
                              >
                                {layer.locked ? <Lock /> : <Unlock />}
                              </button>
                              <button
                                type="button"
                                aria-label={t('Delete', 'حذف')}
                                onClick={() => {
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.filter((l) => l.id !== layer.id),
                                  }));
                                  if (selectedLayerId === layer.id) setSelectedLayerId(null);
                                }}
                              >
                                <Trash2 />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {panel === 'elements' && (
                <>
                  <div className="sd-drawer-subhead" style={{ marginTop: 0 }}>
                    {t('Shapes', 'الأشكال')} <span>{SHAPE_ITEMS.length}</span>
                  </div>
                  <div className="sd-element-grid">
                    {SHAPE_ITEMS.map(({ kind: shapeKind, icon: Icon, en, ar: arLbl }) => (
                      <button
                        type="button"
                        key={shapeKind}
                        onClick={() => addShapeLayer(shapeKind)}
                        title={t(en, arLbl)}
                        aria-label={t(en, arLbl)}
                      >
                        <Icon />
                      </button>
                    ))}
                  </div>

                  <div className="sd-drawer-subhead" style={{ marginTop: 14 }}>
                    {t('Icons', 'الأيقونات')} <span>{ICON_ITEMS.length}</span>
                  </div>
                  <div className="sd-element-grid">
                    {ICON_ITEMS.map(({ kind: iconKind, icon: Icon, en, ar: arLbl }) => (
                      <button
                        type="button"
                        key={iconKind}
                        onClick={() => addShapeLayer(iconKind)}
                        title={t(en, arLbl)}
                        aria-label={t(en, arLbl)}
                      >
                        <Icon />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => void makeQr()}
                      title={t('Store QR code', 'رمز استجابة سريعة للمتجر')}
                      aria-label={t('QR code', 'رمز استجابة سريعة')}
                    >
                      <QrCode />
                    </button>
                  </div>
                  <p className="sd-drawer-hint" style={{ marginTop: 12 }}>
                    {t(
                      'Click any shape or icon to insert, then drag, resize corners, or recolor.',
                      'انقر على أي شكل أو أيقونة للإضافة ثم اسحب أو غيّر الحجم واللون.',
                    )}
                  </p>
                </>
              )}

              {panel === 'text' && (
                <>
                  <button
                    type="button"
                    className="sd-pill sd-pill-primary sd-pill-wide"
                    onClick={() => addTextLayer('heading')}
                  >
                    {t('Add heading', 'إضافة عنوان')}
                  </button>
                  <button
                    type="button"
                    className="sd-pill sd-pill-soft sd-pill-wide"
                    onClick={() => addTextLayer('subheading')}
                  >
                    {t('Add subheading', 'إضافة عنوان فرعي')}
                  </button>
                  <button
                    type="button"
                    className="sd-pill sd-pill-soft sd-pill-wide"
                    onClick={() => addTextLayer('body')}
                  >
                    {t('Add body text', 'إضافة نص فقرة')}
                  </button>
                  {hasPptxLayers && (
                    <button
                      type="button"
                      className="sd-pill sd-pill-credits sd-pill-wide"
                      onClick={() =>
                        updateActivePage((pg) => ({ ...pg, showPptxLayers: !pg.showPptxLayers }))
                      }
                    >
                      <Layers />{' '}
                      {activePage.showPptxLayers
                        ? t('Show flat preview', 'عرض المعاينة الثابتة')
                        : t('Edit PPTX layers', 'تحرير طبقات القالب')}
                    </button>
                  )}
                </>
              )}

              {panel === 'brand' && (
                <>
                  {storeLogo && (
                    <button
                      type="button"
                      className="sd-tool-row"
                      onClick={() => addImageLayer(storeLogo, storeName)}
                    >
                      <img
                        src={storeLogo}
                        alt=""
                        style={{ width: 28, height: 28, objectFit: 'contain', borderRadius: 6 }}
                      />
                      <span>{t('Insert store logo', 'إدراج شعار المتجر')}</span>
                    </button>
                  )}
                  <div className="sd-drawer-subhead">{t('Brand colors', 'ألوان الهوية')}</div>
                  <div className="sd-swatch-row" style={{ marginBottom: 10 }}>
                    {brandColors.map((c) => (
                      <button
                        type="button"
                        key={c}
                        className="sd-swatch"
                        style={{ background: c }}
                        onClick={() => applyTextFormat({ fontColor: c }, () => setColor(c))}
                        aria-label={c}
                      />
                    ))}
                  </div>
                  <div className="sd-hex-row" style={{ marginBottom: 12 }}>
                    <input type="color" value={newBrandHex} onChange={(e) => setNewBrandHex(e.target.value)} />
                    <button type="button" className="sd-pill sd-pill-soft" onClick={addBrandColor}>
                      <Plus /> {t('Add color', 'إضافة لون')}
                    </button>
                  </div>
                  <div className="sd-drawer-subhead">{t('Brand fonts', 'خطوط الهوية')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {FONTS.filter((f) => ['Alexandria', 'Cairo', 'Tajawal', 'Montserrat', 'Poppins'].includes(f.name)).map((f) => (
                      <button
                        type="button"
                        key={f.name}
                        className={
                          font.name === f.name
                            ? 'sd-font-option sd-custom-font active'
                            : 'sd-font-option sd-custom-font'
                        }
                        style={{ '--sd-font-face': f.family } as React.CSSProperties}
                        onClick={() => applyTextFormat({ fontFamily: f.family }, () => setFont(f))}
                      >
                        {f.arabic ? 'سوق ديزاين' : 'SouqDesign'} · {f.name}
                      </button>
                    ))}
                  </div>
                  <p className="sd-drawer-hint">
                    {t(
                      'Brand colors, fonts and logo are isolated to this store.',
                      'ألوان وخطوط وشعار العلامة معزولة لهذا المتجر فقط.',
                    )}
                  </p>
                </>
              )}

              {panel === 'uploads' && (
                <>
                  <button
                    type="button"
                    className="sd-pill sd-pill-grad"
                    style={{ width: '100%', marginBottom: 12 }}
                    onClick={() => {
                      setImportModalTab('local');
                      setImportModalOpen(true);
                    }}
                  >
                    <Upload /> {t('Import Design File', 'استيراد ملف تصميم')}
                  </button>
                  <label className="sd-drop-zone">
                    <CloudUpload />
                    <span>{t('Upload image or video', 'رفع صورة أو فيديو')}</span>
                    <input
                      type="file"
                      hidden
                      accept="image/*,video/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void onUpload(f);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {uploadedUrls.length > 0 && (
                    <div className="sd-panel-grid" style={{ marginTop: 12 }}>
                      {uploadedUrls.map((url) => (
                        <button
                          type="button"
                          key={url}
                          className="sd-mini-tpl"
                          onClick={() => addImageLayer(url, t('Uploaded image', 'صورة مرفوعة'))}
                        >
                          <div className="sd-mini-tpl-art">
                            <img src={url} alt="" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {panel === 'tools' && (
                <>
                  <button
                    type="button"
                    className="sd-tool-row"
                    onClick={() => {
                      setTab('image');
                      setShowToolsBar(true);
                      setToolbarPanelOpen(true);
                    }}
                  >
                    <Wand2 /> {t('BG Remove & Image Edit', 'إزالة الخلفية وتحرير الصورة')}
                  </button>
                  <button
                    type="button"
                    className="sd-tool-row"
                    onClick={() => replaceImgRef.current?.click()}
                  >
                    <ImagePlus /> {t('Replace selected image', 'استبدال الصورة المحددة')}
                  </button>
                  <button type="button" className="sd-tool-row" onClick={() => void makeQr()}>
                    <QrCode /> {t('QR code', 'رمز استجابة سريعة')}
                  </button>
                  <button
                    type="button"
                    className="sd-tool-row"
                    onClick={() => {
                      setTab('animate');
                      setShowToolsBar(true);
                      setToolbarPanelOpen(true);
                    }}
                  >
                    <Play /> {t('Animate', 'تحريك')}
                  </button>
                  {hasPptxLayers && (
                    <button
                      type="button"
                      className="sd-tool-row"
                      onClick={() =>
                        updateActivePage((pg) => ({ ...pg, showPptxLayers: !pg.showPptxLayers }))
                      }
                    >
                      <Layers />{' '}
                      {activePage.showPptxLayers
                        ? t('Show flat preview', 'عرض المعاينة الثابتة')
                        : t('Edit PPTX layers', 'تحرير طبقات القالب')}
                    </button>
                  )}

                  {/* BG Remove Box */}
                  <div className="sd-bg-box" style={{ marginTop: 10 }}>
                    <strong>
                      <Wand2 /> {t('Background remove', 'إزالة الخلفية')}
                    </strong>
                    <p>
                      {t(
                        'Preview removes outer background locally (0 credits). Apply AI uses real store AI credits; restore original anytime.',
                        'المعاينة تزيل الخلفية الخارجية محلياً (بدون رصيد). التطبيق بالذكاء يستخدم رصيد المتجر مع إمكانية استعادة الأصل.',
                      )}
                    </p>
                    <label className="sd-slider-row">
                      <span>{t('Tolerance', 'الحساسية')}</span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={tolerance}
                        onChange={(e) => setTolerance(Number(e.target.value))}
                      />
                      <output>{tolerance}</output>
                    </label>
                    <div className="sd-bg-actions">
                      <button
                        type="button"
                        className="sd-pill sd-pill-primary"
                        disabled={aiBusy}
                        onClick={() => void previewBgRemove()}
                      >
                        {t('Preview (0)', 'معاينة (0)')}
                      </button>
                      <button
                        type="button"
                        className="sd-pill sd-pill-credits"
                        disabled={aiBusy}
                        onClick={() => void applyBgRemove()}
                      >
                        {t('Apply AI', 'تطبيق بالذكاء')}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="sd-pill sd-pill-soft sd-pill-wide"
                      style={{ marginTop: 8, marginBottom: 0, height: 32 }}
                      onClick={restoreOriginalImage}
                    >
                      {t('Restore original', 'استعادة الصورة الأصلية')}
                    </button>
                  </div>

                  {/* AI Image & Replace Background Box (real /api/ai-studio/generate) */}
                  <div className="sd-bg-box" style={{ marginTop: 10, background: '#eff6ff', borderColor: '#bfdbfe' }}>
                    <strong style={{ color: '#1d4ed8' }}>
                      <Sparkles /> {t('AI Studio Tools', 'أدوات الذكاء الاصطناعي')}
                    </strong>
                    <input
                      className="sd-field-input"
                      style={{ marginTop: 8, marginBottom: 8 }}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={t('Describe scene or new background…', 'صف المشهد أو الخلفية الجديدة…')}
                    />
                    <div className="sd-bg-actions">
                      <button
                        type="button"
                        className="sd-pill sd-pill-primary"
                        disabled={aiBusy}
                        onClick={() => void runAiSceneTool('replace_bg')}
                      >
                        {t('Replace BG', 'تغيير الخلفية')}
                      </button>
                      <button
                        type="button"
                        className="sd-pill sd-pill-soft"
                        disabled={aiBusy}
                        onClick={() => void runAiSceneTool('text_to_image')}
                      >
                        {t('Generate', 'توليد صورة')}
                      </button>
                    </div>
                  </div>

                  {/* Per-Layer / Page Adjust & Filters */}
                  <div className="sd-drawer-subhead" style={{ marginTop: 14 }}>
                    {selectedLayer
                      ? t('Selected layer adjust', 'ضبط الطبقة المحددة')
                      : t('Page adjust / filters', 'ضبط وفلاتر الصفحة')}
                  </div>
                  {(
                    [
                      [
                        t('Rotation', 'التدوير'),
                        rotationDeg,
                        (v: number) => applyAdjustPatch({ rotation: v }, () => setRotationDeg(v)),
                        -180,
                        180,
                        '°',
                      ],
                      [
                        t('Corner radius', 'استدارة الزوايا'),
                        corner,
                        (v: number) => applyAdjustPatch({ borderRadius: v }, () => setCorner(v)),
                        0,
                        60,
                        'px',
                      ],
                      [
                        t('Transparency', 'الشفافية'),
                        imgOpacity,
                        (v: number) => applyAdjustPatch({ opacity: v / 100 }, () => setImgOpacity(v)),
                        10,
                        100,
                        '%',
                      ],
                      [
                        t('Border', 'الحدود'),
                        borderWidth,
                        (v: number) => applyAdjustPatch({ borderWidth: v }, () => setBorderWidth(v)),
                        0,
                        20,
                        'px',
                      ],
                      [
                        t('Brightness', 'السطوع'),
                        brightness,
                        (v: number) => applyAdjustPatch({ brightness: v }, () => setBrightness(v)),
                        0,
                        200,
                        '%',
                      ],
                      [
                        t('Contrast', 'التباين'),
                        contrast,
                        (v: number) => applyAdjustPatch({ contrast: v }, () => setContrast(v)),
                        0,
                        200,
                        '%',
                      ],
                      [
                        t('Saturation', 'التشبع'),
                        saturation,
                        (v: number) => applyAdjustPatch({ saturation: v }, () => setSaturation(v)),
                        0,
                        200,
                        '%',
                      ],
                      [
                        t('Blur', 'التمويه'),
                        blur,
                        (v: number) => applyAdjustPatch({ blur: v }, () => setBlur(v)),
                        0,
                        20,
                        'px',
                      ],
                    ] as const
                  ).map(([label, value, setter, min, max, unit]) => (
                    <label className="sd-slider-row" key={label}>
                      <span>{label}</span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={value}
                        onChange={(e) => setter(Number(e.target.value))}
                      />
                      <output>
                        {value}
                        {unit}
                      </output>
                    </label>
                  ))}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    <button
                      type="button"
                      className={imageShadow ? 'sd-chip active' : 'sd-chip'}
                      onClick={() => applyAdjustPatch({ dropShadow: !imageShadow }, () => setImageShadow((v) => !v))}
                    >
                      {t('Shadow', 'ظل')}
                    </button>
                    <input
                      type="color"
                      value={borderColor}
                      onChange={(e) => applyAdjustPatch({ borderColor: e.target.value }, () => setBorderColor(e.target.value))}
                      style={{ width: 30, height: 28 }}
                      aria-label={t('Border color', 'لون الحدود')}
                    />
                    <button
                      type="button"
                      className="sd-chip"
                      onClick={() => {
                        setRotationDeg(0);
                        setBrightness(100);
                        setContrast(100);
                        setSaturation(100);
                        setBlur(0);
                        setCorner(0);
                        setImgOpacity(100);
                        setBorderWidth(0);
                        setImageShadow(false);
                        setFlipX(false);
                        setFlipY(false);
                        setImageFit('contain');
                        if (selectedLayer) {
                          updateSelectedLayer({
                            rotation: 0,
                            brightness: 100,
                            contrast: 100,
                            saturation: 100,
                            blur: 0,
                            borderRadius: 0,
                            opacity: 1,
                            borderWidth: 0,
                            dropShadow: false,
                            flipX: false,
                            flipY: false,
                            imageFit: 'contain',
                          });
                        }
                      }}
                    >
                      {t('Reset', 'إعادة')}
                    </button>
                  </div>

                  {/* Layers Inspector for current page */}
                  {activePage.layers.length > 0 && (
                    <>
                      <div className="sd-drawer-subhead">
                        {t('Layers', 'الطبقات')} <span>{activePage.layers.length}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {[...activePage.layers].reverse().map((l, rIdx) => {
                          const label = l.imageUrl
                            ? t('Image', 'صورة')
                            : l.shapeKind
                              ? t('Shape / Icon', 'شكل / أيقونة')
                              : l.type === 'shape'
                                ? t('Background / Shape', 'خلفية / شكل')
                                : l.text?.slice(0, 22) || t('Text', 'نص');
                          return (
                            <div
                              key={l.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '6px 8px',
                                borderRadius: 8,
                                background: selectedLayerId === l.id ? '#f3e8ff' : '#f8fafc',
                                border: selectedLayerId === l.id ? '1px solid #c4b5fd' : '1px solid #e5e7eb',
                                fontSize: 11.5,
                              }}
                            >
                              <button
                                type="button"
                                style={{ flex: 1, textAlign: 'start', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                onClick={() => setSelectedLayerId(l.id)}
                              >
                                {activePage.layers.length - rIdx}. {label}
                              </button>
                              <button
                                type="button"
                                aria-label={t('Hide layer', 'إخفاء الطبقة')}
                                onClick={() =>
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.map((x) => (x.id === l.id ? { ...x, hidden: !x.hidden } : x)),
                                  }))
                                }
                              >
                                {l.hidden ? <EyeOff /> : <Eye />}
                              </button>
                              <button
                                type="button"
                                aria-label={t('Lock layer', 'قفل الطبقة')}
                                onClick={() =>
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.map((x) => (x.id === l.id ? { ...x, locked: !x.locked } : x)),
                                  }))
                                }
                              >
                                {l.locked ? <Unlock /> : <Lock />}
                              </button>
                              <button
                                type="button"
                                aria-label={t('Delete layer', 'حذف الطبقة')}
                                onClick={() => {
                                  updateActivePage((pg) => ({
                                    ...pg,
                                    layers: pg.layers.filter((x) => x.id !== l.id),
                                  }));
                                  if (selectedLayerId === l.id) setSelectedLayerId(null);
                                }}
                              >
                                <Trash2 />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}

              {panel === 'projects' && (
                <>
                  {designs.length === 0 ? (
                    <p className="sd-drawer-hint">{t('No saved designs yet.', 'لا توجد تصاميم محفوظة بعد.')}</p>
                  ) : (
                    designs.map((row) => (
                      <button
                        type="button"
                        key={row.id}
                        className="sd-tool-row"
                        onClick={() => onOpenDesign(row)}
                      >
                        {row.title}
                      </button>
                    ))
                  )}
                </>
              )}
            </div>
          </aside>
        )}

        {/* Center Stage + Sticky Context Bar + Floating Popover + Bottom Footer */}
        <div className="sd-ed-stage">
          {/* Sticky Single-Line Context Formatting Bar — NEVER clipped & NEVER hides template */}
          {showToolsBar && (
            <div className="sd-context-bar" role="toolbar" aria-label={t('Formatting toolbar', 'شريط التنسيق')}>
              <button
                type="button"
                className={toolbarPanelOpen && tab === 'font' ? 'sd-ft sd-ft-font active' : 'sd-ft sd-ft-font'}
                onClick={() => {
                  setTab('font');
                  setToolbarPanelOpen((v) => (tab === 'font' ? !v : true));
                }}
                title={t('Font & typography', 'الخط والتنسيق')}
              >
                <span className="sd-custom-font" style={{ '--sd-font-face': font.family } as React.CSSProperties}>
                  {ar ? font.nameAr : font.name}
                </span>
                <ChevronDown />
              </button>

              <div className="sd-ctx-size" aria-label={t('Font size', 'حجم الخط')}>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(10, size - 2);
                    applyTextFormat({ fontSize: next }, () => setSize(next));
                  }}
                >
                  −
                </button>
                <span>{size}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = size + 2;
                    applyTextFormat({ fontSize: next }, () => setSize(next));
                  }}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className={toolbarPanelOpen && tab === 'color' ? 'sd-ft sd-ft-color active' : 'sd-ft sd-ft-color'}
                onClick={() => {
                  setTab('color');
                  setToolbarPanelOpen((v) => (tab === 'color' ? !v : true));
                }}
                title={t('Text & element color', 'لون النص والعنصر')}
              >
                <span className="sd-color-letter">
                  {ar ? 'أ' : 'A'}
                  <span className="sd-color-bar" style={{ background: color }} />
                </span>
                <span>{t('Color', 'اللون')}</span>
              </button>

              <label className="sd-ctx-swatch" title={t('Quick color picker', 'اختيار لون سريع')}>
                <span style={{ background: color }} />
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#111827'}
                  onChange={(e) => applyTextFormat({ fontColor: e.target.value }, () => setColor(e.target.value))}
                  aria-label={t('Pick color', 'اختر لوناً')}
                />
              </label>

              <span className="sd-ctx-sep" />

              <button
                type="button"
                className={bold ? 'sd-ft sd-ft-sq active' : 'sd-ft sd-ft-sq'}
                title={t('Bold', 'عريض')}
                onClick={() => applyTextFormat({ isBold: !bold }, () => setBold((v) => !v))}
              >
                <strong>B</strong>
              </button>
              <button
                type="button"
                className={italic ? 'sd-ft sd-ft-sq active' : 'sd-ft sd-ft-sq'}
                title={t('Italic', 'مائل')}
                onClick={() => applyTextFormat({ isItalic: !italic }, () => setItalic((v) => !v))}
              >
                <em>I</em>
              </button>
              <button
                type="button"
                className={underline ? 'sd-ft sd-ft-sq active' : 'sd-ft sd-ft-sq'}
                title={t('Underline', 'تسطير')}
                onClick={() => applyTextFormat({ isUnderline: !underline }, () => setUnderline((v) => !v))}
              >
                <u>U</u>
              </button>

              <span className="sd-ctx-sep" />

              <button
                type="button"
                className={toolbarPanelOpen && tab === 'image' ? 'sd-ft active' : 'sd-ft'}
                onClick={() => {
                  setTab('image');
                  setToolbarPanelOpen((v) => (tab === 'image' ? !v : true));
                }}
              >
                <Wand2 /> {t('BG Remove', 'إزالة الخلفية')}
              </button>
              <button
                type="button"
                className={toolbarPanelOpen && tab === 'effects' ? 'sd-ft active' : 'sd-ft'}
                onClick={() => {
                  setTab('effects');
                  setToolbarPanelOpen((v) => (tab === 'effects' ? !v : true));
                }}
              >
                {t('Effects', 'التأثيرات')}
              </button>
              <button
                type="button"
                className={toolbarPanelOpen && tab === 'animate' ? 'sd-ft active' : 'sd-ft'}
                onClick={() => {
                  setTab('animate');
                  setToolbarPanelOpen((v) => (tab === 'animate' ? !v : true));
                }}
              >
                {t('Animate', 'تحريك')}
              </button>
              <button
                type="button"
                className={toolbarPanelOpen && tab === 'position' ? 'sd-ft active' : 'sd-ft'}
                onClick={() => {
                  setTab('position');
                  setToolbarPanelOpen((v) => (tab === 'position' ? !v : true));
                }}
              >
                <Move /> {t('Position', 'الموضع')}
              </button>
            </div>
          )}

          {/* Floating Overlay Popover — opens OVER stage without pushing or hiding template */}
          {showToolsBar && toolbarPanelOpen && (
            <div className="sd-toolbar-panel sd-toolbar-popover">
              <div className="sd-popover-head">
                <strong>
                  {tab === 'font'
                    ? t('Font & Typography', 'الخط والتنسيق')
                    : tab === 'color'
                      ? t('Color Palette', 'لوحة الألوان')
                      : tab === 'effects'
                        ? t('Text Effects', 'تأثيرات النص')
                        : tab === 'animate'
                          ? t('Animation', 'الحركة')
                          : tab === 'position'
                            ? t('Position & Order', 'الموضع والترتيب')
                            : t('Image & BG Remove', 'الصورة وإزالة الخلفية')}
                </strong>
                <button
                  type="button"
                  className="sd-drawer-close"
                  aria-label={t('Close', 'إغلاق')}
                  onClick={() => setToolbarPanelOpen(false)}
                >
                  <X />
                </button>
              </div>
              {tab === 'font' && (
                <div className="sd-font-tools">
                  <div className="sd-font-picker">
                    <input
                      className="sd-field-input"
                      placeholder={t('Search fonts', 'ابحث عن خط')}
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                    />
                    <div className="sd-font-list">
                      {fonts.map((f) => (
                        <button
                          type="button"
                          key={f.name}
                          className={
                            font.name === f.name
                              ? 'sd-font-option sd-custom-font active'
                              : 'sd-font-option sd-custom-font'
                          }
                          style={{ '--sd-font-face': f.family } as React.CSSProperties}
                          onClick={() => applyTextFormat({ fontFamily: f.family }, () => setFont(f))}
                        >
                          <span>{ar ? f.nameAr : f.name}</span>
                          <small className="sd-font-sample">{ar ? 'أب' : 'Aa'}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sd-text-tools">
                    <label className="sd-size-stepper">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(10, size - 2);
                          applyTextFormat({ fontSize: next }, () => setSize(next));
                        }}
                      >
                        −
                      </button>
                      <input
                        className="sd-field-input"
                        type="number"
                        value={size}
                        onChange={(e) => {
                          const next = Math.max(10, Number(e.target.value) || 10);
                          applyTextFormat({ fontSize: next }, () => setSize(next));
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = size + 2;
                          applyTextFormat({ fontSize: next }, () => setSize(next));
                        }}
                      >
                        +
                      </button>
                    </label>
                    <div className="sd-toggle-row">
                      <button
                        type="button"
                        className={bold ? 'active' : ''}
                        onClick={() => applyTextFormat({ isBold: !bold }, () => setBold((v) => !v))}
                      >
                        <strong>B</strong>
                      </button>
                      <button
                        type="button"
                        className={italic ? 'active' : ''}
                        onClick={() => applyTextFormat({ isItalic: !italic }, () => setItalic((v) => !v))}
                      >
                        <em>I</em>
                      </button>
                      <button
                        type="button"
                        className={underline ? 'active' : ''}
                        onClick={() => applyTextFormat({ isUnderline: !underline }, () => setUnderline((v) => !v))}
                      >
                        <u>U</u>
                      </button>
                      <button
                        type="button"
                        className={strike ? 'active' : ''}
                        onClick={() => applyTextFormat({ isStrike: !strike }, () => setStrike((v) => !v))}
                      >
                        <s>S</s>
                      </button>
                      <button type="button" onClick={toggleCaseFormat}>
                        aA
                      </button>
                    </div>
                    <div className="sd-toggle-row">
                      {(['left', 'center', 'right'] as const).map((a) => (
                        <button
                          type="button"
                          key={a}
                          className={align === a ? 'active' : ''}
                          onClick={() => applyTextFormat({ textAlign: a }, () => setAlign(a))}
                        >
                          {a === 'left' ? <AlignLeft /> : a === 'center' ? <AlignCenter /> : <AlignRight />}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={toggleListFormat}
                        aria-label={t('Bullet list', 'قائمة نقطية')}
                      >
                        <List />
                      </button>
                    </div>
                    <label className="sd-slider-row">
                      <span>{t('Letter spacing', 'تباعد الأحرف')}</span>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        value={letterSpacing}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          applyTextFormat({ letterSpacing: v }, () => setLetterSpacing(v), false);
                        }}
                        onPointerUp={() => pushHistory()}
                        onTouchEnd={() => pushHistory()}
                      />
                      <output>{letterSpacing}</output>
                    </label>
                    <label className="sd-slider-row">
                      <span>{t('Line spacing', 'تباعد الأسطر')}</span>
                      <input
                        type="range"
                        min={10}
                        max={25}
                        value={Math.round(lineHeight * 10)}
                        onChange={(e) => {
                          const v = Number(e.target.value) / 10;
                          applyTextFormat({ lineHeight: v }, () => setLineHeight(v), false);
                        }}
                        onPointerUp={() => pushHistory()}
                        onTouchEnd={() => pushHistory()}
                      />
                      <output>{lineHeight.toFixed(1)}</output>
                    </label>
                  </div>
                </div>
              )}

              {tab === 'color' && (
                <div className="sd-color-tools">
                  <label className="sd-hex-row">
                    <input
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#111827'}
                      onChange={(e) => applyTextFormat({ fontColor: e.target.value }, () => setColor(e.target.value))}
                    />
                    <input
                      className="sd-field-input"
                      value={color}
                      onChange={(e) => applyTextFormat({ fontColor: e.target.value }, () => setColor(e.target.value))}
                      aria-label={t('Hex color', 'رمز اللون')}
                    />
                  </label>
                  <strong style={{ fontSize: 12 }}>{t('Brand colors', 'ألوان الهوية')}</strong>
                  <div className="sd-swatch-row">
                    {brandColors.map((c) => (
                      <button
                        type="button"
                        key={c}
                        className="sd-swatch"
                        style={{ background: c }}
                        onClick={() => applyTextFormat({ fontColor: c }, () => setColor(c))}
                        aria-label={c}
                      />
                    ))}
                  </div>
                  <strong style={{ fontSize: 12 }}>{t('Photo colors', 'ألوان الصورة')}</strong>
                  <div className="sd-swatch-row">
                    {(template ? [template.gradient[0], template.gradient[1], template.accent] : BRAND_COLORS).map(
                      (c) => (
                        <button
                          type="button"
                          key={c}
                          className="sd-swatch"
                          style={{ background: c }}
                          onClick={() => applyTextFormat({ fontColor: c }, () => setColor(c))}
                          aria-label={c}
                        />
                      ),
                    )}
                  </div>
                  <strong style={{ fontSize: 12 }}>{t('Default colors', 'الألوان الافتراضية')}</strong>
                  <div className="sd-swatch-row">
                    {DEFAULT_COLORS.map((c) => (
                      <button
                        type="button"
                        key={c}
                        className="sd-swatch"
                        style={{ background: c }}
                        onClick={() => applyTextFormat({ fontColor: c }, () => setColor(c))}
                        aria-label={c}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tab === 'effects' && (
                <div className="sd-chip-row">
                  <button
                    type="button"
                    className={shadow ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => applyTextFormat({ textShadow: !shadow }, () => setShadow((v) => !v))}
                  >
                    {t('Shadow', 'ظل')}
                  </button>
                  <button
                    type="button"
                    className={outline ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => applyTextFormat({ textOutline: !outline }, () => setOutline((v) => !v))}
                  >
                    {t('Outline', 'حدود')}
                  </button>
                  <button
                    type="button"
                    className={textCurve ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => applyTextFormat({ textCurve: !textCurve }, () => setTextCurve((v) => !v))}
                  >
                    {t('Curve', 'انحناء')}
                  </button>
                  <button
                    type="button"
                    className={textHighlight ? 'sd-chip active' : 'sd-chip'}
                    onClick={() =>
                      applyTextFormat({ textHighlight: !textHighlight }, () => setTextHighlight((v) => !v))
                    }
                  >
                    {t('Background', 'خلفية النص')}
                  </button>
                </div>
              )}

              {tab === 'animate' && (
                <div className="sd-chip-row">
                  {(
                    [
                      ['none', 'None', 'بدون'],
                      ['fade', 'Fade', 'تلاشي'],
                      ['rise', 'Rise', 'ارتفاع'],
                      ['pop', 'Pop', 'ظهور'],
                      ['pan', 'Pan', 'تحريك'],
                    ] as const
                  ).map(([key, en, arText]) => (
                    <button
                      type="button"
                      key={key}
                      className={animation === key ? 'sd-chip active' : 'sd-chip'}
                      onClick={() => {
                        setAnimation(key);
                        pushHistory();
                      }}
                    >
                      {t(en, arText)}
                    </button>
                  ))}
                </div>
              )}

              {tab === 'position' && (
                <div className="sd-chip-row">
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('left')}>
                    {t('Left', 'يسار')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('centerH')}>
                    {t('Center H', 'توسيط أفقي')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('right')}>
                    {t('Right', 'يمين')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('top')}>
                    {t('Top', 'أعلى')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('centerV')}>
                    {t('Middle', 'توسيط عمودي')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => alignSelectedLayer('bottom')}>
                    {t('Bottom', 'أسفل')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => reorderSelectedLayer('front')}>
                    <ArrowUpToLine /> {t('Front', 'للأمام')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => reorderSelectedLayer('forward')}>
                    <ChevronUp /> {t('Forward', 'طبقة للأمام')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => reorderSelectedLayer('backward')}>
                    <ChevronDown /> {t('Backward', 'طبقة للخلف')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => reorderSelectedLayer('back')}>
                    <ArrowDownToLine /> {t('Back', 'للخلف')}
                  </button>
                  <button
                    type="button"
                    className="sd-chip"
                    onClick={() => {
                      const next = (rotationDeg + 90) % 360;
                      applyAdjustPatch({ rotation: next }, () => setRotationDeg(next));
                    }}
                  >
                    <RotateCw /> {t('Rotate 90°', 'تدوير 90°')}
                  </button>
                </div>
              )}

              {tab === 'image' && (
                <div className="sd-chip-row">
                  <button type="button" className="sd-chip active" disabled={aiBusy} onClick={() => void previewBgRemove()}>
                    <Wand2 /> {t('Preview BG Remove (0)', 'معاينة إزالة الخلفية (0)')}
                  </button>
                  <button type="button" className="sd-chip" disabled={aiBusy} onClick={() => void applyBgRemove()}>
                    <Sparkles /> {t('AI BG Remove', 'إزالة الخلفية بالذكاء')}
                  </button>
                  <button type="button" className="sd-chip" onClick={() => replaceImgRef.current?.click()}>
                    <ImagePlus /> {t('Replace image', 'استبدال الصورة')}
                  </button>
                  <button
                    type="button"
                    className={imageFit === 'cover' ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => {
                      const next = imageFit === 'cover' ? 'contain' : 'cover';
                      applyAdjustPatch({ imageFit: next }, () => setImageFit(next));
                    }}
                  >
                    <Crop /> {imageFit === 'cover' ? t('Fit inside', 'احتواء') : t('Fill frame', 'ملء')}
                  </button>
                  <button
                    type="button"
                    className={flipX ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => applyAdjustPatch({ flipX: !flipX }, () => setFlipX((v) => !v))}
                  >
                    <FlipHorizontal2 /> {t('Flip H', 'قلب أفقي')}
                  </button>
                  <button
                    type="button"
                    className={flipY ? 'sd-chip active' : 'sd-chip'}
                    onClick={() => applyAdjustPatch({ flipY: !flipY }, () => setFlipY((v) => !v))}
                  >
                    <FlipVertical2 /> {t('Flip V', 'قلب عمودي')}
                  </button>
                  <button type="button" className="sd-chip" onClick={restoreOriginalImage}>
                    {t('Restore original', 'استعادة الأصل')}
                  </button>
                </div>
              )}
            </div>
          )}

          <main className={`sd-canvas-wrap${gridOn ? ' show-grid' : ''}`} ref={wrapRef}>
            {/* Top Centered Hint Pill */}
            <div className="sd-hint-pill">
              <strong>
                {width} × {height}
              </strong>
              <span>·</span>
              <span>
                {loadingTemplate
                  ? t('Loading editable layers…', 'جارٍ تحميل الطبقات القابلة للتحرير…')
                  : t(
                      'Tap an element to edit · Double-tap text to type',
                      'انقر على عنصر للتحرير · انقر مرتين على النص للكتابة',
                    )}
              </span>
              {hasPptxLayers && (
                <button
                  type="button"
                  className={activePage.showPptxLayers ? 'sd-chip active' : 'sd-chip'}
                  onClick={() =>
                    updateActivePage((pg) => ({ ...pg, showPptxLayers: !pg.showPptxLayers }))
                  }
                >
                  <Layers />{' '}
                  {activePage.showPptxLayers
                    ? t('Editable layers', 'طبقات قابلة للتحرير')
                    : t('Flat preview', 'معاينة ثابتة')}
                </button>
              )}
            </div>

            {notice && (
              <div className="sd-notice" role="status">
                {notice}
              </div>
            )}

            {/* Pages Stack */}
            {pages.map((pg, pageIdx) => {
              const pageNum = pageIdx + 1;
              const isCurrent = pageIdx === activePageIndex;
              const gradient = `linear-gradient(160deg, ${pg.gradient[0]}, ${pg.gradient[1]})`;
              const hasLayers = pg.layers.length > 0;
              const showingEditableLayers = hasLayers && pg.showPptxLayers !== false;
              const showPreviewBg = Boolean(pg.imageUrl) && !showingEditableLayers;
              const visibleLayers = pg.layers.filter((layer) => {
                if (layer.hidden) return false;
                if (layer.fromPptx && !showingEditableLayers && showPreviewBg) return false;
                return true;
              });
              const scale = canvasW / Math.max(width, 1);

              return (
                <div key={pg.id} className="sd-page-block">
                  <div className="sd-page-controls">
                    <strong>
                      {t('Page', 'صفحة')} {pageNum}
                    </strong>
                    <span className="sd-page-title">{title}</span>
                    <button
                      type="button"
                      aria-label={t('Move up', 'لأعلى')}
                      disabled={pageIdx === 0}
                      onClick={() => movePage(pageIdx, -1)}
                    >
                      <ChevronUp />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Move down', 'لأسفل')}
                      disabled={pageIdx === pages.length - 1}
                      onClick={() => movePage(pageIdx, 1)}
                    >
                      <ChevronDown />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Hide', 'إخفاء')}
                      onClick={() =>
                        setPages((prev) =>
                          prev.map((p, i) => (i === pageIdx ? { ...p, hidden: !p.hidden } : p)),
                        )
                      }
                    >
                      {pg.hidden ? <EyeOff /> : <Eye />}
                    </button>
                    <button
                      type="button"
                      aria-label={t('Lock', 'قفل')}
                      onClick={() =>
                        setPages((prev) =>
                          prev.map((p, i) => (i === pageIdx ? { ...p, locked: !p.locked } : p)),
                        )
                      }
                    >
                      {pg.locked ? <Unlock /> : <Lock />}
                    </button>
                    <button type="button" aria-label={t('Duplicate', 'نسخ')} onClick={() => duplicatePage(pageIdx)}>
                      <Copy />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Delete', 'حذف')}
                      disabled={pages.length === 1}
                      onClick={() => deletePage(pageIdx)}
                    >
                      <Trash2 />
                    </button>
                    <button type="button" aria-label={t('Add page', 'إضافة صفحة')} onClick={addBlankPage}>
                      <Plus />
                    </button>
                  </div>

                  <div
                    ref={(el) => {
                      pageRefs.current[pg.id] = el;
                    }}
                    dir="ltr"
                    className={`sd-canvas-page anim-${animation}${pg.locked ? ' is-locked' : ''}`}
                    style={{
                      width: canvasW,
                      aspectRatio: `${width} / ${height}`,
                      background: showPreviewBg
                        ? `center / ${imageFit} no-repeat url(${JSON.stringify(pg.imageUrl)}), ${gradient}`
                        : showingEditableLayers && pg.layers.some((l) => l.fromPptx)
                          ? '#ffffff'
                          : gradient,
                      borderRadius: corner,
                      border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : undefined,
                      boxShadow: imageShadow ? '0 26px 60px rgba(15,23,42,.38)' : undefined,
                      filter:
                        brightness !== 100 || contrast !== 100 || saturation !== 100 || blur !== 0
                          ? `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) blur(${blur}px)`
                          : undefined,
                      transform:
                        [flipX ? 'scaleX(-1)' : '', flipY ? 'scaleY(-1)' : ''].filter(Boolean).join(' ') || undefined,
                      opacity: pg.hidden ? 0.35 : imgOpacity / 100,
                      pointerEvents: pg.locked ? 'none' : undefined,
                    }}
                    onClick={() => {
                      setActivePageIndex(pageIdx);
                      setSelectedLayerId(null);
                      setEditingLayerId(null);
                      setToolbarPanelOpen(false);
                    }}
                  >
                    <div className={`sd-selection-frame${showPreviewBg || showingEditableLayers ? ' bare' : ''}`}>
                      {visibleLayers.map((layer) => {
                        const isSel = isCurrent && selectedLayerId === layer.id;
                        const isEditingText = isCurrent && editingLayerId === layer.id;
                        const isTextLayer = !layer.imageUrl && !layer.shapeKind && layer.type !== 'shape';
                        const isBgLayer = layer.id.startsWith('bg-') || (layer.width >= width * 0.96 && layer.height >= height * 0.96 && !isTextLayer);
                        const isSingleLinePptx =
                          isTextLayer &&
                          Boolean(layer.fromPptx) &&
                          !layer.text.includes('\n') &&
                          layer.height <= (layer.fontSize || 24) * 1.78;
                        return (
                          <div
                            key={layer.id}
                            ref={(el) => {
                              layerNodeRefs.current[layer.id] = el;
                            }}
                            className={`sd-layer-item sd-custom-font${isSel ? ' selected' : ''}${layer.locked ? ' locked' : ''}`}
                            style={
                              {
                                '--sd-font-face': layer.fontFamily || font.family,
                                left: `${((layer.x - layer.width / 2) / width) * 100}%`,
                                top: `${((layer.y - layer.height / 2) / height) * 100}%`,
                                width: `${(layer.width / width) * 100}%`,
                                height: `${(layer.height / height) * 100}%`,
                                color: layer.fontColor,
                                fontSize: Math.max(2, layer.fontSize * scale),
                                fontWeight: layer.fontWeight ?? (layer.isBold ? 700 : 400),
                                fontStyle: layer.isItalic ? 'italic' : 'normal',
                                textDecoration:
                                  [layer.isUnderline ? 'underline' : '', layer.isStrike ? 'line-through' : '']
                                    .filter(Boolean)
                                    .join(' ') || 'none',
                                textAlign: layer.textAlign || 'center',
                                alignItems:
                                  layer.verticalAlign === 'top'
                                    ? 'flex-start'
                                    : layer.verticalAlign === 'bottom'
                                      ? 'flex-end'
                                      : 'center',
                                justifyContent:
                                  layer.textAlign === 'left'
                                    ? 'flex-start'
                                    : layer.textAlign === 'right'
                                      ? 'flex-end'
                                      : 'center',
                                letterSpacing: layer.letterSpacing ? layer.letterSpacing * scale : 0,
                                lineHeight: layer.lineHeight ?? (layer.fromPptx ? 1.18 : 1.3),
                                textShadow: layer.textShadow ? '0 6px 18px rgba(0,0,0,.35)' : undefined,
                                WebkitTextStroke: layer.textOutline ? '1px rgba(0,0,0,.55)' : undefined,
                                background: layer.textHighlight
                                  ? 'rgba(255,255,255,.88)'
                                  : layer.bgColor || 'transparent',
                                borderRadius: layer.borderRadius ?? (layer.textHighlight ? 12 : undefined),
                                border: layer.borderWidth ? `${layer.borderWidth}px solid ${layer.borderColor || '#7c3aed'}` : undefined,
                                boxShadow: layer.dropShadow ? '0 14px 28px rgba(15,23,42,.35)' : undefined,
                                filter:
                                  layer.brightness != null || layer.contrast != null || layer.saturation != null || layer.blur
                                    ? `brightness(${layer.brightness ?? 100}%) contrast(${layer.contrast ?? 100}%) saturate(${layer.saturation ?? 100}%) blur(${layer.blur ?? 0}px)`
                                    : undefined,
                                padding: layer.textHighlight ? '4px 10px' : undefined,
                                transform:
                                  [
                                    layer.rotation ? `rotate(${layer.rotation}deg)` : '',
                                    layer.flipX ? 'scaleX(-1)' : '',
                                    layer.flipY ? 'scaleY(-1)' : '',
                                    layer.textCurve ? 'perspective(420px) rotateX(12deg)' : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' ') || undefined,
                                opacity: layer.opacity ?? 1,
                                pointerEvents: isBgLayer && !isSel ? 'none' : undefined,
                                cursor: isEditingText ? 'text' : layer.locked || isBgLayer ? 'default' : 'move',
                              } as React.CSSProperties
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePageIndex(pageIdx);
                              setSelectedLayerId(layer.id);
                              setShowToolsBar(true);
                              if (!isTextLayer) {
                                setEditingLayerId(null);
                              }
                            }}
                            onDoubleClick={(e) => {
                              if (!isTextLayer || layer.locked || pg.locked) return;
                              e.stopPropagation();
                              setActivePageIndex(pageIdx);
                              setSelectedLayerId(layer.id);
                              setShowToolsBar(true);
                              setEditingLayerId(layer.id);
                            }}
                            onPointerDown={(e) => {
                              if (layer.locked || pg.locked || isBgLayer) return;
                              if (isEditingText) return;
                              e.stopPropagation();
                              setActivePageIndex(pageIdx);
                              setSelectedLayerId(layer.id);
                              setShowToolsBar(true);
                              dragRef.current = {
                                mode: 'move',
                                pageIdx,
                                layerId: layer.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: layer.x,
                                origY: layer.y,
                                origW: layer.width,
                                origH: layer.height,
                                origFs: layer.fontSize || 32,
                                scale,
                              };
                            }}
                          >
                            {isSel && !layer.locked && !isBgLayer && (
                              <>
                                {(['tl', 'tr', 'bl', 'br'] as const).map((cornerKey) => (
                                  <span
                                    key={cornerKey}
                                    className={`sd-handle ${cornerKey}`}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      dragRef.current = {
                                        mode: 'resize',
                                        corner: cornerKey,
                                        pageIdx,
                                        layerId: layer.id,
                                        startX: e.clientX,
                                        startY: e.clientY,
                                        origX: layer.x,
                                        origY: layer.y,
                                        origW: layer.width,
                                        origH: layer.height,
                                        origFs: layer.fontSize || 32,
                                        scale,
                                      };
                                    }}
                                  />
                                ))}
                              </>
                            )}
                            {layer.imageUrl ? (
                              <img
                                src={layer.imageUrl}
                                alt=""
                                style={{
                                  objectFit: layer.imageFit || (layer.type === 'shape' || layer.fromPptx ? 'fill' : 'contain'),
                                  borderRadius: layer.borderRadius ? Math.max(0, layer.borderRadius - (layer.borderWidth || 0)) : undefined,
                                }}
                              />
                            ) : layer.shapeKind ? (
                              renderVectorElement(layer.shapeKind, layer.fontColor || color)
                            ) : layer.type === 'shape' ? null : (
                              <div
                                contentEditable={isEditingText && !layer.locked}
                                suppressContentEditableWarning
                                dir={/[\u0600-\u06FF]/.test(layer.text) ? 'rtl' : 'ltr'}
                                ref={(el) => {
                                  if (el && isEditingText && document.activeElement !== el) {
                                    el.focus();
                                  }
                                }}
                                style={{
                                  width: '100%',
                                  outline: 0,
                                  whiteSpace: isSingleLinePptx && !isEditingText ? 'nowrap' : 'pre-wrap',
                                  overflowWrap: 'break-word',
                                  wordBreak: 'normal',
                                  userSelect: isEditingText ? 'text' : 'none',
                                }}
                                onBlur={(e) => {
                                  const nextText = e.currentTarget.textContent ?? layer.text;
                                  setEditingLayerId(null);
                                  if (nextText !== layer.text) {
                                    setPages((prev) =>
                                      prev.map((p, i) =>
                                        i === pageIdx
                                          ? {
                                              ...p,
                                              layers: p.layers.map((l) =>
                                                l.id === layer.id ? { ...l, text: nextText } : l,
                                              ),
                                            }
                                          : p,
                                      ),
                                    );
                                    pushHistory();
                                  }
                                }}
                              >
                                {layer.text}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {pg.overlayText && !pg.showPptxLayers && (
                        <>
                          <div
                            className="sd-canvas-headline sd-custom-font"
                            contentEditable={!pg.locked}
                            suppressContentEditableWarning
                            dir={ar ? 'rtl' : 'ltr'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowToolsBar(true);
                            }}
                            onBlur={(e) => {
                              const nextText = e.currentTarget.textContent ?? pg.headline;
                              setPages((prev) =>
                                prev.map((p, i) => (i === pageIdx ? { ...p, headline: nextText } : p)),
                              );
                              pushHistory();
                            }}
                            style={
                              {
                                '--sd-font-face': font.family,
                                fontSize: size * scale,
                                color,
                                fontWeight: bold ? 800 : 500,
                                fontStyle: italic ? 'italic' : 'normal',
                                textDecoration:
                                  [underline ? 'underline' : '', strike ? 'line-through' : '']
                                    .filter(Boolean)
                                    .join(' ') || 'none',
                                textAlign: align,
                                letterSpacing,
                                lineHeight,
                                textShadow: shadow ? '0 6px 18px rgba(0,0,0,.35)' : 'none',
                                WebkitTextStroke: outline ? '1px rgba(0,0,0,.55)' : undefined,
                                background: textHighlight ? 'rgba(255,255,255,.88)' : undefined,
                                borderRadius: textHighlight ? 14 : undefined,
                                padding: textHighlight ? '6px 14px' : undefined,
                                transform: textCurve ? 'perspective(420px) rotateX(12deg)' : undefined,
                              } as React.CSSProperties
                            }
                          >
                            {pg.headline}
                          </div>
                          {pg.subline ? (
                            <p
                              className="sd-canvas-sub"
                              contentEditable={!pg.locked}
                              suppressContentEditableWarning
                              dir={ar ? 'rtl' : 'ltr'}
                              onBlur={(e) => {
                                const nextSub = e.currentTarget.textContent ?? pg.subline;
                                setPages((prev) =>
                                  prev.map((p, i) => (i === pageIdx ? { ...p, subline: nextSub } : p)),
                                );
                                pushHistory();
                              }}
                            >
                              {pg.subline}
                            </p>
                          ) : null}
                          <p className="sd-canvas-footer">
                            {storeHost || storeName}
                            {storePhone ? ` · ${storePhone}` : ''}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {isCurrent && selectedLayer && (
                    <div className="sd-selection-mini">
                      {!selectedLayer.imageUrl && !selectedLayer.shapeKind && selectedLayer.type !== 'shape' && (
                        <button
                          type="button"
                          aria-label={t('Edit text', 'تحرير النص')}
                          onClick={() => setEditingLayerId(selectedLayer.id)}
                        >
                          <Pen />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={t('Lock layer', 'قفل الطبقة')}
                        onClick={() => updateSelectedLayer({ locked: !selectedLayer.locked })}
                      >
                        {selectedLayer.locked ? <Unlock /> : <Lock />}
                      </button>
                      <button
                        type="button"
                        aria-label={t('Bring to front', 'تقديم للأمام')}
                        onClick={() => reorderSelectedLayer('front')}
                      >
                        <ArrowUpToLine />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Send to back', 'إرسال للخلف')}
                        onClick={() => reorderSelectedLayer('back')}
                      >
                        <ArrowDownToLine />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Duplicate layer', 'نسخ الطبقة')}
                        onClick={duplicateSelectedLayer}
                      >
                        <Copy />
                      </button>
                      <button
                        type="button"
                        aria-label={t('Delete layer', 'حذف الطبقة')}
                        onClick={deleteSelectedLayer}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {/* + Add page Bar (matches Screenshot 4) */}
            <div className="sd-add-page-row">
              <button type="button" className="sd-add-page-btn" onClick={addBlankPage}>
                <Plus /> {t('Add page', 'إضافة صفحة')}
              </button>
              <button
                type="button"
                className="sd-add-page-dup"
                aria-label={t('Duplicate current page', 'نسخ الصفحة الحالية')}
                onClick={() => duplicatePage(activePageIndex)}
              >
                <Copy />
              </button>
            </div>
          </main>

          {/* Bottom Fixed Footer Bar — exact match to Screenshot 4 */}
          <footer className="sd-ed-footer">
            <div className="sd-footer-left">
              {pages.map((pg, idx) => (
                <button
                  type="button"
                  key={pg.id}
                  className={idx === activePageIndex ? 'sd-page-thumb active' : 'sd-page-thumb'}
                  style={
                    pg.imageUrl
                      ? undefined
                      : { background: `linear-gradient(150deg, ${pg.gradient[0]}, ${pg.gradient[1]})` }
                  }
                  onClick={() => setActivePageIndex(idx)}
                  aria-label={`${t('Page', 'صفحة')} ${idx + 1}`}
                >
                  {pg.imageUrl ? <img src={pg.imageUrl} alt="" /> : null}
                  <span className="sd-page-thumb-num">{idx + 1}</span>
                </button>
              ))}
              <button
                type="button"
                className="sd-footer-icon"
                disabled={pages.length === 1}
                aria-label={t('Delete page', 'حذف الصفحة')}
                onClick={() => deletePage(activePageIndex)}
              >
                <Trash2 />
              </button>
              <button
                type="button"
                className="sd-pill sd-pill-soft"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => setPreviewModal(true)}
              >
                <Play /> {t('Preview', 'معاينة')}
              </button>
            </div>

            <div className="sd-footer-right">
              <input
                type="range"
                min={40}
                max={200}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label={t('Zoom', 'تكبير')}
              />
              <button
                type="button"
                className="sd-footer-icon"
                aria-label={t('Zoom out', 'تصغير')}
                onClick={() => setZoom((z) => Math.max(40, z - 10))}
              >
                −
              </button>
              <output style={{ minWidth: 36, textAlign: 'center' }}>{displayZoomPct}%</output>
              <button
                type="button"
                className="sd-footer-icon"
                aria-label={t('Zoom in', 'تكبير')}
                onClick={() => setZoom((z) => Math.min(200, z + 10))}
              >
                +
              </button>
              <button
                type="button"
                className="sd-footer-icon"
                aria-label={t('Fit to screen', 'ملاءمة الشاشة')}
                onClick={() => setZoom(100)}
              >
                <Maximize2 />
              </button>
              <span className="sd-footer-pages">
                {t('Pages', 'الصفحات')} {activePageIndex + 1}/{pages.length}
              </span>
              <button
                type="button"
                className="sd-footer-icon"
                aria-label={t('Grid', 'شبكة')}
                onClick={() => setGridOn((v) => !v)}
              >
                <Grid3x3 />
              </button>
              <button
                type="button"
                className="sd-footer-icon"
                aria-label={t('Help', 'مساعدة')}
                onClick={() =>
                  setNotice(
                    t(
                      'Click text or shapes to edit and drag. Use File to save/import and Download for PNG, JPG, WebP, PDF, PPTX, PSD, or WebM.',
                      'انقر على النص أو الأشكال للتحرير والسحب. استخدم قائمة ملف للحفظ أو الاستيراد وزر التنزيل لحفظ التصميم بصيغ متعددة.',
                    ),
                  )
                }
              >
                <CircleHelp />
              </button>
            </div>
          </footer>
        </div>
      </div>

      {previewModal && (
        <div className="sd-preview-modal" onClick={() => setPreviewModal(false)}>
          <div style={{ color: '#fff', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span>
              {title} · {t('Page', 'صفحة')} {activePageIndex + 1}/{pages.length}
            </span>
            <button type="button" className="sd-pill sd-pill-white" onClick={() => setPreviewModal(false)}>
              <X /> {t('Close', 'إغلاق')}
            </button>
          </div>
          {activePage.imageUrl ? (
            <img
              src={activePage.imageUrl}
              alt=""
              style={{ maxWidth: '88vw', maxHeight: '80vh', borderRadius: 12, boxShadow: '0 24px 64px rgba(0,0,0,.45)' }}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <div
              style={{
                width: Math.min(480, width / 2),
                aspectRatio: `${width} / ${height}`,
                background: `linear-gradient(160deg, ${activePage.gradient[0]}, ${activePage.gradient[1]})`,
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                color,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <strong style={{ fontSize: 28 }}>{activePage.headline}</strong>
              {activePage.subline ? <p>{activePage.subline}</p> : null}
            </div>
          )}
        </div>
      )}
      <SouqDesignImportModal
        open={importModalOpen}
        initialTab={importModalTab}
        lang={lang}
        onClose={() => setImportModalOpen(false)}
        onImported={(result) => applyImportResult(result)}
      />
    </div>
  );
}
