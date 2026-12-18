import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Image as ImageIcon,
  Wand2,
  Download,
  FolderPlus,
  RefreshCw,
  History,
  Layers,
  Upload,
  Maximize2,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import {
  fetchStudioQuota,
  generateStudioImage,
  fetchStudioHistory,
  saveStudioImageToMedia,
  type StoreStudioQuota,
  type StudioGeneratedImage,
  type StudioHistoryItem,
} from '../../services/storeAiStudioApi';

type StudioMode =
  | 'product_photography'
  | 'text_to_image'
  | 'replace_bg'
  | 'lifestyle'
  | 'banner';

/** Live free tier only — other Gemini image models stay Coming Soon in UI. */
const FREE_STUDIO_MODEL_ID = 'gemini-2.5-flash-image';

function isFreeStudioModel(modelId: string): boolean {
  return modelId === FREE_STUDIO_MODEL_ID;
}

/** Holst global tokens — accent/CTA visible on chrome (not washed gray). */
const H = {
  ink: 'var(--text)',
  muted: 'var(--muted)',
  soft: 'var(--accent)',
  surface: 'var(--surface)',
  tint: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
  tintStrong: 'color-mix(in srgb, var(--accent) 22%, var(--surface))',
  border: 'var(--border)',
  borderAccent: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
  cta: 'var(--portal-cta)',
  ctaSolid: 'var(--portal-600, var(--accent))',
  field: 'color-mix(in srgb, var(--bg) 55%, var(--surface))',
  elev: 'var(--card-shadow, 0 1px 2px color-mix(in srgb, var(--portal-600) 8%, transparent), 0 8px 24px color-mix(in srgb, var(--portal-600) 8%, transparent))',
  elevSoft: '0 1px 2px color-mix(in srgb, var(--portal-600) 6%, transparent), 0 4px 14px color-mix(in srgb, var(--portal-600) 6%, transparent)',
} as const;

const panelStyle: React.CSSProperties = {
  background: 'var(--surface)',
  borderColor: H.borderAccent,
  color: 'var(--text)',
  boxShadow: H.elevSoft,
};

type PromptTemplate = { id: string; labelAr: string; labelEn: string; promptAr: string; promptEn: string };

