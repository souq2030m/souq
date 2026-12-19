import React, { useMemo, useState } from 'react';
import type {
  CanvaEditorKind,
  CanvaHomeLaunch,
  CanvaSavePayload,
} from '../CanvaImageStudioModal';
import { CanvaStudioHome, type CanvaHomeOpenTarget } from '../CanvaStudioHome';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { adoptServerStudioDesignId, getMyCanvaTemplate, saveMyCanvaTemplate } from '../../../services/canvaMyTemplates';
import { optimizeCanvaThumb } from '../../../services/canvaStudioPreview';
import { saveStudioDesign, type StudioEditorType } from '../../../services/storeStudioDesigns';
import { isApiEnabled } from '../../../api/client';

// Lazy-load the heavy ~400KB design editor modal so Canva Home renders instantly
const CanvaImageStudioModal = React.lazy(() =>
  import('../CanvaImageStudioModal').then((m) => ({ default: m.CanvaImageStudioModal }))
);

type Props = {
  editorKind?: CanvaEditorKind;
  onNavigateTab?: (tab: string) => void;
};

/** Store Canva — SAME editor as Master. Save = this store_id only (Media + Canva library). */
export const SharedCanvaEditorPage: React.FC<Props> = ({ editorKind, onNavigateTab }) => {
  const { activeStore, addMediaAsset, currentProducts } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const [view, setView] = useState<'home' | 'editor'>('home');
  const [homeLaunch, setHomeLaunch] = useState<CanvaHomeLaunch | null>(null);
  const [homeRefreshNonce, setHomeRefreshNonce] = useState(0);

  // Background idle prefetch: download editor chunk while user browses templates
  React.useEffect(() => {
    let timer: number | undefined;
    if (typeof window !== 'undefined') {
      timer = window.setTimeout(() => {
        void import('../CanvaImageStudioModal');
      }, 1200);
    }
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const previewProduct = useMemo(() => {
    const p = currentProducts?.[0];
    if (!p) return null;
    return {
      name: p.name,
      nameAr: p.nameAr,
      price: p.discountedPrice ?? p.price,
      category: p.category,
      categoryAr: p.categoryAr,
    };
  }, [currentProducts]);

  const activeImageUrl = useMemo(() => {
    const p = currentProducts?.[0];
    return String(p?.image || p?.imageUrl || activeStore?.logo || '');
  }, [currentProducts, activeStore?.logo]);

  if (!activeStore) {
    return (
      <div className="p-8 text-sm text-muted">
        {isAr ? 'لا يوجد متجر نشط.' : 'No active store.'}
      </div>
    );
  }

  const saveToThisStoreOnly = async (payload: CanvaSavePayload): Promise<string | undefined> => {
    const slug =
      payload.title.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-').replace(/^-+|-+$/g, '') ||
      'studio-design';
    // Prefer the canvas composite already built in the editor (icons + text + images).
    const thumb =
      payload.previewDataUrl ||
      (await optimizeCanvaThumb(payload.dataUrl, {
        forHome: true,
        maxSide: 720,
        format: 'image/jpeg',
        quality: 0.94,
      })) ||
      payload.dataUrl;
    addMediaAsset({
      fileName: `${slug}.png`,
      originalUrl: payload.dataUrl,
      optimizedUrl: payload.dataUrl,
      webpUrl: payload.dataUrl,
      thumbnailUrl: thumb,
      fileType: 'image',
      mimeType: 'image/png',
      fileSize: Math.round(payload.dataUrl.length * 0.72),
      width: payload.width,
      height: payload.height,
      title: payload.title,
      altText: `${payload.title} - ${activeStore.name}`,
      caption: isAr
        ? `تصميم من استوديو المنصة — ${activeStore.name}`
        : `Created in platform design studio — ${activeStore.name}`,
      folder: 'marketing',
      tags: ['ksa-template', 'studio', activeStore.slug],
      processingStatus: 'ready',
      optimizationStatus: 'optimized',
      source: 'upload',
    });

    let savedTemplateId: string | undefined;
    try {
      const existing = payload.id ? await getMyCanvaTemplate(activeStore.id, payload.id) : null;
      const keepCover = Boolean(existing?.customCover && existing.previewDataUrl);
      // Always persist as studio — Continue designing shows full composite thumb.
      const row = await saveMyCanvaTemplate({
        id: payload.id,
        storeId: activeStore.id,
        category: payload.category,
        nameEn: payload.title || 'My design',
        nameAr: payload.title || 'تصميمي',
        width: payload.width,
        height: payload.height,
        source: 'studio',
        layers: payload.layers,
        layerCount: payload.layers?.length || undefined,
        previewDataUrl: keepCover ? existing?.previewDataUrl : thumb,
        customCover: keepCover || undefined,
      });
      savedTemplateId = row.id;
      setHomeRefreshNonce((n) => n + 1);
    } catch {
      /* Media still saved; template quota may be full */
    }

    let dbSaved = !isApiEnabled();
    if (isApiEnabled()) {
      try {
        const editorType: StudioEditorType =
          editorKind ||
          (payload.category === 'logo'
            ? 'logo'
            : payload.category === 'product'
              ? 'product_card'
              : 'banner');
        const row = await saveStudioDesign(activeStore.id, {
          id: savedTemplateId || payload.id || undefined,
          editor_type: editorType,
          category: payload.category,
          title: payload.title || 'Design',
          width: payload.width,
          height: payload.height,
          design_json: {
            ...(payload.designJson || {}),
            previewDataUrl: thumb,
          },
          source: 'studio',
        });
        if (savedTemplateId && row.id && row.id !== savedTemplateId) {
          await adoptServerStudioDesignId(activeStore.id, savedTemplateId, row.id);
          savedTemplateId = row.id;
        }
        dbSaved = true;
      } catch {
        toast(
          isAr ? 'التصميم محلياً محفوظ، قاعدة البيانات لم تتحدث.' : 'Saved on this device. Store database did not update.',
          'error',
        );
      }
    }

    if (dbSaved) {
      toast(
        isAr
          ? 'تم الحفظ في وسائط ومتجر التصميم لهذا المتجر فقط.'
          : 'Saved to Media + Canva library for this store only.',
        'success',
      );
    }
    return savedTemplateId;
  };

  const openFromHome = (target: CanvaHomeOpenTarget) => {
    const key = `home-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (target.kind === 'premade') {
      setHomeLaunch({ key, premadeId: target.template.id });
    } else if (target.kind === 'mine') {
      setHomeLaunch({ key, myTemplate: target.template });
    } else if (target.kind === 'import') {
      setHomeLaunch({
        key,
        openImport: true,
        importFile: target.file,
        blank: {
          width: 1080,
          height: 1080,
          blankId: 'blank-square',
          label: isAr ? 'استيراد قالب' : 'Import template',
        },
      });
    } else if (target.kind === 'fonts') {
      setHomeLaunch({
        key,
        openFonts: true,
        blank: {
          width: 1080,
          height: 1080,
          blankId: 'blank-square',
          label: isAr ? 'الخطوط' : 'Fonts',
        },
      });
    } else {
      setHomeLaunch({
        key,
        blank: {
          width: target.width,
          height: target.height,
          blankId: target.blankId,
          label: target.label,
        },
      });
    }
    setView('editor');
  };

  if (view === 'home' && !editorKind) {
    return (
      <CanvaStudioHome
        store={activeStore}
        isAr={isAr}
        activeImageUrl={activeImageUrl || undefined}
        previewProduct={previewProduct}
        onOpenEditor={openFromHome}
        refreshNonce={homeRefreshNonce}
      />
    );
  }

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden">
      <React.Suspense
        fallback={
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-slate-500">
            <div className="w-8 h-8 rounded-full border-3 border-amber-500 border-t-transparent animate-spin" />
            <p className="text-xs font-bold text-slate-400">
              {isAr ? 'جاري تجهيز استوديو التصميم…' : 'Preparing Design Studio…'}
            </p>
          </div>
        }
      >
        <CanvaImageStudioModal
          key={homeLaunch?.key || `editor-${editorKind || 'full'}`}
          isOpen
          variant="page"
          editorKind={editorKind}
          lockCategory={Boolean(editorKind)}
          homeLaunch={homeLaunch}
          onClose={() => {
            if (editorKind) {
              onNavigateTab?.('canva');
              return;
            }
            setHomeLaunch(null);
            setView('home');
          }}
          initialAsset={null}
          onOpenSocialHub={() => onNavigateTab?.('social')}
          onSaveNewAsset={(dataUrl, title, width, height) => {
            void saveToThisStoreOnly({
              dataUrl,
              title,
              width,
              height,
              category: 'banner',
              layers: [],
              designJson: {},
              source: 'studio',
            });
          }}
          onSaveDesignPayload={(payload) => saveToThisStoreOnly(payload)}
          onSaveComplete={() => setHomeRefreshNonce((n) => n + 1)}
        />
      </React.Suspense>
    </div>
  );
};
