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
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { ModernSegmentedTabs } from '../common/ModernSegmentedTabs';
import { StoreAiPaymentModal } from './StoreAiPaymentModal';
import { fetchAiSuiteStatus, type AiSuiteStatus } from '../../services/storeAiSuiteApi';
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

export const StoreAiStudio: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [quota, setQuota] = useState<StoreStudioQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [historyItems, setHistoryItems] = useState<StudioHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activeMode, setActiveMode] = useState<StudioMode>('product_photography');

  // Form State
  const [prompt, setPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [selectedAspect, setSelectedAspect] = useState<string>('1:1');
  const [selectedResolution, setSelectedResolution] = useState<'1K' | '2K' | '4K'>('1K');
  const [selectedStyle, setSelectedStyle] = useState<string>('studio');

  // Product Image Upload (for background replacement / lifestyle staging)
  const [productImageBase64, setProductImageBase64] = useState<string | null>(null);
  const [productImagePreview, setProductImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Result state
  const [generatedImage, setGeneratedImage] = useState<StudioGeneratedImage | null>(null);
  const [savingMedia, setSavingMedia] = useState(false);
  const [modelPayOpen, setModelPayOpen] = useState(false);
  const [suitePay, setSuitePay] = useState<AiSuiteStatus | null>(null);

  // Translations
  const t = useMemo(() => ({
    title: isAr ? 'استوديو الذكاء الاصطناعي لصور المنتجات' : 'AI Product Image Studio',
    subtitle: isAr
      ? 'توليد وتعديل صور منتجات متجرك بدقة فائقة وبخلفيات تسويقية مخصصة للسوق السعودي عبر Google Gemini'
      : 'Generate and edit high-impact commercial product imagery tailored for Saudi commerce using Google Gemini',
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
    generateBtn: isAr ? 'توليد الصورة الآن' : 'Generate Image Now',
    generating: isAr ? 'جاري المعالجة والتوليد...' : 'Rendering with Gemini...',
    saveToMedia: isAr ? 'حفظ في مكتبة الوسائط' : 'Save to Media Library',
    download: isAr ? 'تحميل الصورة' : 'Download High-Res',
    historyTitle: isAr ? 'سجل الصور المولدة' : 'Recent AI Generations',
  }), [isAr]);

  const loadQuota = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStudioQuota(activeStore?.id);
      const models = (res.data.models || []).map((m) => {
        const lite = String(m.id).includes('flash-lite');
        const isFree = m.is_free ?? lite;
        const locked = m.locked ?? !isFree;
        return { ...m, is_free: isFree, locked, unlocked: m.unlocked ?? !locked, package_id: m.package_id ?? (isFree ? null : `model:${m.id}`) };
      });
      setQuota({ ...res.data, models });
      const preferred = models.find((m) => m.id === (res.data.default_model || 'gemini-3.1-flash-lite-image') && !m.locked)
        || models.find((m) => !m.locked)
        || models[0];
      if (preferred) setSelectedModel(preferred.id);
      if (res.data.default_aspect) {
        setSelectedAspect(res.data.default_aspect);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, activeStore?.id]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetchStudioHistory(1, activeStore?.id);
      setHistoryItems(res.data || []);
    } catch {
      // Quiet fail on history load
    } finally {
      setHistoryLoading(false);
    }
  }, [activeStore?.id]);

  useEffect(() => {
    loadQuota();
    loadHistory();
  }, [loadQuota, loadHistory]);

  // Handle local image upload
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

  // Run Generation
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

    const picked = (quota?.models || []).find((m) => m.id === (selectedModel || quota?.default_model));
    if (picked?.locked) {
      toast(
        isAr
          ? 'هذا النموذج مقفل. النموذج المجاني مفتوح، والمدفوع يُفتح بعد دفع إضافي وموافقة الماستر.'
          : 'This model is locked. The free model stays open. Paid models unlock after extra payment and Master approval.',
        'error',
      );
      if (picked.sell_price_sar && picked.sell_price_sar >= 1 && picked.lock_code !== 'provider_not_connected' && activeStore?.id) {
        void fetchAiSuiteStatus(activeStore.id)
          .then((s) => {
            setSuitePay(s);
            setModelPayOpen(true);
          })
          .catch(() => undefined);
      }
      return;
    }

    setGenerating(true);
    try {
      const res = await generateStudioImage({
        prompt: prompt.trim(),
        model_id: selectedModel,
        aspect_ratio: selectedAspect,
        image_size: selectedResolution,
        style: selectedStyle,
        action_type: activeMode,
        product_image_base64: productImageBase64 || undefined,
      }, activeStore?.id);

      if (res.ok) {
        setGeneratedImage(res.image);
        setQuota(res.quota);
        toast(isAr ? 'تم توليد الصورة بنجاح!' : 'Image generated successfully!', 'success');
        loadHistory();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setGenerating(false);
    }
  };

  // Save to Media Library
  const handleSaveToMedia = async () => {
    if (!generatedImage) return;
    setSavingMedia(true);
    try {
      const res = await saveStudioImageToMedia(generatedImage.id, 'ai-studio', activeStore?.id);
      if (res.ok) {
        toast(isAr ? 'تم حفظ الصورة بنجاح في مكتبة الوسائط.' : 'Saved to store media library.', 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSavingMedia(false);
    }
  };

  const panelStyle: React.CSSProperties = {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    color: 'var(--text)',
  };
  const fieldStyle: React.CSSProperties = {
    background: 'var(--bg, var(--surface))',
    borderColor: 'var(--border)',
    color: 'var(--text)',
  };
  const aspectOptions = [
    { id: '1:1', en: '1:1 Square / products', ar: '١:١ مربع / منتجات' },
    { id: '4:5', en: '4:5 Portrait / Instagram', ar: '٤:٥ عمودي / إنستغرام' },
    { id: '9:16', en: '9:16 Story', ar: '٩:١٦ طولي / ستوري' },
    { id: '16:9', en: '16:9 Wide / banners', ar: '١٦:٩ عريض / بنرات' },
    { id: '21:9', en: '21:9 Cinema / hero', ar: '٢١:٩ سينمائي / هيرو' },
  ];

  if (loading && !quota) {
    return (
      <div className="u-ai-studio-page flex flex-col items-center justify-center min-h-[400px] gap-3">
        <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
        <span className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          {isAr ? 'جاري تهيئة استوديو الصور...' : 'Initializing AI Image Studio...'}
        </span>
      </div>
    );
  }

  return (
    <div
      className="u-ai-studio-page space-y-5 max-w-7xl mx-auto px-0 sm:px-1 pb-12 min-w-0"
      dir={isAr ? 'rtl' : 'ltr'}
      style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
    >
      <div className="u-ai-panel relative overflow-hidden rounded-2xl border p-5 sm:p-6 shadow-xs" style={panelStyle}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                  borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                  color: 'var(--accent)',
                }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight min-w-0 flex flex-wrap items-center gap-2">
                <span className="truncate">{t.title}</span>
                <span
                  className="text-[11px] px-2 py-0.5 rounded-full font-bold border"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                    borderColor: 'var(--border)',
                    color: 'var(--accent)',
                  }}
                >
                  {isAr ? activeStore?.nameAr || activeStore?.name || 'المتجر' : activeStore?.name || 'Store'}
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm max-w-2xl leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full lg:w-auto lg:min-w-[22rem]">
            <div className="p-3 rounded-xl border min-w-0" style={panelStyle}>
              <span className="text-[11px] font-bold block truncate" style={{ color: 'var(--muted)' }}>
                {t.credits}
              </span>
              <div className="text-2xl font-black tabular-nums" style={{ color: 'var(--accent)' }}>
                {quota?.remaining_credits ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-xl border min-w-0" style={panelStyle}>
              <span className="text-[11px] font-bold block truncate" style={{ color: 'var(--muted)' }}>
                {t.dailyUsage}
              </span>
              <div className="text-base font-black tabular-nums">
                {quota?.daily_used ?? 0} / {quota?.daily_limit ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-xl border min-w-0" style={panelStyle}>
              <span className="text-[11px] font-bold block truncate" style={{ color: 'var(--muted)' }}>
                {t.monthlyUsage}
              </span>
              <div className="text-base font-black tabular-nums">
                {quota?.monthly_used ?? 0} / {quota?.monthly_limit ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ModernSegmentedTabs
        value={activeMode}
        onChange={(id) => setActiveMode(id as StudioMode)}
        aria-label={isAr ? 'وضع الاستوديو' : 'Studio mode'}
        items={[
          { id: 'product_photography', label: t.modes.product_photography, icon: Sparkles },
          { id: 'text_to_image', label: t.modes.text_to_image, icon: Wand2 },
          ...(quota?.features?.background_replacement !== false
            ? [{ id: 'replace_bg' as const, label: t.modes.replace_bg, icon: Layers }]
            : []),
          ...(quota?.features?.lifestyle_scenes !== false
            ? [{ id: 'lifestyle' as const, label: t.modes.lifestyle, icon: ImageIcon }]
            : []),
          ...(quota?.features?.promotional_banners !== false
            ? [{ id: 'banner' as const, label: t.modes.banner, icon: Maximize2 }]
            : []),
        ].filter((item) => {
          if (item.id === 'product_photography') return quota?.features?.product_photography !== false;
          if (item.id === 'text_to_image') return quota?.features?.text_to_image !== false;
          return true;
        })}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="u-ai-panel lg:col-span-7 space-y-5 p-5 sm:p-6 rounded-2xl border shadow-xs" style={panelStyle}>
          {(activeMode === 'replace_bg' || activeMode === 'lifestyle' || activeMode === 'product_photography') && (
            <div
              className="space-y-2 p-4 rounded-xl border border-dashed"
              style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--accent) 5%, var(--surface))' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  {isAr ? 'صورة المنتج الأصلية (اختياري للدمج والعزل)' : 'Product image (optional for staging and cutout)'}
                </span>
                {productImagePreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductImageBase64(null);
                      setProductImagePreview(null);
                    }}
                    className="text-[11px] hover:underline flex items-center gap-1 cursor-pointer"
                    style={{ color: '#e11d48' }}
                  >
                    <Trash2 className="w-3 h-3" />
                    {isAr ? 'إزالة الصورة' : 'Remove image'}
                  </button>
                )}
              </div>

              {productImagePreview ? (
                <div className="flex items-center gap-3 pt-2">
                  <img
                    src={productImagePreview}
                    alt={isAr ? 'معاينة المنتج' : 'Product preview'}
                    className="w-16 h-16 rounded-lg object-contain border"
                    style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                  />
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                    <p className="font-bold" style={{ color: 'var(--text)' }}>
                      {isAr ? 'تم تحميل صورة المنتج بنجاح' : 'Product uploaded'}
                    </p>
                    <p>{isAr ? 'سيتم الحفاظ على أبعاد وشعار المنتج بدقة' : 'Product proportions and identity preserved'}</p>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="py-5 text-center cursor-pointer rounded-lg transition-colors"
                >
                  <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                    {isAr ? 'انقر هنا لرفع صورة المنتج (PNG أو JPEG حتى 10MB)' : 'Click to upload product image (PNG/JPEG up to 10MB)'}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold">
                {isAr ? 'وصف المشهد الإعلاني والمحتوى المطلوب' : 'Scene Description & Prompt'}
              </label>
              <span className="text-[11px] font-mono" style={{ color: 'var(--muted)' }}>
                {prompt.length} / 2000
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={2000}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: علبة عطر فاخرة فوق منصة من الرخام الأسود مع إضاءة خافتة ذهبية وخلفية استوديو ناعمة...'
                  : 'Example: Luxury Arabian perfume bottle on a polished black marble pedestal with golden softbox ambient lighting...'
              }
              className="w-full p-3.5 rounded-xl border text-sm leading-relaxed outline-none"
              style={fieldStyle}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'نموذج الذكاء الاصطناعي' : 'AI Model'}
              </label>
              <select
                value={selectedModel || quota?.default_model || ''}
                onChange={(e) => setSelectedModel(e.target.value)}
                disabled={!quota?.models?.length}
                className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none disabled:opacity-60"
                style={fieldStyle}
              >
                {(quota?.models || []).length === 0 ? (
                  <option value="">
                    {isAr ? 'لا نماذج مفعّلة — راجع الماستر' : 'No models enabled — check Master'}
                  </option>
                ) : (
                  (quota?.models || []).map((m) => {
                    const priceBit = m.is_free
                      ? isAr
                        ? 'مجاني'
                        : 'Free'
                      : m.sell_price_sar && m.sell_price_sar >= 1
                        ? `${m.sell_price_sar} SAR`
                        : isAr
                          ? 'بانتظار سعر الماستر'
                          : 'Master price pending';
                    const lockBit = m.locked ? (isAr ? 'مقفل' : 'Locked') : isAr ? 'مفتوح' : 'Open';
                    return (
                      <option key={m.id} value={m.id}>
                        {isAr ? m.name_ar : m.name_en} · {priceBit} · {lockBit}
                      </option>
                    );
                  })
                )}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'نسبة الأبعاد' : 'Aspect Ratio'}
              </label>
              <select
                value={selectedAspect}
                onChange={(e) => setSelectedAspect(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none"
                style={fieldStyle}
              >
                {aspectOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isAr ? opt.ar : opt.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'نمط الإضاءة' : 'Lighting Style'}
              </label>
              <select
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border text-xs font-semibold outline-none"
                style={fieldStyle}
              >
                <option value="studio">{isAr ? 'استوديو تجاري ناعم' : 'Soft Studio Box'}</option>
                <option value="lifestyle">{isAr ? 'طبيعي دافئ سعودي' : 'Warm Saudi Ambient'}</option>
                <option value="cinematic">{isAr ? 'سينمائي درامي' : 'Dramatic Cinematic'}</option>
                <option value="minimal">{isAr ? 'بسيط وعصري' : 'Clean Minimal'}</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || !prompt.trim()}
            aria-busy={generating}
            className="unity-btn-primary w-full py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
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
        </div>

        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="u-ai-panel p-5 rounded-2xl border shadow-xs space-y-4" style={panelStyle}>
            <h3 className="text-sm font-black flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">{isAr ? 'لوحة المعاينة المباشرة' : 'Live Canvas Preview'}</span>
              </span>
              {generatedImage && (
                <span className="text-[10px] px-2 py-0.5 rounded font-mono truncate max-w-[9rem]" style={{ color: 'var(--accent)' }}>
                  {generatedImage.model}
                </span>
              )}
            </h3>

            <div
              className="relative aspect-square w-full rounded-xl border overflow-hidden flex items-center justify-center"
              style={{ background: 'color-mix(in srgb, var(--accent) 5%, var(--surface))', borderColor: 'var(--border)' }}
            >
              {generating ? (
                <div className="flex flex-col items-center gap-3 p-6 text-center">
                  <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--accent)' }} />
                  <span className="text-xs font-bold">
                    {isAr ? 'جاري رسم المشهد بواسطة جيميني...' : 'Rendering with Gemini AI...'}
                  </span>
                </div>
              ) : generatedImage ? (
                <img
                  src={generatedImage.url || generatedImage.preview_data_url}
                  alt={generatedImage.prompt}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 p-6 text-center" style={{ color: 'var(--muted)' }}>
                  <ImageIcon className="w-10 h-10 opacity-40" />
                  <p className="text-xs font-bold">
                    {isAr ? 'لم يتم توليد أي صورة بعد في هذه الجلسة' : 'No image generated yet in this session'}
                  </p>
                  <p className="text-[11px] max-w-xs">
                    {isAr ? 'اكتب وصف المشهد وانقر على زر التوليد لتشاهد النتيجة هنا فوراً' : 'Write a prompt and trigger generation to view results here'}
                  </p>
                </div>
              )}
            </div>

            {generatedImage && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveToMedia}
                  disabled={savingMedia}
                  className="px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>{savingMedia ? (isAr ? 'جاري الحفظ...' : 'Saving...') : t.saveToMedia}</span>
                </button>
                <a
                  href={generatedImage.url}
                  download={`product-ai-${Date.now()}.webp`}
                  className="unity-btn-primary px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 text-center"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.download}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="u-ai-panel p-5 sm:p-6 rounded-2xl border space-y-4" style={panelStyle}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-black flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {t.historyTitle}
          </h2>
          <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {historyItems.length} {isAr ? 'صورة في السجل' : 'items recorded'}
          </span>
        </div>

        {historyLoading ? (
          <div className="py-10 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'جاري تحميل السجل...' : 'Loading history...'}
          </div>
        ) : historyItems.length === 0 ? (
          <div className="py-10 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا يوجد سجل سابق لهذا المتجر' : 'No generation history recorded yet'}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {historyItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="group relative aspect-square rounded-xl border overflow-hidden shadow-sm cursor-pointer"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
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
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </button>
            ))}
          </div>
        )}
      </div>
      {modelPayOpen && activeStore?.id ? (
        <StoreAiPaymentModal
          isOpen={modelPayOpen}
          onClose={() => setModelPayOpen(false)}
          isAr={isAr}
          storeId={activeStore.id}
          packages={(() => {
            const selected = (quota?.models || []).find((m) => m.id === (selectedModel || quota?.default_model));
            if (!selected?.package_id || !selected.sell_price_sar) return suitePay?.payment_packages || [];
            return [
              {
                id: selected.package_id,
                level: 'low',
                label_en: selected.name_en || selected.id,
                label_ar: selected.name_ar || selected.id,
                price_sar: selected.sell_price_sar,
                includes_en: 'Extra model unlock after Master approval',
                includes_ar: 'فتح النموذج الإضافي بعد موافقة الماستر',
              },
            ];
          })()}
          bankDetails={suitePay?.bank_transfer_details}
          onlinePayment={suitePay?.online_payment ?? null}
          trial={suitePay?.trial ?? null}
          onPaymentSuccess={() => {
            setModelPayOpen(false);
            toast(
              isAr ? 'تم إرسال طلب الدفع — بانتظار موافقة الماستر' : 'Payment submitted — waiting for Master approval',
              'success',
            );
          }}
        />
      ) : null}
    </div>
  );
};