/** Ready Saudi-commerce prompt packs — one language per locale (no EN/AR mix). */
const PROMPT_TEMPLATES: Record<StudioMode, PromptTemplate[]> = {
  product_photography: [
    {
      id: 'perfume',
      labelAr: 'عطر فاخر · رخام',
      labelEn: 'Luxury perfume · marble',
      promptAr:
        'زجاجة عطر عربية فاخرة فوق قاعدة رخام أسود مصقول، إضاءة استوديو ناعمة ذهبية، خلفية داكنة نظيفة، صورة منتجات تجارية عالية الدقة، بدون نص',
      promptEn:
        'Luxury Arabian perfume bottle on polished black marble pedestal, soft golden studio lighting, clean dark backdrop, commercial product photo, no text',
    },
    {
      id: 'coffee',
      labelAr: 'قهوة · كيس استوديو',
      labelEn: 'Coffee bag · studio',
      promptAr:
        'كيس قهوة محمص فاخر أمام خلفية خشبية دافئة، حبوب قهوة متناثرة، إضاءة ناعمة، تصوير منتجات سعودي تجاري، بدون شعارات وهمية',
      promptEn:
        'Premium roasted coffee bag on warm wood surface with scattered beans, soft box light, Saudi commercial product photography, no fake logos',
    },
    {
      id: 'jewelry',
      labelAr: 'مجوهرات · مخمل',
      labelEn: 'Jewelry · velvet',
      promptAr:
        'قطعة مجوهرات ذهبية على مخمل أخضر داكن، إضاءة ناعمة براقة، خلفية استوديو فاخرة، صورة منتج عالية الجودة، بدون نص',
      promptEn:
        'Gold jewelry piece on deep green velvet, soft sparkling studio light, luxury product shot, no text overlay',
    },
  ],
  text_to_image: [
    {
      id: 'national',
      labelAr: 'يوم وطني · هدية',
      labelEn: 'National Day · gift',
      promptAr:
        'صندوق هدايا أنيق بألوان أخضر وأبيض مستوحى من اليوم الوطني السعودي، شريط ساتان، خلفية استوديو نظيفة، بدون كتابة',
      promptEn:
        'Elegant Saudi National Day gift box in green and white, satin ribbon, clean studio backdrop, no lettering',
    },
    {
      id: 'dates',
      labelAr: 'تمر · صينية فاخرة',
      labelEn: 'Dates · luxury tray',
      promptAr:
        'صينية تمر فاخرة مرتبة بأناقة مع مكسرات، إضاءة دافئة، خلفية محايدة، تصوير طعام ومنتجات سعودي',
      promptEn:
        'Luxury dates tray arranged elegantly with nuts, warm ambient light, neutral backdrop, Saudi food product photography',
    },
    {
      id: 'skincare',
      labelAr: 'عناية بالبشرة · فلاتلاي',
      labelEn: 'Skincare · flat lay',
      promptAr:
        'منتجات عناية بالبشرة مرتبة بأناقة من الأعلى، خلفية رخامية فاتحة، إضاءة ناعمة طبيعية، بدون نص على العبوات',
      promptEn:
        'Skincare bottles flat lay on light marble, soft natural light, clean labels area without invented text',
    },
  ],
  replace_bg: [
    {
      id: 'marble',
      labelAr: 'خلفية رخام أبيض',
      labelEn: 'White marble stage',
      promptAr:
        'ضع المنتج على منصة رخام أبيض فاخرة مع ظلال ناعمة وخلفية استوديو فاتحة نظيفة',
      promptEn:
        'Place the product on a luxury white marble podium with soft shadows and a clean bright studio backdrop',
    },
    {
      id: 'desert',
      labelAr: 'رمل صحراء ناعم',
      labelEn: 'Soft desert sand',
      promptAr:
        'ضع المنتج فوق رمل صحراء ناعم بإضاءة غروب ذهبية وخلفية أفق سعودي هادئ',
      promptEn:
        'Stage the product on soft desert sand with golden sunset light and a calm Saudi horizon backdrop',
    },
    {
      id: 'minimal',
      labelAr: 'خلفية سادة ملونة',
      labelEn: 'Solid brand color',
      promptAr:
        'خلفية لون واحد ناعم بلون العلامة، ظل خفيف تحت المنتج، إضاءة استوديو متساوية',
      promptEn:
        'Solid soft brand-color backdrop, light product shadow, even studio lighting',
    },
  ],
  lifestyle: [
    {
      id: 'cafe',
      labelAr: 'مقهى سعودي',
      labelEn: 'Saudi café scene',
      promptAr:
        'المنتج على طاولة مقهى سعودي عصري مع ضوء نهار طبيعي وفنجان قهوة جانبي، أسلوب حياة واقعي',
      promptEn:
        'Product on a modern Saudi café table with natural daylight and a coffee cup nearby, realistic lifestyle',
    },
    {
      id: 'home',
      labelAr: 'منزل دافئ',
      labelEn: 'Warm home scene',
      promptAr:
        'المنتج في ركن منزلي دافئ مع إضاءة ناعمة وديكور بسيط سعودي معاصر',
      promptEn:
        'Product in a warm contemporary Saudi home corner with soft indoor light and simple décor',
    },
    {
      id: 'gift',
      labelAr: 'لحظة إهداء',
      labelEn: 'Gifting moment',
      promptAr:
        'مشهد إهداء أنيق للمنتج بين يدين، تغليف فاخر، إضاءة ناعمة احتفالية، بدون وجوه واضحة',
      promptEn:
        'Elegant gifting moment with hands presenting the product, luxury wrap, soft celebratory light, no clear faces',
    },
  ],
  banner: [
    {
      id: 'sale',
      labelAr: 'بنر تخفيضات',
      labelEn: 'Sale banner',
      promptAr:
        'بنر ترويجي أفقي عريض لمنتجات المتجر، مساحة نظيفة للنص لاحقاً، ألوان فيروزية وتيل، بدون كتابة داخل الصورة',
      promptEn:
        'Wide horizontal promo banner for store products, clean space for later text, teal brand colors, no lettering in image',
    },
    {
      id: 'ramadan',
      labelAr: 'بنر رمضان',
      labelEn: 'Ramadan banner',
      promptAr:
        'بنر رمضاني أنيق بأجواء ذهبية وهلال خفيف ومنتجات فاخرة، مساحة فارغة للنص، بدون حروف',
      promptEn:
        'Elegant Ramadan banner with soft gold ambiance, subtle crescent mood, luxury products, empty text space, no letters',
    },
    {
      id: 'hero',
      labelAr: 'هيرو المتجر',
      labelEn: 'Store hero',
      promptAr:
        'صورة هيرو عريضة لواجهة متجر إلكتروني سعودي، منتج بارز في المنتصف، خلفية متدرجة ناعمة، بدون شعارات وهمية',
      promptEn:
        'Wide storefront hero image for a Saudi ecommerce store, hero product centered, soft gradient backdrop, no fake logos',
    },
  ],
};

function studioPromptStorageKey(storeId: string, mode: StudioMode) {
  return `souq_ai_img_prompt:${storeId}:${mode}`;
}
function studioTemplateStorageKey(storeId: string, mode: StudioMode) {
  return `souq_ai_img_tpl:${storeId}:${mode}`;
}

