import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { isApiEnabled } from '../../api/client';
import {
  deleteStudioDesign,
  extractStudioDesignLayers,
  getStudioDesign,
  listStudioDesignsPaged,
  saveStudioDesign,
  studioThumbNeedsHydrate,
  type StoreStudioDesignRow,
} from '../../services/storeStudioDesigns';
import { fetchStudioQuota } from '../../services/storeAiStudioApi';
import { renderLayersToCompositeThumb } from '../../services/canvaStudioPreview';
import type { EditorOpenOptions, SouqDesignLayer, SouqDesignPageState } from './types';
import type { ImportedPpt2Design } from './ppt2Designs';
import {
  formatImportError,
  importDesignFromFile,
  type NormalizedImportResult,
} from './importService';
import SouqDesignHome from './SouqDesignHome';
import { SouqDesignImportModal, type ImportModalTab } from './SouqDesignImportModal';
import './souqdesign.css';

// Lazy-loaded Editor chunk (keeps html2canvas, jsPDF, qrcode out of initial dashboard/home load)
const SouqDesignEditor = lazy(() => import('./SouqDesignEditor'));

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Alexandria:wght@400;700;800&family=Almarai:wght@400;700;800&family=Amiri:wght@400;700&family=Anton&family=Archivo+Black&family=Bebas+Neue&family=Cairo:wght@400;600;700;800;900&family=Changa:wght@700&family=Dancing+Script:wght@700&family=El+Messiri:wght@700&family=IBM+Plex+Sans+Arabic:wght@700&family=Inter:wght@300;400;600;700&family=Lora:wght@700&family=Montserrat:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,700&family=Noto+Kufi+Arabic:wght@400;700&family=Open+Sans:wght@400;700&family=Oswald:wght@400;700&family=Playfair+Display:wght@700&family=Poppins:wght@400;600;700&family=Raleway:wght@700&family=Rubik:wght@700&family=Tajawal:wght@400;700;800&display=swap';

type Props = {
  onNavigateTab?: (tab: string) => void;
  initialImageUrl?: string | null;
  overlay?: boolean;
  onClose?: () => void;
};