function readIsolatedPrompt(storeId: string, mode: StudioMode): { prompt: string; templateId: string } {
  if (!storeId) return { prompt: '', templateId: '' };
  try {
    return {
      prompt: localStorage.getItem(studioPromptStorageKey(storeId, mode)) || '',
      templateId: localStorage.getItem(studioTemplateStorageKey(storeId, mode)) || '',
    };
  } catch {
    return { prompt: '', templateId: '' };
  }
}

function writeIsolatedPrompt(storeId: string, mode: StudioMode, prompt: string, templateId: string) {
  if (!storeId) return;
  try {
    localStorage.setItem(studioPromptStorageKey(storeId, mode), prompt);
    if (templateId) localStorage.setItem(studioTemplateStorageKey(storeId, mode), templateId);
    else localStorage.removeItem(studioTemplateStorageKey(storeId, mode));
  } catch {
    /* quiet */
  }
}

function templatePromptText(tpl: PromptTemplate, ar: boolean): string {
  return ar ? tpl.promptAr : tpl.promptEn;
}

export const StoreAiStudio: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const storeId = activeStore?.id || '';

  const [quota, setQuota] = useState<StoreStudioQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [historyItems, setHistoryItems] = useState<StudioHistoryItem[]>([]);
  const [activeMode, setActiveMode] = useState<StudioMode>('product_photography');

  const [prompt, setPrompt] = useState('');
  const [activeTemplateId, setActiveTemplateId] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [selectedAspect, setSelectedAspect] = useState<string>('1:1');
  const [selectedResolution] = useState<'1K' | '2K' | '4K'>('1K');
  const [selectedStyle, setSelectedStyle] = useState<string>('studio');

  const [productImageBase64, setProductImageBase64] = useState<string | null>(null);
  const [productImagePreview, setProductImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [generatedImage, setGeneratedImage] = useState<StudioGeneratedImage | null>(null);
  const [savingMedia, setSavingMedia] = useState(false);

  const t = useMemo(
    () => ({
      title: isAr ? 'استوديو الذكاء الاصطناعي لصور المنتجات' : 'AI Product Image Studio',
      subtitle: isAr
        ? 'توليد وتعديل صور منتجات متجرك بدقة عالية وبخلفيات تسويقية مخصصة للسوق السعودي'
        : 'Generate and edit high-impact commercial product imagery tailored for Saudi commerce',
      modes: {
        product_photography: isAr ? 'تصوير استوديو المنتجات' : 'Product Studio Photography',
        text_to_image: isAr ? 'توليد من الوصف' : 'Text to Image',
        replace_bg: isAr ? 'استبدال الخلفية' : 'Background Staging',
        lifestyle: isAr ? 'مشاهد أسلوب الحياة' : 'Lifestyle Scenes',
        banner: isAr ? 'بنرات ترويجية' : 'Marketing Banners',
      },
      credits: isAr ? 'الرصيد المتبقي' : 'Remaining Credits',
      dailyUsage: isAr ? 'استهلاك اليوم' : 'Daily Usage',
      monthlyUsage: isAr ? 'استهلاك الشهر' : 'Monthly Usage',
      generateBtn: isAr ? 'توليد الصورة' : 'Generate',
      generating: isAr ? 'جاري التوليد...' : 'Generating…',
      saveToMedia: isAr ? 'حفظ في المكتبة' : 'Save to Library',
      download: isAr ? 'تحميل' : 'Download',
      historyTitle: isAr ? 'الأجيال الأخيرة' : 'Recent generations',
      modesNav: isAr ? 'أنماط الاستوديو' : 'Studio modes',
      canvasEmpty: isAr ? 'ابدأ وصفاً لتظهر الصورة هنا' : 'Describe a scene to preview here',
    }),
    [isAr],
  );

  const loadQuota = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStudioQuota();
      setQuota(res.data);
      if (res.data.default_model) setSelectedModel(res.data.default_model);
      if (res.data.default_aspect) setSelectedAspect(res.data.default_aspect);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetchStudioHistory(1);
      setHistoryItems(res.data || []);
    } catch {
      /* quiet */
    }
  }, []);

  useEffect(() => {
    loadQuota();
    loadHistory();
  }, [loadQuota, loadHistory]);

  // Load prompt + template selection isolated per store_id + mode (never cross-tenant)
  useEffect(() => {
    const saved = readIsolatedPrompt(storeId, activeMode);
    setPrompt(saved.prompt);
    setActiveTemplateId(saved.templateId);
  }, [storeId, activeMode]);

  // Locale flip: if a ready image prompt is selected, swap to same template in the other language only
  useEffect(() => {
    if (!activeTemplateId) return;
    const tpl = (PROMPT_TEMPLATES[activeMode] || []).find((x) => x.id === activeTemplateId);
    if (!tpl) return;
    const next = templatePromptText(tpl, isAr);
    setPrompt(next);
    writeIsolatedPrompt(storeId, activeMode, next, activeTemplateId);
  }, [isAr]); // eslint-disable-line react-hooks/exhaustive-deps -- intentional locale-only rebind

  const applyImagePromptTemplate = (tpl: PromptTemplate) => {
    const text = templatePromptText(tpl, isAr);
    setPrompt(text);
    setActiveTemplateId(tpl.id);
    writeIsolatedPrompt(storeId, activeMode, text, tpl.id);
  };

  const handlePromptChange = (value: string) => {
    setPrompt(value);
    // Manual edit clears template selection so stores stay accurate
    setActiveTemplateId('');
    writeIsolatedPrompt(storeId, activeMode, value, '');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast(isAr ? 'حجم الملف يتجاوز 10 ميغابايت' : 'File exceeds 10MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setProductImageBase64(result);
      setProductImagePreview(result);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast(isAr ? 'يرجى كتابة وصف الصورة المطلوب توليدها' : 'Please provide a prompt description', 'error');
      return;
    }
    if (!quota?.ai_enabled || quota?.is_paused) {
      toast(quota?.pause_reason || (isAr ? 'خدمة الذكاء الاصطناعي موقوفة لهذا المتجر' : 'AI is paused for this store'), 'error');
      return;
    }
    if (quota?.remaining_credits <= 0) {
      toast(isAr ? 'نفد رصيد الذكاء الاصطناعي. يرجى طلب شحن رصيد.' : 'AI credits exhausted.', 'error');
      return;
    }

    setGenerating(true);
    try {
      const uploadAllowed =
        Boolean(quota?.features?.image_to_image || quota?.features?.background_replacement) &&
        (activeMode === 'replace_bg' || activeMode === 'lifestyle' || activeMode === 'product_photography');
      const res = await generateStudioImage({
        prompt: prompt.trim(),
        model_id: FREE_STUDIO_MODEL_ID,
        aspect_ratio: selectedAspect || undefined,
        image_size: selectedResolution,
        style: selectedStyle,
        action_type: activeMode,
        product_image_base64: uploadAllowed ? productImageBase64 || undefined : undefined,
      });
      if (res?.ok && res.image) {
        setGeneratedImage(res.image);
        if (res.quota) setQuota(res.quota);
        toast(isAr ? 'تم توليد الصورة بنجاح!' : 'Image generated successfully!', 'success');
        loadHistory();
      } else {
        toast(
          res?.message ||
            (isAr ? 'تعذر توليد الصورة. حاول مرة أخرى.' : 'Image generation failed. Please try again.'),
          'error',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast(
        msg || (isAr ? 'تعذر توليد الصورة. حاول مرة أخرى.' : 'Image generation failed. Please try again.'),
        'error',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToMedia = async () => {
    if (!generatedImage) return;
    setSavingMedia(true);
    try {
      const res = await saveStudioImageToMedia(generatedImage.id, 'ai-studio');
      if (res.ok) {
        toast(isAr ? 'تم حفظ الصورة بنجاح في مكتبة الوسائط.' : 'Saved to store media library.', 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSavingMedia(false);
    }
  };

  /** Only modes Master/API actually enabled — hide dead / Coming-Soon chrome. */
  const modeFeatureKey: Record<StudioMode, keyof StoreStudioQuota['features']> = {
    product_photography: 'product_photography',
    text_to_image: 'text_to_image',
    replace_bg: 'background_replacement',
    lifestyle: 'lifestyle_scenes',
    banner: 'promotional_banners',
  };

  const modeButtons = useMemo(() => {
    const features = quota?.features;
    if (!features) return [];
    const catalog: Array<{ id: StudioMode; label: string; icon: typeof Sparkles }> = [
      { id: 'product_photography', label: t.modes.product_photography, icon: Sparkles },
      { id: 'text_to_image', label: t.modes.text_to_image, icon: Wand2 },
      { id: 'replace_bg', label: t.modes.replace_bg, icon: Layers },
      { id: 'lifestyle', label: t.modes.lifestyle, icon: ImageIcon },
      { id: 'banner', label: t.modes.banner, icon: Maximize2 },
    ];
    return catalog.filter((m) => Boolean(features[modeFeatureKey[m.id]]));
  }, [quota?.features, t.modes]);

  const realModels = useMemo(
    () => (quota?.models || []).filter((m) => m.supports_image_generation || m.supports_image_editing),
    [quota?.models],
  );

  const freeModel = useMemo(
    () => realModels.find((m) => isFreeStudioModel(m.id)) || null,
    [realModels],
  );

  const realAspects = useMemo(() => {
    const allowed = (quota?.allowed_aspects || []).filter(Boolean);
    return allowed.length > 0 ? allowed : [];
  }, [quota?.allowed_aspects]);

  const canUploadProduct =
    Boolean(quota?.features?.image_to_image || quota?.features?.background_replacement) &&
    (activeMode === 'replace_bg' || activeMode === 'lifestyle' || activeMode === 'product_photography');

  // Keep active mode on a real enabled mode only
  useEffect(() => {
    if (modeButtons.length === 0) return;
    if (!modeButtons.some((m) => m.id === activeMode)) {
      setActiveMode(modeButtons[0].id);
    }
  }, [modeButtons, activeMode]);

  // Drop uploaded image when upload surface is not real for this mode/feature
  useEffect(() => {
    if (canUploadProduct) return;
    setProductImageBase64(null);
    setProductImagePreview(null);
  }, [canUploadProduct]);

  // Always lock to Free model — paid/pro models are Coming Soon
  useEffect(() => {
    if (!freeModel) {
      setSelectedModel('');
      return;
    }
    if (selectedModel !== freeModel.id) {
      setSelectedModel(freeModel.id);
    }
  }, [freeModel, selectedModel]);

  useEffect(() => {
    if (realAspects.length === 0) return;
    if (!realAspects.includes(selectedAspect)) {
      setSelectedAspect(realAspects[0]);
    }
  }, [realAspects, selectedAspect]);

  const selectStyle: React.CSSProperties = {
    background: H.field,
    color: 'var(--text)',
    borderColor: H.borderAccent,
    boxShadow: `inset 0 0 0 1px ${H.borderAccent}`,
  };

  const studioUnavailable =
    !loading &&
    (!!quota?.is_paused || !quota?.ai_enabled || modeButtons.length === 0 || !freeModel);

  if (loading && !quota) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-[420px] gap-3 rounded-[28px]"
        style={{ color: 'var(--muted)', background: 'var(--bg)' }}
      >
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-white"
          style={{
            background: 'var(--portal-cta)',
            backgroundColor: 'var(--portal-600, var(--accent))',
            boxShadow: H.elevSoft,
          }}
        >
          <RefreshCw className="w-5 h-5 animate-spin" />
        </div>
        <span className="text-sm font-medium tracking-tight" style={{ color: 'var(--muted)' }}>
          {isAr ? 'جاري تهيئة الاستوديو…' : 'Preparing studio…'}
        </span>
      </div>
    );
  }

  if (studioUnavailable) {
    return (
      <div
        className="max-w-[720px] mx-auto px-3 pb-14 font-[var(--font-ui)]"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          className="rounded-[22px] border p-8 sm:p-10 text-center space-y-3"
          style={{ background: H.surface, borderColor: H.border, boxShadow: H.elevSoft }}
        >
          <div
            className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center"
            style={{ background: H.field, color: H.muted }}
          >
            <ImageIcon className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold" style={{ color: H.ink }}>
            {isAr ? 'استوديو الصور غير متاح لهذا المتجر' : 'Image studio not available for this store'}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: H.muted }}>
            {quota?.pause_reason ||
              (isAr
                ? 'لا توجد نماذج أو ميزات مفعّلة من لوحة الماستر. عند التفعيل تظهر الأدوات الحقيقية هنا.'
                : 'No enabled models or image features from Master. Real tools appear here once activated.')}
          </p>
        </div>
      </div>
    );
  }

  const showModeRail = modeButtons.length > 1;

  return (
    <div
      className="max-w-[1280px] mx-auto px-2 sm:px-3 pb-14 font-[var(--font-ui)]"
      dir={isAr ? 'rtl' : 'ltr'}
      style={{ color: H.ink }}
    >
      <div
        className="rounded-[28px] p-4 sm:p-5 lg:p-6 space-y-5"
        style={{
          background: 'color-mix(in srgb, var(--accent) 5%, var(--bg))',
          color: 'var(--text)',
        }}
      >
        {/* Header — Holst CTA icon + accent quota chips */}
        <header
          className="rounded-[22px] border px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          style={{
            background: 'var(--surface)',
            borderColor: H.borderAccent,
            boxShadow: H.elev,
          }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white"
              style={{
                background: 'var(--portal-cta)',
                backgroundColor: 'var(--portal-600, var(--accent))',
                boxShadow: '0 4px 14px color-mix(in srgb, var(--portal-600) 35%, transparent)',
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight" style={{ color: 'var(--text)' }}>
                  {t.title}
                </h1>
                {activeStore?.name ? (
                  <span
                    className="text-[11px] px-2.5 py-1 rounded-full font-semibold truncate max-w-[220px]"
                    style={{
                      background: H.tint,
                      color: H.ctaSolid,
                      boxShadow: `inset 0 0 0 1px ${H.borderAccent}`,
                    }}
                  >
                    {activeStore.name}
                  </span>
                ) : null}
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed max-w-2xl" style={{ color: 'var(--muted)' }}>
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-stretch gap-2 shrink-0 flex-wrap">
            {[
              { label: t.credits, value: String(quota?.remaining_credits ?? 0) },
              {
                label: t.dailyUsage,
                value: `${quota?.daily_used ?? 0}/${quota?.daily_limit ?? 0}`,
              },
              {
                label: t.monthlyUsage,
                value: `${quota?.monthly_used ?? 0}/${quota?.monthly_limit ?? 0}`,
              },
            ].map((chip) => (
              <div
                key={chip.label}
                className="px-3.5 py-2 rounded-2xl min-w-[92px]"
                style={{
                  background: H.tint,
                  boxShadow: `inset 0 0 0 1px ${H.borderAccent}`,
                }}
              >
                <span className="text-[10px] font-medium block tracking-wide" style={{ color: 'var(--muted)' }}>
                  {chip.label}
                </span>
                <div
                  className="text-base font-bold tabular-nums tracking-tight"
                  style={{ color: H.ctaSolid }}
                >
                  {chip.value}
                </div>
              </div>
            ))}
          </div>
        </header>

        {/* Side rail + workspace — rail only when 2+ real modes */}
        <div
          className={`grid grid-cols-1 gap-4 lg:gap-5 items-start ${
            showModeRail ? 'lg:grid-cols-[210px_minmax(0,1fr)]' : ''
          }`}
        >
          {showModeRail ? (
            <nav
              className="rounded-[22px] border p-2.5 space-y-1.5 lg:sticky lg:top-3"
              style={{ background: 'var(--surface)', borderColor: H.borderAccent, boxShadow: H.elevSoft }}
              aria-label={t.modesNav}
            >
              <p
                className="px-2.5 pt-1.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: H.ctaSolid }}
              >
                {t.modesNav}
              </p>
              <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-0.5">
                {modeButtons.map((m) => {
                  const Icon = m.icon;
                  const isActive = activeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMode(m.id)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-semibold transition-all shrink-0 lg:w-full cursor-pointer text-start"
                      style={{
                        background: isActive ? H.tintStrong : 'transparent',
                        color: isActive ? H.ctaSolid : 'var(--text)',
                        boxShadow: isActive ? `inset 0 0 0 1px ${H.borderAccent}` : 'none',
                      }}
                    >
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={
                          isActive
                            ? {
                                background: 'var(--portal-cta)',
                                backgroundColor: 'var(--portal-600, var(--accent))',
                                color: '#fff',
                              }
                            : {
                                background: H.tint,
                                color: H.ctaSolid,
                                boxShadow: `inset 0 0 0 1px ${H.borderAccent}`,
                              }
                        }
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="leading-snug">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          ) : null}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-5 items-start min-w-0">
            {/* Composer */}
            <section
              className="xl:col-span-7 space-y-4 p-4 sm:p-5 rounded-[22px] border"
              style={panelStyle}
            >
              {canUploadProduct && (
                <div
                  className="space-y-2.5 p-3.5 rounded-2xl"
                  style={{ background: H.field, boxShadow: `inset 0 0 0 1px ${H.border}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium flex items-center gap-1.5" style={{ color: H.ink }}>
                      <Upload className="w-3.5 h-3.5" style={{ color: H.ctaSolid }} />
                      {isAr ? 'صورة المنتج (اختياري)' : 'Product image (optional)'}
                    </span>
                    {productImagePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setProductImageBase64(null);
                          setProductImagePreview(null);
                        }}
                        className="text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                        style={{ color: '#e11d48' }}
                      >
                        <Trash2 className="w-3 h-3" />
                        {isAr ? 'إزالة' : 'Remove'}
                      </button>
                    )}
                  </div>

                  {productImagePreview ? (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={productImagePreview}
                        alt=""
                        className="w-14 h-14 rounded-xl object-contain"
                        style={{ background: H.surface, boxShadow: `inset 0 0 0 1px ${H.border}` }}
                      />
                      <div className="text-xs" style={{ color: H.muted }}>
                        <p className="font-medium" style={{ color: H.ink }}>
                          {isAr ? 'تم الرفع' : 'Uploaded'}
                        </p>
                        <p>{isAr ? 'سيتم الحفاظ على هوية المنتج' : 'Product identity preserved'}</p>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-6 text-center cursor-pointer rounded-2xl border border-dashed transition-colors"
                        style={{
                        borderColor: H.borderAccent,
                        background: 'var(--surface)',
                        color: 'var(--text)',
                      }}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white"
                          style={{
                            background: 'var(--portal-cta)',
                            backgroundColor: 'var(--portal-600, var(--accent))',
                          }}
                        >
                          <Upload className="w-4 h-4" />
                        </span>
                        <p className="text-xs font-medium" style={{ color: H.ink }}>
                          {isAr ? 'ارفع صورة المنتج (PNG / JPEG · حتى 10MB)' : 'Upload product image (PNG / JPEG · up to 10MB)'}
                        </p>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </button>
                  )}
                </div>
              )}

              {/* Image prompts — above the box · store_id + mode + locale isolated */}
              <div
                className="space-y-2.5 rounded-2xl p-3.5"
                style={{
                  background: H.tint,
                  boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent)',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                    {isAr ? 'أوامر صور جاهزة (لهذا المتجر فقط)' : 'Ready image prompts (this store only)'}
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: H.ctaSolid }}>
                    {isAr ? 'اضغط → يملأ صندوق الوصف' : 'Tap → fills the prompt box'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(PROMPT_TEMPLATES[activeMode] || []).map((tpl) => {
                    const selected = activeTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyImagePromptTemplate(tpl)}
                        className={`px-3 py-2 rounded-xl text-[11px] font-semibold cursor-pointer transition-all border ${
                          selected ? 'unity-btn-primary border-transparent' : ''
                        }`}
                        style={
                          selected
                            ? undefined
                            : {
                                background: 'var(--surface)',
                                color: 'var(--text)',
                                borderColor: 'var(--border)',
                              }
                        }
                      >
                        {isAr ? tpl.labelAr : tpl.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                    {isAr ? 'وصف المشهد / أمر الصورة' : 'Scene / image prompt'}
                  </label>
                  <span className="text-[11px] tabular-nums font-semibold" style={{ color: H.muted }}>
                    {prompt.length}/2000
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={prompt}
                  onChange={(e) => handlePromptChange(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اختر أمر صورة جاهزاً أعلاه أو اكتب الوصف بالعربية فقط…'
                      : 'Pick a ready image prompt above or write your scene in English only…'
                  }
                  className="w-full p-3.5 rounded-2xl text-sm leading-relaxed focus:outline-none resize-none font-semibold"
                  style={{
                    background: H.surface,
                    color: H.ink,
                    boxShadow: `inset 0 0 0 1px ${H.border}`,
                  }}
                  dir={isAr ? 'rtl' : 'ltr'}
                />
              </div>

              <div className={`grid grid-cols-1 gap-2.5 ${realAspects.length > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                <div>
                  <label className="text-[11px] font-medium block mb-1.5" style={{ color: H.muted }}>
                    {isAr ? 'النموذج' : 'Model'}
                  </label>
                  <select
                    value={selectedModel || FREE_STUDIO_MODEL_ID}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (!isFreeStudioModel(next)) return;
                      setSelectedModel(next);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none"
                    style={selectStyle}
                  >
                    {realModels.map((m) => {
                      const free = isFreeStudioModel(m.id);
                      const base = isAr ? m.name_ar : m.name_en;
                      const label = free
                        ? `${base} · ${isAr ? 'مجاني' : 'Free'}`
                        : `${base} · ${isAr ? 'قريباً' : 'Coming Soon'}`;
                      return (
                        <option key={m.id} value={m.id} disabled={!free}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
                {realAspects.length > 0 ? (
                  <div>
                    <label className="text-[11px] font-medium block mb-1.5" style={{ color: H.muted }}>
                      {isAr ? 'الأبعاد' : 'Aspect'}
                    </label>
                    <select
                      value={selectedAspect}
                      onChange={(e) => setSelectedAspect(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none"
                      style={selectStyle}
                    >
                      {realAspects.map((ratio) => (
                        <option key={ratio} value={ratio}>
                          {ratio}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div>
                  <label className="text-[11px] font-medium block mb-1.5" style={{ color: H.muted }}>
                    {isAr ? 'الإضاءة' : 'Lighting'}
                  </label>
                  <select
                    value={selectedStyle}
                    onChange={(e) => setSelectedStyle(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-xs font-medium focus:outline-none"
                    style={selectStyle}
                  >
                    <option value="studio">{isAr ? 'استوديو ناعم' : 'Soft studio'}</option>
                    <option value="lifestyle">{isAr ? 'طبيعي دافئ' : 'Warm ambient'}</option>
                    <option value="cinematic">{isAr ? 'سينمائي' : 'Cinematic'}</option>
                    <option value="minimal">{isAr ? 'بسيط' : 'Minimal'}</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || !prompt.trim() || !selectedModel || (quota?.remaining_credits ?? 0) <= 0}
                className="unity-btn-primary w-full py-3.5 rounded-full font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-transform active:scale-[0.99]"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t.generating}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{t.generateBtn}</span>
                  </>
                )}
              </button>
            </section>

            {/* Canvas */}
            <section
              className="xl:col-span-5 space-y-3 p-4 sm:p-5 rounded-[22px] border"
              style={panelStyle}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: H.ink }}>
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center"
                    style={{
                      background: 'var(--portal-cta)',
                      backgroundColor: 'var(--portal-600, var(--accent))',
                      color: '#fff',
                    }}
                  >
                    <ImageIcon className="w-4 h-4" />
                  </span>
                  {isAr ? 'معاينة مباشرة' : 'Live preview'}
                </h3>
                {generatedImage && (
                  <span
                    className="text-[10px] px-2 py-1 rounded-full font-medium truncate max-w-[140px]"
                    style={{ background: H.field, color: H.muted }}
                  >
                    {generatedImage.model}
                  </span>
                )}
              </div>

              <div
                className="relative aspect-square w-full rounded-[20px] overflow-hidden flex items-center justify-center group"
                style={{ background: H.field, boxShadow: `inset 0 0 0 1px ${H.border}` }}
              >
                {generating ? (
                  <div className="flex flex-col items-center gap-3 p-6 text-center">
                    <div
                      className="w-14 h-14 rounded-full flex items-center justify-center animate-pulse text-white"
                      style={{
                        background: 'var(--portal-cta)',
                        backgroundColor: 'var(--portal-600, var(--accent))',
                        boxShadow: H.elevSoft,
                      }}
                    >
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                      {isAr ? 'جاري رسم المشهد…' : 'Rendering scene…'}
                    </span>
                    <span className="text-xs max-w-[220px]" style={{ color: H.muted }}>
                      {isAr ? 'إضاءة وعزل تجاري بدقة' : 'Commercial lighting & isolation'}
                    </span>
                  </div>
                ) : generatedImage ? (
                  <>
                    <img
                      src={generatedImage.url || generatedImage.preview_data_url}
                      alt={generatedImage.prompt}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex items-end justify-between">
                      <p className="text-xs text-white line-clamp-2 max-w-[70%]">{generatedImage.prompt}</p>
                      <a
                        href={generatedImage.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white backdrop-blur"
                        title={isAr ? 'عرض كامل' : 'Full view'}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3 p-6 text-center">
                    <div
                      className="w-14 h-14 rounded-full flex items-center justify-center"
                      style={{ background: H.surface, color: H.muted, boxShadow: H.elevSoft }}
                    >
                      <ImageIcon className="w-6 h-6 opacity-70" />
                    </div>
                    <p className="text-sm font-medium" style={{ color: H.ink }}>
                      {t.canvasEmpty}
                    </p>
                    <p className="text-xs max-w-[240px]" style={{ color: H.muted }}>
                      {isAr
                        ? 'اكتب الوصف ثم اضغط توليد'
                        : 'Write a prompt, then hit Generate'}
                    </p>
                  </div>
                )}
              </div>

              {generatedImage && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveToMedia}
                    disabled={savingMedia}
                    className="px-3 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{
                      background: H.tintStrong,
                      color: H.ctaSolid,
                      boxShadow: `inset 0 0 0 1px ${H.borderAccent}`,
                    }}
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>{savingMedia ? (isAr ? 'جاري الحفظ…' : 'Saving…') : t.saveToMedia}</span>
                  </button>
                  <a
                    href={generatedImage.url}
                    download={`product-ai-${Date.now()}.webp`}
                    className="unity-btn-primary px-3 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>{t.download}</span>
                  </a>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* History strip */}
        <section className="p-4 sm:p-5 rounded-[22px] border space-y-4" style={panelStyle}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: H.ink }}>
              <History className="w-4 h-4" style={{ color: H.ctaSolid }} />
              {t.historyTitle}
            </h2>
            <span className="text-xs font-medium" style={{ color: H.muted }}>
              {historyItems.length} {isAr ? 'عنصر' : 'items'}
            </span>
          </div>

          {historyItems.length === 0 ? (
            <div className="py-12 text-center text-xs font-medium" style={{ color: H.muted }}>
              {isAr ? 'لا يوجد سجل لهذا المتجر بعد' : 'No history for this store yet'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {historyItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="group relative aspect-square rounded-2xl overflow-hidden cursor-pointer transition-transform hover:scale-[1.02]"
                  style={{ background: H.field, boxShadow: H.elevSoft }}
                  onClick={() => {
                    setGeneratedImage({
                      id: item.id,
                      media_id: item.media_id || '',
                      url: item.image_url,
                      preview_data_url: item.image_url,
                      prompt: item.prompt,
                      model: item.model_id,
                      aspect_ratio: item.aspect_ratio,
                      action_type: item.action_type,
                      created_at: item.created_at,
                    });
                  }}
                >
                  <img
                    src={item.image_url}
                    alt={item.prompt}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end text-start">
                    <p className="text-[11px] text-white line-clamp-1 font-medium">{item.prompt}</p>
                    <span className="text-[9px] font-mono" style={{ color: 'color-mix(in srgb, var(--portal-400, #5eead4) 80%, white)' }}>
                      {item.model_id}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