export const SouqDesignStudio: React.FC<Props> = ({ onNavigateTab, initialImageUrl, overlay, onClose }) => {
  const { activeStore } = useTenant();
  const { locale, setLocale } = usePrefs();
  const lang = locale === 'ar' ? 'ar' : 'en';
  const isAr = lang === 'ar';
  const storeId = activeStore?.id || '';

  const [view, setView] = useState<'home' | 'editor'>(initialImageUrl ? 'editor' : 'home');
  const [design, setDesign] = useState<StoreStudioDesignRow | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);
  const [layers, setLayers] = useState<SouqDesignLayer[]>([]);
  const [initialPages, setInitialPages] = useState<SouqDesignPageState[] | undefined>(undefined);
  const [openOpts, setOpenOpts] = useState<EditorOpenOptions | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [opening, setOpening] = useState(false);
  const [designs, setDesigns] = useState<StoreStudioDesignRow[]>([]);
  const designsRef = useRef<StoreStudioDesignRow[]>([]);
  designsRef.current = designs;
  const [loading, setLoading] = useState(true);
  const [hydratingThumbs, setHydratingThumbs] = useState(false);
  const [designsError, setDesignsError] = useState<string | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [creditsError, setCreditsError] = useState<string | null>(null);

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalTab, setImportModalTab] = useState<ImportModalTab>('local');

  useEffect(() => {
    const preId = 'souqdesign-fonts-preconnect';
    if (!document.getElementById(preId)) {
      const pre = document.createElement('link');
      pre.id = preId;
      pre.rel = 'preconnect';
      pre.href = 'https://fonts.gstatic.com';
      pre.crossOrigin = 'anonymous';
      document.head.appendChild(pre);
    }
    const id = 'souqdesign-fonts';
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.media = 'print';
      link.href = FONT_HREF;
      link.onload = () => {
        link.media = 'all';
      };
      document.head.appendChild(link);
    }
    // Warm up the lazy Editor chunk on browser idle so opening any design is 0ms instant
    const warmEditor = () => {
      void import('./SouqDesignEditor');
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    if (typeof ric === 'function') {
      const handle = ric(warmEditor, { timeout: 1600 });
      return () => cic?.(handle);
    }
    const timer = window.setTimeout(warmEditor, 500);
    return () => window.clearTimeout(timer);
  }, []);

  const refresh = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    setDesignsError(null);
    void fetchStudioQuota(storeId)
      .then((quota) => {
        setCredits(Number(quota.data.remaining_credits ?? 0));
        setCreditsError(null);
      })
      .catch(() => {
        setCredits(null);
        setCreditsError(isAr ? 'رصيد الذكاء غير متاح' : 'AI credits unavailable');
      });
    try {
      if (!isApiEnabled()) {
        setDesigns([]);
        setDesignsError(isAr ? 'واجهة البرمجة غير مفعّلة.' : 'API is not enabled.');
      } else {
        const rows: StoreStudioDesignRow[] = [];
        let pageNo = 1;
        let hasMore = true;
        while (hasMore && pageNo <= 20) {
          const page = await listStudioDesignsPaged(storeId, undefined, { page: pageNo, perPage: 50 });
          rows.push(...page.data.filter((row) => row.store_id === storeId));
          hasMore = Boolean(page.meta.has_more);
          pageNo += 1;
        }
        setDesigns((prev) =>
          rows.map((row) => {
            const old = prev.find((item) => item.id === row.id && item.store_id === row.store_id);
            if (
              old?.preview_thumb &&
              !studioThumbNeedsHydrate(old.preview_thumb) &&
              (!row.updated_at || !old.updated_at || old.updated_at === row.updated_at)
            ) {
              return { ...row, preview_thumb: old.preview_thumb };
            }
            return row;
          }),
        );
        setLoading(false);
        const kept = rows.map((row) => {
          const old = designsRef.current.find((item) => item.id === row.id && item.store_id === row.store_id);
          if (
            old?.preview_thumb &&
            !studioThumbNeedsHydrate(old.preview_thumb) &&
            (!row.updated_at || !old.updated_at || old.updated_at === row.updated_at)
          ) {
            return { ...row, preview_thumb: old.preview_thumb };
          }
          return row;
        });
        const needHydrate = kept.some((row) => studioThumbNeedsHydrate(row.preview_thumb));
        if (needHydrate) {
          setHydratingThumbs(true);
          const hydrated = [...kept];
          const missing = hydrated
            .map((row, index) => ({ row, index }))
            .filter(({ row }) => studioThumbNeedsHydrate(row.preview_thumb));
          for (let i = 0; i < missing.length; i += 2) {
            const batch = missing.slice(i, i + 2);
            await Promise.all(
              batch.map(async ({ row, index }) => {
                const cacheKey = `souqdesign:thumb:${storeId}:${row.id}:${row.updated_at || ''}`;
                try {
                  const cached = sessionStorage.getItem(cacheKey);
                  if (cached && cached.startsWith('data:image') && cached.length >= 28000) {
                    hydrated[index] = { ...row, preview_thumb: cached };
                    return;
                  }
                } catch {
                  /* ignore quota / private mode */
                }
                const full = await getStudioDesign(storeId, row.id);
                const json = (full?.design_json || {}) as Record<string, unknown>;
                const rowLayers = extractStudioDesignLayers(json);
                const composed =
                  rowLayers.length > 0
                    ? await renderLayersToCompositeThumb(
                        rowLayers as Array<{
                          type?: string;
                          text?: string;
                          imageUrl?: string;
                          x?: number;
                          y?: number;
                          width?: number;
                          height?: number;
                          fontSize?: number;
                          fontColor?: string;
                          bgColor?: string;
                          hidden?: boolean;
                        }>,
                        Number(full?.width || row.width) || 1080,
                        Number(full?.height || row.height) || 1349,
                        720,
                      )
                    : '';
                if (composed) {
                  hydrated[index] = { ...row, preview_thumb: composed };
                  try {
                    sessionStorage.setItem(cacheKey, composed);
                  } catch {
                    /* ignore */
                  }
                  return;
                }
                const saved =
                  (typeof json.previewDataUrl === 'string' &&
                    json.previewDataUrl &&
                    !studioThumbNeedsHydrate(json.previewDataUrl) &&
                    json.previewDataUrl) ||
                  (typeof json.imageUrl === 'string' && json.imageUrl) ||
                  (typeof json.previewUrl === 'string' && json.previewUrl) ||
                  '';
                if (saved) hydrated[index] = { ...row, preview_thumb: saved };
              }),
            );
            setDesigns([...hydrated]);
          }
          setHydratingThumbs(false);
        }
      }
    } catch (err) {
      setDesigns([]);
      setDesignsError(
        err instanceof Error ? err.message : isAr ? 'تعذر تحميل التصاميم.' : 'Could not load designs.',
      );
    } finally {
      setLoading(false);
    }
  }, [isAr, storeId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!activeStore || !storeId) {
    return (
      <div className="souqdesign-root" dir={isAr ? 'rtl' : 'ltr'}>
        <p className="empty">{isAr ? 'المتجر غير محدد.' : 'Store is not selected.'}</p>
      </div>
    );
  }

  const openPpt2Design = (item: ImportedPpt2Design) => {
    setDesignsError(null);
    const clonedLayers: SouqDesignLayer[] = item.layers.map((l) => ({ ...l }));
    const firstImg = clonedLayers.find((l) => l.imageUrl)?.imageUrl || '';
    const firstText = clonedLayers.find((l) => l.text && !l.imageUrl)?.text || '';
    const title = isAr ? item.nameAr : item.nameEn;
    const page: SouqDesignPageState = {
      id: `pg-${Date.now()}-0`,
      title,
      headline: firstText.slice(0, 80),
      subline: '',
      imageUrl: firstImg,
      originalImageUrl: firstImg,
      gradient: ['#ffffff', '#f8fafc'],
      layers: clonedLayers,
      overlayText: false,
      showPptxLayers: true,
      hidden: false,
      locked: false,
    };
    setDesign(null);
    setImageUrl(firstImg || null);
    setLayers(clonedLayers);
    setInitialPages([page]);
    setOpenOpts({
      width: item.width,
      height: item.height,
      title,
      initialPanel: 'layers',
    });
    setEditorKey((k) => k + 1);
    setView('editor');
  };

  const openBlank = (opts?: EditorOpenOptions) => {
    setDesign(null);
    setImageUrl(null);
    setLayers([]);
    setInitialPages(undefined);
    setOpenOpts(opts || null);
    setEditorKey((k) => k + 1);
    setView('editor');
  };

  const openDesign = async (row: StoreStudioDesignRow) => {
    setDesignsError(null);
    setOpening(true);
    try {
      let full = await getStudioDesign(storeId, row.id);
      if (!full) full = await getStudioDesign(storeId, row.id);
      if (!full) {
        setDesignsError(isAr ? 'تعذر فتح التصميم.' : 'Could not open this design.');
        return;
      }
      let json = (full.design_json || {}) as Record<string, unknown>;
      let nextLayers = extractStudioDesignLayers(json) as SouqDesignLayer[];
      if ((row.layer_count || 0) > 0 && nextLayers.length === 0) {
        const retry = await getStudioDesign(storeId, row.id);
        if (retry) {
          full = retry;
          json = (full.design_json || {}) as Record<string, unknown>;
          nextLayers = extractStudioDesignLayers(json) as SouqDesignLayer[];
        }
      }
      if ((row.layer_count || 0) > 0 && nextLayers.length === 0) {
        setDesignsError(isAr ? 'تعذر تحميل طبقات التصميم.' : 'Could not load design layers.');
        return;
      }
      setDesign(full);
      setOpenOpts(null);
      const savedPages =
        Array.isArray(json.pages) && json.pages.length > 0 ? (json.pages as SouqDesignPageState[]) : undefined;
      const img =
        (typeof json.imageUrl === 'string' && json.imageUrl) ||
        (typeof json.previewDataUrl === 'string' && json.previewDataUrl) ||
        (typeof json.previewUrl === 'string' && json.previewUrl) ||
        full.preview_thumb ||
        row.preview_thumb ||
        null;
      setImageUrl(img);
      setLayers(nextLayers);
      setInitialPages(savedPages);
      setEditorKey((k) => k + 1);
      setView('editor');
    } finally {
      setOpening(false);
    }
  };

  const onDeleteDesign = async (row: StoreStudioDesignRow) => {
    try {
      await deleteStudioDesign(storeId, row.id);
      setDesigns((prev) => prev.filter((item) => item.id !== row.id));
    } catch (err) {
      setDesignsError(
        err instanceof Error ? err.message : isAr ? 'تعذر حذف التصميم.' : 'Could not delete design.',
      );
    }
  };

  const handleImportResult = async (result: NormalizedImportResult) => {
    setDesignsError(null);
    const primaryPage = result.pages[0];
    const primaryLayers = primaryPage?.layers || [];
    const preview = result.previewDataUrl || primaryPage?.imageUrl || null;

    // Open immediately in Editor with ALL imported pages & editable layers
    setDesign(null);
    setImageUrl(preview);
    setLayers(primaryLayers);
    setInitialPages(result.pages);
    setOpenOpts({
      width: result.width,
      height: result.height,
      title: result.title,
      initialPanel: 'elements',
    });
    setEditorKey((k) => k + 1);
    setView('editor');

    // Persist in background (store-isolated) so user never waits or loses work on large PPTX
    if (isApiEnabled()) {
      try {
        const row = await saveStudioDesign(storeId, {
          editor_type: result.category === 'banner' ? 'banner' : result.category === 'logo' ? 'logo' : 'product_card',
          category: result.category || 'social',
          title: result.title,
          width: result.width,
          height: result.height,
          design_json: {
            ...(result.designJsonPatch || {}),
            souqDesign: true,
            headline: primaryPage?.headline || result.title,
            imageUrl: preview,
            previewDataUrl: preview,
            layers: primaryLayers,
            pages: result.pages,
            width: result.width,
            height: result.height,
          },
          source: 'souqdesign',
        });
        setDesign(row);
        void refresh();
      } catch {
        /* Editor already has all imported slides/layers live; merchant can click Save anytime */
      }
    }
  };

  const handleQuickDropFile = async (file: File) => {
    setDesignsError(null);
    setOpening(true);
    try {
      const result = await importDesignFromFile(file);
      await handleImportResult(result);
    } catch (err) {
      setDesignsError(formatImportError(err, isAr));
    } finally {
      setOpening(false);
    }
  };

  const editorSkeleton = (
    <div className="sd-ed-skeleton" aria-busy="true" aria-label={isAr ? 'جارٍ تحميل المحرر' : 'Loading editor'}>
      <div className="sd-skel-topbar">
        <span className="sd-skel-pill" style={{ width: 74 }} />
        <span className="sd-skel-pill" style={{ width: 64 }} />
        <span className="sd-skel-pill" style={{ width: 180, marginInline: 'auto' }} />
        <span className="sd-skel-pill" style={{ width: 90 }} />
      </div>
      <div className="sd-skel-body">
        <div className="sd-skel-rail">
          {Array.from({ length: 6 }).map((_, idx) => (
            <span className="sd-skel-box" key={idx} style={{ width: 42, height: 42, borderRadius: 10 }} />
          ))}
        </div>
        <div className="sd-skel-stage">
          <span className="sd-skel-box" style={{ width: 280, height: 28, borderRadius: 999 }} />
          <span className="sd-skel-box sd-skel-canvas" />
          <span className="sd-skel-label">{isAr ? 'جارٍ تجهيز مساحة التصميم…' : 'Preparing design studio…'}</span>
        </div>
      </div>
    </div>
  );

  const body = (
    <div className="souqdesign-root" dir={isAr ? 'rtl' : 'ltr'} lang={lang}>
      {overlay && onClose ? (
        <button type="button" className="btn btn-ghost" style={{ margin: 12, alignSelf: 'flex-start' }} onClick={onClose}>
          {isAr ? 'إغلاق' : 'Close'}
        </button>
      ) : null}
      {opening ? (
        editorSkeleton
      ) : view === 'home' ? (
        <SouqDesignHome
          lang={lang}
          setLang={(next) => setLocale(next)}
          store={activeStore}
          credits={credits}
          creditsError={creditsError}
          designs={designs}
          designsError={designsError}
          loading={loading}
          hydratingThumbs={hydratingThumbs}
          onOpenDesign={(row) => void openDesign(row)}
          onOpenPpt2Design={(item) => openPpt2Design(item)}
          onDeleteDesign={(row) => void onDeleteDesign(row)}
          onBlank={(opts) => openBlank(opts)}
          onNavigateTab={onNavigateTab}
          onOpenImport={(tab = 'local') => {
            setImportModalTab(tab);
            setImportModalOpen(true);
          }}
          onQuickDropFile={(file) => void handleQuickDropFile(file)}
        />
      ) : (
        <Suspense fallback={editorSkeleton}>
          <SouqDesignEditor
            key={editorKey}
            lang={lang}
            store={activeStore}
            credits={credits}
            template={null}
            design={design}
            designs={designs}
            initialImageUrl={imageUrl}
            initialLayers={layers}
            initialPages={initialPages}
            openOpts={openOpts}
            onBack={() => {
              setView('home');
              void refresh();
              onClose?.();
            }}
            onSaved={(row) => {
              setDesigns((prev) => [row, ...prev.filter((item) => item.id !== row.id)]);
              void refresh();
            }}
            onRefreshQuota={() => {
              void fetchStudioQuota(storeId)
                .then((q) => {
                  setCredits(Number(q.data.remaining_credits ?? 0));
                  setCreditsError(null);
                })
                .catch(() => {});
            }}
            onOpenDesign={(row) => void openDesign(row)}
            saveDesign={(payload) => saveStudioDesign(storeId, payload)}
          />
        </Suspense>
      )}

      <SouqDesignImportModal
        open={importModalOpen}
        initialTab={importModalTab}
        lang={lang}
        onClose={() => setImportModalOpen(false)}
        onImported={(result) => void handleImportResult(result)}
      />
    </div>
  );

  return overlay ? <div className="souqdesign-overlay">{body}</div> : body;
};
