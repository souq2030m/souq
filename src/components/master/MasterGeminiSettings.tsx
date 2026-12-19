import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  KeyRound,
  Layers,
  Image as ImageIcon,
  Sliders,
  DollarSign,
  BarChart3,
  FileCode2,
  Settings,
  RefreshCw,
  Save,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Copy,
  Plus,
  Edit,
  Trash2,
  PauseCircle,
  PlayCircle,
  Activity,
  Zap,
  ShieldCheck,
  Cpu,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Download,
  Search,
  Filter,
} from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { GlobalModal } from '../common/GlobalModal';
import { MasterHubTabs } from './MasterHubTabs';
import {
  fetchGeminiSettings,
  saveGeminiSettings,
  testGeminiConnection,
  updateGeminiApiKey,
  fetchGeminiModels,
  refreshGeminiModels,
  updateGeminiModel,
  fetchAiModelUnlocks,
  approveAiModelUnlock,
  fetchMerchantLimits,
  updateMerchantLimit,
  adjustMerchantCredits,
  fetchPricingOverview,
  fetchAiApiPackages,
  updateAiApiPackage,
  fetchAiAddonPrices,
  updateAiAddonPrice,
  updateOpenAiSellSettings,
  fetchAiApiStoreGates,
  updateAiApiStoreGate,
  fetchAnalytics,
  fetchApiLogs,
  fetchMasterHistory,
  type GeminiProviderInfo,
  type GeminiApiKeyInfo,
  type GeminiProviderConfig,
  type GeminiModelRow,
  type MerchantLimitRow,
  type AiApiPackageRow,
  type AiApiStoreGateRow,
  type PricingOverview,
  type AnalyticsOverview,
  type ApiLogRow,
  type HistoryRow,
} from '../../services/masterGeminiApi';

export type GeminiSettingsTab =
  | 'general'
  | 'api_config'
  | 'models'
  | 'image_settings'
  | 'merchant_limits'
  | 'packages'
  | 'pricing'
  | 'analytics'
  | 'logs'
  | 'advanced';

const PACKAGE_FEATURE_TOGGLES: Array<{
  key: keyof AiApiPackageRow;
  en: string;
  ar: string;
}> = [
  { key: 'feat_chat', en: 'Chat', ar: 'الدردشة' },
  { key: 'feat_customer_support', en: 'Customer Support', ar: 'دعم العملاء' },
  { key: 'feat_images', en: 'Images', ar: 'الصور' },
  { key: 'feat_video', en: 'Video', ar: 'الفيديو' },
  { key: 'feat_voice', en: 'Voice', ar: 'الصوت' },
  { key: 'feat_video_coming_soon', en: 'Video Coming Soon', ar: 'فيديو قريباً' },
  { key: 'feat_voice_coming_soon', en: 'Voice Coming Soon', ar: 'صوت قريباً' },
  { key: 'feat_fix_assistant', en: 'Fix Assistant', ar: 'مساعد الإصلاح' },
  { key: 'feat_automation', en: 'Automation', ar: 'الأتمتة' },
  { key: 'feat_product_copy', en: 'Product Copy', ar: 'نصوص المنتجات' },
];

interface MasterGeminiSettingsProps {
  initialTab?: GeminiSettingsTab;
}

export const MasterGeminiSettings: React.FC<MasterGeminiSettingsProps> = ({ initialTab = 'general' }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<GeminiSettingsTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Core Data
  const [provider, setProvider] = useState<GeminiProviderInfo | null>(null);
  const [apiKeyInfo, setApiKeyInfo] = useState<GeminiApiKeyInfo | null>(null);
  const [config, setConfig] = useState<GeminiProviderConfig | null>(null);
  const [models, setModels] = useState<GeminiModelRow[]>([]);
  const [modelUnlocks, setModelUnlocks] = useState<Array<Record<string, unknown>>>([]);
  const [openaiReady, setOpenaiReady] = useState(false);
  const [merchants, setMerchants] = useState<MerchantLimitRow[]>([]);
  const [pricing, setPricing] = useState<PricingOverview | null>(null);
  const [packages, setPackages] = useState<AiApiPackageRow[]>([]);
  const [addonPrices, setAddonPrices] = useState<Array<{ id: string; name_en: string; name_ar: string; price_sar: number }>>([]);
  const [openaiMargin, setOpenaiMargin] = useState<string>('');
  const [openaiFx, setOpenaiFx] = useState<string>('');
  const [storeGates, setStoreGates] = useState<AiApiStoreGateRow[]>([]);
  const [savingPackageId, setSavingPackageId] = useState<string | null>(null);
  const [savingGateStoreId, setSavingGateStoreId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [logs, setLogs] = useState<ApiLogRow[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);

  // Sub-features state
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantLimitRow | null>(null);
  const [creditAmount, setCreditAmount] = useState(50);
  const [creditReason, setCreditReason] = useState('Manual bonus allowance');
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'today' | '7d' | '30d'>('30d');
  const [merchantSearch, setMerchantSearch] = useState('');

  // Translations
  const t = useMemo(() => ({
    title: isAr ? 'إدارة الذكاء الاصطناعي من جوجل جيميني' : 'Google Gemini AI Management',
    subtitle: isAr
      ? 'لوحة التحكم المتكاملة للمزود الذكي: النماذج الرسمية، إعدادات التوليد، حدود التجار، والتكلفة الفعلية'
      : 'Comprehensive Google Gemini AI configuration: official models, image studio settings, merchant quotas, and actual usage pricing',
    tabs: {
      general: isAr ? 'الإعدادات العامة' : 'General Settings',
      api_config: isAr ? 'تهيئة واجهة البرمجة' : 'API Configuration',
      models: isAr ? 'نماذج الذكاء الاصطناعي' : 'AI Models',
      image_settings: isAr ? 'إعدادات توليد الصور' : 'Image Generation',
      merchant_limits: isAr ? 'حدود وأرصدة التجار' : 'Merchant Limits & Credits',
      packages: isAr ? 'باقات API (أساسي / احترافي / فائق)' : 'API Packages (Basic / Pro / Ultra)',
      pricing: isAr ? 'الأسعار وإدارة التكلفة' : 'Pricing & Costs',
      analytics: isAr ? 'تحليلات الاستخدام' : 'Usage Analytics',
      logs: isAr ? 'سجلات النظام والأخطاء' : 'API Logs & Errors',
      advanced: isAr ? 'إعدادات متقدمة' : 'Advanced Settings',
    },
    save: isAr ? 'حفظ التغييرات' : 'Save Changes',
    saving: isAr ? 'جاري الحفظ...' : 'Saving...',
    testConn: isAr ? 'اختبار الاتصال المباشر' : 'Test API Connection',
    testing: isAr ? 'جاري الاختبار...' : 'Testing...',
    connected: isAr ? 'متصل بنجاح' : 'Connected',
    disconnected: isAr ? 'غير متصل' : 'Disconnected',
    statusActive: isAr ? 'نشط' : 'Active',
    statusDisabled: isAr ? 'معطل' : 'Disabled',
    statusMaint: isAr ? 'صيانة' : 'Maintenance',
  }), [isAr]);

  const [loadError, setLoadError] = useState<string | null>(null);

  const defaultConfig = useMemo<GeminiProviderConfig>(
    () => ({
      id: 'cfg-gemini-local-fallback',
      provider_id: 'provider-gemini',
      enabled: false,
      default_model: 'gemini-2.5-flash-image',
      default_text_model: 'gemini-flash-latest',
      default_image_model: 'gemini-2.5-flash-image',
      default_language: 'ar',
      default_image_quality: 'balanced',
      default_aspect_ratio: '1:1',
      max_image_resolution: '2K',
      default_generation_mode: 'text_to_image',
      feature_text_to_image: true,
      feature_image_to_image: true,
      feature_product_photography: true,
      feature_background_replacement: true,
      feature_lifestyle_scenes: true,
      feature_promotional_banners: true,
      feature_social_creatives: true,
      feature_product_variations: true,
      allowed_aspect_ratios: ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'],
      output_format: 'webp',
      storage_location: 'public_disk',
      compression_quality: 90,
      max_upload_size_mb: 10,
      all_merchants_enabled: true,
      default_daily_image_limit: 25,
      default_monthly_image_limit: 200,
      default_daily_credit_allowance: 25,
      default_monthly_credit_allowance: 200,
      max_images_per_request: 2,
      monthly_spending_limit_usd: 100,
      api_timeout_seconds: 60,
      retry_enabled: true,
      max_retries: 3,
      request_concurrency_limit: 5,
      rate_limit_per_minute: 60,
      provider_fallback_enabled: true,
      fallback_model: 'gemini-3.1-flash-lite-image',
      failure_alerts_enabled: true,
      global_maintenance_mode: false,
      notes: null,
    }),
    [],
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [settingsRes, modelsRes, merchantsRes, pricingRes, packagesRes, gatesRes, analyticsRes, addonRes] = await Promise.all([
        fetchGeminiSettings(),
        fetchGeminiModels(),
        fetchMerchantLimits(),
        fetchPricingOverview(),
        fetchAiApiPackages().catch(() => ({ ok: false, packages: [] as AiApiPackageRow[], count: 0 })),
        fetchAiApiStoreGates().catch(() => ({ ok: false, gates: [] as AiApiStoreGateRow[], count: 0 })),
        fetchAnalytics({ period: analyticsPeriod }),
        fetchAiAddonPrices().catch(() => ({ ok: false, addons: [] as Array<{ id: string; name_en: string; name_ar: string; price_sar: number }> })),
      ]);

      setProvider(
        settingsRes.provider || {
          id: 'provider-gemini',
          slug: 'gemini',
          name: 'Google Gemini AI',
          display_name_ar: 'جوجل جيميني للذكاء الاصطناعي',
          display_name_en: 'Google Gemini AI',
          status: 'disabled',
          is_default: true,
          api_endpoint: 'https://generativelanguage.googleapis.com/v1beta',
          connection_status: 'untested',
          last_connection_test_at: null,
          last_connection_error: null,
        },
      );
      setApiKeyInfo(
        settingsRes.api_key || { has_key: false, masked: '', preview: 'Not Configured', length: 0 },
      );
      setConfig(settingsRes.config || defaultConfig);
      setModels(modelsRes.models || []);
      setOpenaiReady(Boolean(modelsRes.openai_ready));
      setOpenaiMargin(modelsRes.openai_sell?.margin_pct == null ? '' : String(modelsRes.openai_sell.margin_pct));
      setOpenaiFx(modelsRes.openai_sell?.usd_to_sar == null ? '' : String(modelsRes.openai_sell.usd_to_sar));
      setAddonPrices(Array.isArray(addonRes?.addons) ? addonRes.addons : []);
      fetchAiModelUnlocks()
        .then((res) => setModelUnlocks(Array.isArray(res.data) ? res.data : []))
        .catch(() => setModelUnlocks([]));
      setMerchants(merchantsRes.merchants || []);
      setPricing(pricingRes);
      setPackages(packagesRes.packages?.length ? packagesRes.packages : pricingRes.packages || []);
      setStoreGates(gatesRes.gates || []);
      setAnalytics(analyticsRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLoadError(msg);
      setConfig((prev) => prev || defaultConfig);
      setProvider((prev) =>
        prev || {
          id: 'provider-gemini',
          slug: 'gemini',
          name: 'Google Gemini AI',
          display_name_ar: 'جوجل جيميني للذكاء الاصطناعي',
          display_name_en: 'Google Gemini AI',
          status: 'disabled',
          is_default: true,
          api_endpoint: 'https://generativelanguage.googleapis.com/v1beta',
          connection_status: 'failed',
          last_connection_test_at: null,
          last_connection_error: msg,
        },
      );
      toast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [analyticsPeriod, toast, defaultConfig]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Handle Tab-specific on-demand loading
  useEffect(() => {
    if (activeTab === 'logs') {
      fetchApiLogs(logsPage).then((res) => {
        setLogs(res.data || []);
        setLogsTotal(res.total || 0);
      });
    }
  }, [activeTab, logsPage]);

  // Test live connection handler
  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await testGeminiConnection();
      if (res.ok) {
        toast(`${isAr ? 'تم التحقق بنجاح مع سيرفرات جوجل! زمن الاستجابة:' : 'Connection verified with Google Gemini! Latency:'} ${res.latency_ms}ms`, 'success');
        if (provider) {
          setProvider({ ...provider, connection_status: 'connected', last_connection_test_at: res.tested_at });
        }
      } else {
        toast(`${isAr ? 'فشل الاتصال:' : 'Connection Failed:'} ${res.message}`, 'error');
        if (provider) {
          setProvider({ ...provider, connection_status: 'failed', last_connection_error: res.message });
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setTesting(false);
    }
  };

  // Save config handler
  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const res = await saveGeminiSettings(config);
      if (res.ok) {
        toast(isAr ? 'تم حفظ إعدادات جيميني بنجاح.' : 'Gemini settings saved successfully.', 'success');
        setConfig(res.config);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Save new API Key
  const handleUpdateApiKey = async () => {
    if (!keyInput.trim()) return;
    setSaving(true);
    try {
      const res = await updateGeminiApiKey(keyInput.trim());
      if (res.ok) {
        toast(isAr ? 'تم تحديث مفتاح API بنجاح واختبار الاتصال.' : 'API Key updated and connection tested.', 'success');
        setApiKeyInfo(res.api_key);
        setKeyModalOpen(false);
        setKeyInput('');
        if (provider) {
          setProvider({ ...provider, connection_status: res.connection_test.status, last_connection_test_at: res.connection_test.tested_at });
        }
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Adjust merchant credits
  const handleAdjustCredits = async () => {
    if (!selectedMerchant) return;
    setSaving(true);
    try {
      const res = await adjustMerchantCredits({
        store_id: selectedMerchant.store_id,
        amount: Number(creditAmount),
        reason: creditReason,
      });
      if (res.ok) {
        toast(isAr ? 'تم تحديث رصيد التاجر بنجاح.' : 'Merchant credits adjusted successfully.', 'success');
        setCreditModalOpen(false);
        // Refresh merchant list
        fetchMerchantLimits().then((m) => setMerchants(m.merchants || []));
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Filtered merchants
  const filteredMerchants = useMemo(() => {
    if (!merchantSearch.trim()) return merchants;
    const q = merchantSearch.toLowerCase();
    return merchants.filter((m) =>
      m.store_name.toLowerCase().includes(q) || m.store_id.toLowerCase().includes(q)
    );
  }, [merchants, merchantSearch]);

  if (loading && !config) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] gap-3">
        <RefreshCw className="w-8 h-8 animate-spin" style={{ color: 'var(--portal-600)' }} />
        <span className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
          {isAr ? 'جاري تحميل إعدادات جيميني...' : 'Loading Gemini AI configuration...'}
        </span>
      </div>
    );
  }

  return (
    <div
      className="space-y-6 max-w-7xl mx-auto px-2 sm:px-4 pb-12"
      style={{ fontFamily: 'var(--font-ui)' }}
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isAr ? 'ar' : 'en'}
    >
      {loadError ? (
        <div
          className="rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderColor: 'color-mix(in srgb, var(--tone-danger) 35%, transparent)',
            background: 'color-mix(in srgb, var(--tone-danger) 8%, var(--surface))',
            color: 'var(--text)',
          }}
          role="alert"
        >
          <div className="flex items-start gap-2 text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--tone-danger)' }} />
            <span>
              {isAr
                ? `تعذر تحميل إعدادات جيميني من الخادم: ${loadError}`
                : `Could not load Gemini settings from server: ${loadError}`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => loadAll()}
            className="unity-btn-primary text-xs px-3 py-2 rounded-xl shrink-0"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      ) : null}

      {/* Top Banner — Holst light (never dark teal + black title) */}
      <div className="master-page-hero relative overflow-hidden rounded-2xl border p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                style={{
                  background: 'var(--portal-cta, #0d9488)',
                  color: '#fff',
                }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2 flex-wrap" style={{ color: 'var(--text)' }}>
                {t.title}
                <span
                  className="text-xs px-2.5 py-0.5 rounded-full font-semibold border"
                  style={{
                    background: '#ecfdf5',
                    color: '#047857',
                    borderColor: '#a7f3d0',
                  }}
                >
                  {isAr ? 'استوديو الذكاء من جوجل' : 'Google AI Studio'}
                </span>
              </h1>
            </div>
            <p className="master-page-hero__sub text-sm max-w-3xl leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Status Indicator */}
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold"
              style={{ background: '#fff', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <span style={{ color: 'var(--muted)' }}>{isAr ? 'حالة المزود:' : 'Provider:'}</span>
              <span className={`flex items-center gap-1.5 ${
                config?.enabled ? 'text-emerald-600' : 'text-rose-600'
              }`}>
                <span className={`w-2 h-2 rounded-full ${config?.enabled ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'}`} />
                {config?.enabled ? t.statusActive : t.statusDisabled}
              </span>
            </div>

            {/* Connection Badge */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
              provider?.connection_status === 'connected'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}>
              {provider?.connection_status === 'connected' ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>{provider?.connection_status === 'connected' ? t.connected : t.disconnected}</span>
            </div>

            {/* Connection Test Button */}
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="unity-btn-primary px-3.5 py-2 rounded-xl text-white text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? t.testing : t.testConn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Big hub tabs — same PortalHubCard UI as merchant Reports */}
      <MasterHubTabs
        aria-label={isAr ? 'أقسام إدارة جيميني' : 'Gemini management sections'}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as GeminiSettingsTab)}
        items={[
          {
            id: 'general',
            icon: Sliders,
            labelEn: 'General Settings',
            labelAr: 'الإعدادات العامة',
            descEn: 'Provider status, language, and defaults.',
            descAr: 'حالة المزود واللغة والإعدادات الافتراضية.',
          },
          {
            id: 'api_config',
            icon: KeyRound,
            labelEn: 'API Configuration',
            labelAr: 'تهيئة واجهة البرمجة',
            descEn: 'Secure Gemini API key and endpoint.',
            descAr: 'مفتاح جيميني الآمن ونقطة الاتصال.',
          },
          {
            id: 'models',
            icon: Cpu,
            labelEn: 'AI Models',
            labelAr: 'نماذج الذكاء الاصطناعي',
            descEn: 'Enable, prioritize, and price models.',
            descAr: 'تفعيل النماذج وترتيبها وتسعيرها.',
          },
          {
            id: 'image_settings',
            icon: ImageIcon,
            labelEn: 'Image Generation',
            labelAr: 'إعدادات توليد الصور',
            descEn: 'Studio features, ratios, and output.',
            descAr: 'ميزات الاستوديو والنسب والمخرجات.',
          },
          {
            id: 'merchant_limits',
            icon: ShieldCheck,
            labelEn: 'Merchant Limits & Credits',
            labelAr: 'حدود وأرصدة التجار',
            descEn: 'Per-store quotas, pause, and credits.',
            descAr: 'حصص كل متجر والإيقاف والرصيد.',
          },
          {
            id: 'packages',
            icon: Layers,
            labelEn: 'API Packages',
            labelAr: 'باقات واجهة البرمجة',
            descEn: 'Basic / Pro / Ultra — price, limits, feature toggles.',
            descAr: 'أساسي / احترافي / فائق — السعر والحدود والميزات.',
          },
          {
            id: 'pricing',
            icon: DollarSign,
            labelEn: 'Pricing & Costs',
            labelAr: 'الأسعار وإدارة التكلفة',
            descEn: 'Spend caps and editable model unit costs.',
            descAr: 'حدود الإنفاق وأسعار النماذج القابلة للتعديل.',
          },
          {
            id: 'analytics',
            icon: BarChart3,
            labelEn: 'Usage Analytics',
            labelAr: 'تحليلات الاستخدام',
            descEn: 'Requests, images, and cost trends.',
            descAr: 'الطلبات والصور واتجاه التكلفة.',
          },
          {
            id: 'logs',
            icon: FileCode2,
            labelEn: 'API Logs & Errors',
            labelAr: 'سجلات النظام والأخطاء',
            descEn: 'Live request log and failures.',
            descAr: 'سجل الطلبات المباشر والأخطاء.',
          },
          {
            id: 'advanced',
            icon: Settings,
            labelEn: 'Advanced Settings',
            labelAr: 'إعدادات متقدمة',
            descEn: 'Retries, rate limits, maintenance.',
            descAr: 'إعادة المحاولة والحدود والصيانة.',
          },
        ]}
      />

      {/* TAB 1: General Settings — never blank: fallback config always mounted after load */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          {!config ? (
            <div
              className="rounded-2xl border px-4 py-8 text-center text-sm"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--muted)' }}
            >
              {isAr ? 'لا توجد إعدادات بعد — أعد المحاولة أو احفظ الإعدادات العامة.' : 'No settings yet — retry load or save General Settings.'}
            </div>
          ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Core Provider Controls */}
            <div
              className="p-5 rounded-2xl border space-y-4"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <h2 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                <Sliders className="w-4 h-4" style={{ color: 'var(--portal-600)' }} />
                {isAr ? 'حالة المزود والخدمة' : 'Provider & Service Status'}
              </h2>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    {isAr ? 'تفعيل مزود Gemini' : 'Enable Gemini Provider'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {isAr ? 'تمكين استدعاءات الذكاء الاصطناعي لجميع خدمات المنصة' : 'Allow AI queries across platform stores'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                  className="w-5 h-5 accent-purple-600 rounded cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'اسم المزود' : 'Provider Name'}
                </label>
                <input
                  type="text"
                  value={provider?.name || 'Google Gemini AI'}
                  onChange={(e) => provider && setProvider({ ...provider, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'حالة التشغيل' : 'Provider Status'}
                </label>
                <select
                  value={provider?.status || 'active'}
                  onChange={(e) => provider && setProvider({ ...provider, status: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="active">{isAr ? 'نشط (متاح لجميع العمليات)' : 'Active (Available)'}</option>
                  <option value="disabled">{isAr ? 'معطل كلياً' : 'Disabled Globally'}</option>
                  <option value="maintenance">{isAr ? 'تحت الصيانة المجدولة' : 'Under Maintenance'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'اللغة الافتراضية للمعالجة' : 'Default Language'}
                </label>
                <select
                  value={config.default_language}
                  onChange={(e) => setConfig({ ...config, default_language: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="ar">{isAr ? 'العربية أولاً' : 'Arabic (Primary)'}</option>
                  <option value="en">{isAr ? 'الإنجليزية' : 'English'}</option>
                  <option value="auto">{isAr ? 'كشف تلقائي حسب المتجر' : 'Auto Detect'}</option>
                </select>
              </div>
            </div>

            {/* Default Models & Rendering defaults */}
            <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400" />
                {isAr ? 'النماذج الافتراضية ودقة التوليد' : 'Default Models & Quality'}
              </h2>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'النموذج الافتراضي لتوليد الصور' : 'Default Image Model'}
                </label>
                <select
                  value={config.default_image_model}
                  onChange={(e) => setConfig({ ...config, default_image_model: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  {models.filter((m) => m.supports_image_generation).map((m) => (
                    <option key={m.model_id} value={m.model_id}>
                      {isAr ? m.name_ar : m.name_en} ({m.model_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'النموذج الافتراضي للنصوص والموجهات' : 'Default Text & Vision Model'}
                </label>
                <select
                  value={config.default_text_model}
                  onChange={(e) => setConfig({ ...config, default_text_model: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="gemini-3.8-flash">Gemini 3.8 Flash (Recommended)</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    {isAr ? 'الجودة الافتراضية' : 'Default Quality'}
                  </label>
                  <select
                    value={config.default_image_quality}
                    onChange={(e) => setConfig({ ...config, default_image_quality: e.target.value as any })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="standard">{isAr ? 'قياسي (Standard)' : 'Standard'}</option>
                    <option value="balanced">{isAr ? 'متوازن (Balanced)' : 'Balanced'}</option>
                    <option value="pro">{isAr ? 'فائق الدقة (Pro)' : 'Pro'}</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    {isAr ? 'أقصى دقة مسموحة' : 'Max Resolution'}
                  </label>
                  <select
                    value={config.max_image_resolution}
                    onChange={(e) => setConfig({ ...config, max_image_resolution: e.target.value as any })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="1K">1K (1024x1024)</option>
                    <option value="2K">2K (2048x2048)</option>
                    <option value="4K">4K (Ultra HD)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'نسبة العرض للارتفاع الافتراضية' : 'Default Aspect Ratio'}
                </label>
                <select
                  value={config.default_aspect_ratio}
                  onChange={(e) => setConfig({ ...config, default_aspect_ratio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="1:1">{isAr ? '١:١ (مربع / منتجات المتجر)' : '1:1 (Square / store products)'}</option>
                  <option value="4:5">{isAr ? '٤:٥ (عمودي / إنستغرام)' : '4:5 (Portrait / Instagram)'}</option>
                  <option value="9:16">{isAr ? '٩:١٦ (قصة / تيك توك وسناب)' : '9:16 (Story / TikTok & Snap)'}</option>
                  <option value="16:9">{isAr ? '١٦:٩ (أفقي / بنرات العرض)' : '16:9 (Landscape / banners)'}</option>
                  <option value="21:9">{isAr ? '٢١:٩ (عريض جداً / الهيرو)' : '21:9 (Ultra-wide / hero)'}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saving}
              className="unity-btn-primary px-6 py-2.5 rounded-xl text-white font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t.saving : t.save}</span>
            </button>
          </div>
          </>
          )}
        </div>
      )}

      {/* TAB 2: API Configuration */}
      {activeTab === 'api_config' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-purple-400" />
                  {isAr ? 'مفتاح Google Gemini API الآمن' : 'Secure Google Gemini API Key'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isAr
                    ? 'يتم تخزين المفاتيح حصرياً في بيئة Laravel الآمنة، ولا تُرسل مطلقاً في استجابات المتصفح'
                    : 'API keys are stored strictly on the Laravel backend and never exposed in client JS.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKeyModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{isAr ? 'تغيير أو تحديث المفتاح' : 'Add / Update API Key'}</span>
              </button>
            </div>

            {/* Key Preview Card */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-400 block">
                  {isAr ? 'المفتاح النشط حالياً:' : 'Current Active Key:'}
                </span>
                <div className="flex items-center gap-2 font-mono text-sm text-purple-300">
                  <span>{apiKeyInfo?.has_key ? (showKeySecret ? apiKeyInfo.masked : apiKeyInfo.preview) : (isAr ? 'لم يتم ضبط المفتاح بعد' : 'Not configured')}</span>
                  {apiKeyInfo?.has_key && (
                    <button
                      type="button"
                      onClick={() => setShowKeySecret(!showKeySecret)}
                      className="text-slate-400 hover:text-white p-1"
                      title={isAr ? 'إظهار / إخفاء' : 'Toggle Mask'}
                    >
                      {showKeySecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                  apiKeyInfo?.has_key ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}>
                  {apiKeyInfo?.has_key ? (isAr ? 'تم الضبط بنجاح' : 'Configured') : (isAr ? 'مفقود' : 'Missing')}
                </span>
              </div>
            </div>

            {/* Connection Status Box */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60">
                <span className="text-xs text-slate-400 block">{isAr ? 'حالة الاتصال' : 'Connection Status'}</span>
                <span className={`text-base font-bold mt-1 block ${
                  provider?.connection_status === 'connected' ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {provider?.connection_status === 'connected' ? t.connected : (provider?.connection_status || 'untested')}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60">
                <span className="text-xs text-slate-400 block">{isAr ? 'آخر فحص اتصال ناجح' : 'Last Successful Ping'}</span>
                <span className="text-sm font-semibold text-white mt-1 block">
                  {provider?.last_connection_test_at
                    ? new Date(provider.last_connection_test_at).toLocaleString(isAr ? 'ar-SA' : 'en-US')
                    : (isAr ? 'لا يوجد فحص بعد' : 'None yet')}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60">
                <span className="text-xs text-slate-400 block">{isAr ? 'نقطة النهاية الرسمية' : 'Official Endpoint'}</span>
                <span className="text-xs font-mono text-slate-300 mt-1 block truncate">
                  {provider?.api_endpoint || 'https://generativelanguage.googleapis.com/v1beta'}
                </span>
              </div>
            </div>

            {/* Security Guarantee Box */}
            <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/30 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
              <div className="text-xs text-purple-200 leading-relaxed space-y-1">
                <p className="font-semibold text-purple-100">
                  {isAr ? 'حماية مشددة للمفاتيح وعزل متعدد المتاجر' : 'Strict Key Protection & Multi-Tenant Isolation'}
                </p>
                <p>
                  {isAr
                    ? 'لا يُسمح لأي متجر أو مستخدم بالاطلاع على مفتاح Google Gemini الرئيسي. جميع الاستدعاءات تتم عبر خادم Laravel المصادق عليه مع مراقبة صارمة للحدود ومنع تجاوز الحصص.'
                    : 'No store or client JS can access the Super Admin Google Gemini key. All requests route through authenticated Laravel backend endpoints with hard quota enforcement.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI Models */}
      {activeTab === 'models' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-purple-400" />
                {isAr ? 'نماذج جيميني وشات جي بي تي' : 'Gemini and ChatGPT models'}
              </h2>
              <p className="text-xs text-slate-400">
                {isAr
                  ? 'فلاش لايت مجاني ومفتوح. باقي النماذج بسعر الماستر. شات جي بي تي يبقى مقفلاً حتى يتوفر المفتاح.'
                  : 'Flash Lite stays free and open. Other models use the Master SAR price. ChatGPT stays locked until the key is set.'}
                {!openaiReady ? (isAr ? ' · مفتاح شات جي بي تي غير موجود' : ' · ChatGPT key missing') : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await refreshGeminiModels();
                setModels(res.models || []);
                toast(isAr ? 'تم تحديث قائمة النماذج الرسمية من سيرفرات جوجل.' : 'Models catalog refreshed from official API.', 'success');
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-purple-300 border border-purple-500/30 flex items-center gap-2 cursor-pointer transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحديث النماذج من Google API' : 'Refresh from Google API'}</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{isAr ? 'هامش شات جي بي تي ٪' : 'ChatGPT margin %'}</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={openaiMargin}
                onChange={(e) => setOpenaiMargin(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-slate-400">{isAr ? 'دولار إلى ريال' : 'USD to SAR'}</span>
              <input
                type="number"
                min={0}
                step={0.0001}
                value={openaiFx}
                onChange={(e) => setOpenaiFx(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                const res = await updateOpenAiSellSettings({
                  margin_pct: openaiMargin === '' ? null : Number(openaiMargin),
                  usd_to_sar: openaiFx === '' ? null : Number(openaiFx),
                });
                setOpenaiMargin(res.openai_sell?.margin_pct == null ? '' : String(res.openai_sell.margin_pct));
                setOpenaiFx(res.openai_sell?.usd_to_sar == null ? '' : String(res.openai_sell.usd_to_sar));
                const modelsRes = await fetchGeminiModels();
                setModels(modelsRes.models || []);
                toast(isAr ? 'تم حفظ هامش شات جي بي تي.' : 'ChatGPT margin saved.', 'success');
              }}
              className="unity-btn-primary self-end px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
            >
              {isAr ? 'حفظ الهامش' : 'Save margin'}
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 shadow-md">
            <table className="w-full text-start text-xs sm:text-sm">
              <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'النموذج' : 'Model Name'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'المعرف الرسمي' : 'Model ID'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'المزوّد' : 'Provider'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'مجاني' : 'Free'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'تكلفة المزود' : 'Provider cost'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'سعر البيع ر.س' : 'Sell SAR'}</th>
                  <th className="px-4 py-3.5 text-start font-semibold">{isAr ? 'التفعيل' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {models.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3.5 font-semibold text-white space-y-1">
                      <input
                        className="w-full min-w-[9rem] rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                        value={m.name_en}
                        onChange={(e) => {
                          const v = e.target.value;
                          setModels(models.map((x) => (x.id === m.id ? { ...x, name_en: v } : x)));
                        }}
                        onBlur={async () => {
                          await updateGeminiModel(m.id, { name_en: m.name_en, name_ar: m.name_ar });
                          toast(isAr ? 'تم حفظ اسم النموذج.' : 'Model name saved.', 'success');
                        }}
                      />
                      <input
                        className="w-full min-w-[9rem] rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                        value={m.name_ar}
                        dir="rtl"
                        onChange={(e) => {
                          const v = e.target.value;
                          setModels(models.map((x) => (x.id === m.id ? { ...x, name_ar: v } : x)));
                        }}
                        onBlur={async () => {
                          await updateGeminiModel(m.id, { name_en: m.name_en, name_ar: m.name_ar });
                          toast(isAr ? 'تم حفظ اسم النموذج.' : 'Model name saved.', 'success');
                        }}
                      />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-purple-300 text-xs">
                      {m.model_id}
                    </td>
                    <td className="px-4 py-3.5">
                      {(m.provider || m.provider_id || '').includes('openai')
                        ? isAr
                          ? 'شات جي بي تي'
                          : 'ChatGPT'
                        : isAr
                          ? 'جيميني'
                          : 'Gemini'}
                    </td>
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={Boolean(m.is_free)}
                        onChange={async (e) => {
                          const is_free = e.target.checked;
                          await updateGeminiModel(m.id, { is_free, sell_price_sar: is_free ? 0 : m.sell_price_sar ?? null });
                          setModels(models.map((x) => (x.id === m.id ? { ...x, is_free, sell_price_sar: is_free ? 0 : x.sell_price_sar } : x)));
                        }}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300">
                      {String(m.provider || m.provider_id || '').includes('openai')
                        ? m.provider_cost_usd == null
                          ? (isAr ? 'بانتظار التكلفة' : 'Cost pending')
                          : `$${Number(m.provider_cost_usd).toFixed(4)}${m.margin_pct == null ? '' : ` + ${m.margin_pct}%`}${m.computed_sell_sar == null ? '' : ` → ${m.computed_sell_sar} SAR`}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <input
                        type="number"
                        min={0}
                        disabled={Boolean(m.is_free)}
                        value={m.is_free ? 0 : m.sell_price_sar ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? null : Number(e.target.value);
                          setModels(models.map((x) => (x.id === m.id ? { ...x, sell_price_sar: v } : x)));
                        }}
                        onBlur={async () => {
                          await updateGeminiModel(m.id, { sell_price_sar: m.is_free ? 0 : m.sell_price_sar ?? null, is_free: Boolean(m.is_free) });
                          toast(isAr ? 'تم حفظ سعر النموذج.' : 'Model price saved.', 'success');
                        }}
                        className="w-24 rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const updated = !m.is_enabled;
                          await updateGeminiModel(m.id, { is_enabled: updated });
                          setModels(models.map((x) => (x.id === m.id ? { ...x, is_enabled: updated } : x)));
                          toast(isAr ? 'تم تغيير حالة النموذج.' : 'Model status toggled.', 'success');
                        }}
                        className={`text-xs px-2.5 py-1 rounded-full font-bold cursor-pointer transition-all ${
                          m.is_enabled ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30' : 'bg-slate-800 text-slate-500 hover:bg-slate-700'
                        }`}
                      >
                        {m.is_enabled ? (isAr ? 'مفعّل' : 'Enabled') : (isAr ? 'معطّل' : 'Disabled')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">
              {isAr ? 'طلبات فتح النماذج المدفوعة' : 'Paid model unlock requests'}
            </h3>
            {modelUnlocks.length === 0 ? (
              <p className="text-xs text-slate-400">{isAr ? 'لا توجد طلبات.' : 'No records found.'}</p>
            ) : (
              modelUnlocks.map((row) => (
                <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 border-b border-slate-800 pb-2">
                  <span>
                    {String(row.store_id || '')} · {String(row.package_id || '')} · {String(row.amount_sar || '')} SAR · {String(row.status || '')}
                  </span>
                  {String(row.status) === 'pending' ? (
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold"
                      onClick={async () => {
                        await approveAiModelUnlock(String(row.id));
                        const res = await fetchAiModelUnlocks();
                        setModelUnlocks(Array.isArray(res.data) ? res.data : []);
                        toast(isAr ? 'تم فتح النموذج لهذا المتجر.' : 'Model unlocked for this store.', 'success');
                      }}
                    >
                      {isAr ? 'موافقة' : 'Approve'}
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Image Generation Settings */}
      {activeTab === 'image_settings' && config && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-purple-400" />
              {isAr ? 'ميزات وقدرات استوديو صور المنتجات' : 'Product Studio Capabilities & Features'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { key: 'feature_text_to_image', label: isAr ? 'توليد الصور من الوصف (Text-to-Image)' : 'Text-to-Image Generation' },
                { key: 'feature_image_to_image', label: isAr ? 'تعديل الصور الحالية (Image-to-Image)' : 'Image-to-Image Editing' },
                { key: 'feature_product_photography', label: isAr ? 'تصوير المنتجات الاحترافي' : 'Product Photography' },
                { key: 'feature_background_replacement', label: isAr ? 'عزل واستبدال الخلفيات' : 'Background Replacement' },
                { key: 'feature_lifestyle_scenes', label: isAr ? 'مشاهد أسلوب الحياة اليومية' : 'Lifestyle Scenes' },
                { key: 'feature_promotional_banners', label: isAr ? 'تصميم البنرات الإعلانية' : 'Promotional Banners' },
                { key: 'feature_social_creatives', label: isAr ? 'منشورات السوشيال ميديا' : 'Social Media Creatives' },
                { key: 'feature_product_variations', label: isAr ? 'إنتاج تنويعات متعددة للمنتج' : 'Product Variations' },
              ].map((feat) => (
                <label
                  key={feat.key}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50 cursor-pointer hover:border-purple-500/40 transition-all"
                >
                  <span className="text-xs sm:text-sm font-semibold text-slate-200">{feat.label}</span>
                  <input
                    type="checkbox"
                    checked={(config as any)[feat.key]}
                    onChange={(e) => setConfig({ ...config, [feat.key]: e.target.checked } as any)}
                    className="w-4 h-4 accent-purple-600 rounded cursor-pointer"
                  />
                </label>
              ))}
            </div>

            <div className="border-t border-slate-800 pt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'صيغة حفظ الملفات' : 'Output Format'}
                </label>
                <select
                  value={config.output_format}
                  onChange={(e) => setConfig({ ...config, output_format: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="webp">WebP (Recommended - Ultra Fast)</option>
                  <option value="png">PNG (Lossless Quality)</option>
                  <option value="jpeg">JPEG (Standard)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'نسبة الضغط (%)' : 'Compression Quality (%)'}
                </label>
                <input
                  type="number"
                  min="50"
                  max="100"
                  value={config.compression_quality}
                  onChange={(e) => setConfig({ ...config, compression_quality: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'الحد الأقصى لرفع الصور المرجعية (MB)' : 'Max Upload Size (MB)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={config.max_upload_size_mb}
                  onChange={(e) => setConfig({ ...config, max_upload_size_mb: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? t.saving : t.save}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Merchant Limits & Credits */}
      {activeTab === 'merchant_limits' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-400" />
                  {isAr ? 'إدارة حصص وأرصدة المتاجر' : 'Merchant Limits & Quotas'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isAr ? 'تحكم بالحدود اليومية والشهرية ورصيد كل متجر بشكل منفصل ومحمي' : 'Manage isolated limits, credit balances, and access states per merchant'}
                </p>
              </div>

              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={isAr ? 'بحث عن متجر...' : 'Search store...'}
                  value={merchantSearch}
                  onChange={(e) => setMerchantSearch(e.target.value)}
                  className="w-full ps-9 pe-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            {/* Merchant Quota Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
              <table className="w-full text-start text-xs sm:text-sm">
                <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'المتجر' : 'Store'}</th>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'الخطة' : 'Plan'}</th>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'الرصيد المتبقي' : 'Credits Left'}</th>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'اليومي (مستعمل/حد)' : 'Daily Used'}</th>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'الشهري (مستعمل/حد)' : 'Monthly Used'}</th>
                    <th className="px-3.5 py-3 text-start font-semibold">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="px-3.5 py-3 text-end font-semibold">{isAr ? 'الإجراءات' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {filteredMerchants.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 text-xs">
                        {isAr ? 'لا توجد متاجر مطابقة' : 'No merchant records found'}
                      </td>
                    </tr>
                  ) : (
                    filteredMerchants.map((m) => (
                      <tr key={m.store_id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-3.5 py-3 font-semibold text-white">
                          <div>{m.store_name}</div>
                          <div className="text-[10px] font-mono text-slate-500">{m.store_id}</div>
                        </td>
                        <td className="px-3.5 py-3">
                          <span className="text-[11px] px-2 py-0.5 rounded font-bold uppercase bg-slate-800 text-purple-300">
                            {m.plan_code}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 font-bold text-purple-400 tabular-nums">
                          {m.remaining_credits} {isAr ? 'صورة' : 'credits'}
                        </td>
                        <td className="px-3.5 py-3 tabular-nums">
                          <span className="text-white font-medium">{m.daily_used}</span>
                          <span className="text-slate-500"> / {m.daily_image_limit}</span>
                        </td>
                        <td className="px-3.5 py-3 tabular-nums">
                          <span className="text-white font-medium">{m.monthly_used}</span>
                          <span className="text-slate-500"> / {m.monthly_image_limit}</span>
                        </td>
                        <td className="px-3.5 py-3">
                          {m.is_paused ? (
                            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                              {isAr ? 'موقوف مؤقتاً' : 'Paused'}
                            </span>
                          ) : m.ai_enabled ? (
                            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              {isAr ? 'نشط' : 'Active'}
                            </span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                              {isAr ? 'معطل' : 'Disabled'}
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-end space-x-2 rtl:space-x-reverse">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMerchant(m);
                              setCreditModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 text-xs font-semibold cursor-pointer border border-purple-500/30"
                          >
                            {isAr ? 'تعديل الرصيد' : 'Adjust Credits'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const newPaused = !m.is_paused;
                              await updateMerchantLimit({
                                store_id: m.store_id,
                                is_paused: newPaused,
                                pause_reason: newPaused ? 'Paused by Master Admin' : null,
                              });
                              setMerchants(merchants.map((x) => (x.store_id === m.store_id ? { ...x, is_paused: newPaused } : x)));
                              toast(newPaused ? (isAr ? 'تم إيقاف الذكاء للمتجر.' : 'AI paused for store.') : (isAr ? 'تم استئناف الذكاء للمتجر.' : 'AI resumed for store.'), 'success');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                              m.is_paused
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                            }`}
                          >
                            {m.is_paused ? (isAr ? 'استئناف' : 'Resume') : (isAr ? 'إيقاف' : 'Pause')}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: API Packages Basic / Pro / Ultra — Master editable */}
      {activeTab === 'packages' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-sm text-emerald-100">
            {isAr
              ? 'مفتاح واجهة البرمجة لدى الماستر فقط. التجار يشترون الباقات؛ الحصص والميزات تُطبَّق حسب المتجر.'
              : 'API key is Master-only. Merchants buy packages; quotas and feature toggles apply per store_id.'}
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/80 space-y-3">
            <h3 className="text-sm font-bold text-white">
              {isAr ? 'إضافات المكالمات والفيديو (منفصلة عن الأساسي)' : 'Calling and video addons (separate from Basic)'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addonPrices.map((addon) => (
                <label key={addon.id} className="block space-y-1">
                  <span className="text-[11px] text-slate-400">{isAr ? addon.name_ar : addon.name_en}</span>
                  <input
                    type="number"
                    min={0}
                    value={addon.price_sar}
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      setAddonPrices((prev) => prev.map((row) => (row.id === addon.id ? { ...row, price_sar: v } : row)));
                    }}
                    onBlur={async () => {
                      const res = await updateAiAddonPrice(addon.id, addon.price_sar);
                      setAddonPrices(Array.isArray(res.addons) ? res.addons as typeof addonPrices : addonPrices);
                      toast(isAr ? 'تم حفظ سعر الإضافة.' : 'Addon price saved.', 'success');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                  />
                </label>
              ))}
            </div>
          </div>

          {packages.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/80 border border-slate-800 text-center text-slate-400">
              {isAr ? 'لا توجد باقات — اضغط تحديث أو احفظ من الخادم.' : 'No packages loaded — refresh or seed from server.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-purple-300 font-bold">
                        {String(pkg.code || '').toUpperCase()}
                      </div>
                      <h3 className="text-lg font-bold text-white">
                        {isAr ? pkg.label_ar : pkg.label_en}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !pkg.is_enabled;
                        setPackages((prev) =>
                          prev.map((p) => (p.id === pkg.id ? { ...p, is_enabled: next } : p)),
                        );
                      }}
                      className={`text-xs px-2.5 py-1 rounded-full font-bold cursor-pointer ${
                        pkg.is_enabled
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {pkg.is_enabled ? (isAr ? 'مفعّل' : 'ON') : (isAr ? 'معطّل' : 'OFF')}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">{isAr ? 'السعر الأصلي' : 'List price'}</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={pkg.list_price_sar ?? pkg.price_sar}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          setPackages((prev) =>
                            prev.map((p) => (p.id === pkg.id ? { ...p, list_price_sar: v } : p)),
                          );
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-amber-300/90">{isAr ? 'سعر العرض' : 'Offer price'}</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={pkg.price_sar}
                        onChange={(e) => {
                          const v = Number(e.target.value) || 0;
                          setPackages((prev) =>
                            prev.map((p) => (p.id === pkg.id ? { ...p, price_sar: v } : p)),
                          );
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-500/40 text-amber-100 text-sm font-mono"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['offer_enabled', isAr ? 'عرض مؤقت' : 'Timed offer'],
                        ['payment_enabled', isAr ? 'الدفع' : 'Payment'],
                        ['sales_enabled', isAr ? 'البيع' : 'Sales'],
                      ] as const
                    ).map(([field, label]) => {
                      const on = Boolean(pkg[field] ?? true);
                      return (
                        <button
                          key={field}
                          type="button"
                          onClick={() => {
                            setPackages((prev) =>
                              prev.map((p) => (p.id === pkg.id ? { ...p, [field]: !on } : p)),
                            );
                          }}
                          className={`text-[10px] px-2 py-1 rounded-full font-bold cursor-pointer border ${
                            on
                              ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                              : 'bg-slate-800 text-slate-500 border-slate-700'
                          }`}
                        >
                          {label}: {on ? 'ON' : 'OFF'}
                        </button>
                      );
                    })}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">{isAr ? 'ينتهي العرض في' : 'Offer ends at'}</span>
                    <input
                      type="datetime-local"
                      value={
                        pkg.offer_ends_at
                          ? new Date(pkg.offer_ends_at).toISOString().slice(0, 16)
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        const iso = raw ? new Date(raw).toISOString() : null;
                        setPackages((prev) =>
                          prev.map((p) => (p.id === pkg.id ? { ...p, offer_ends_at: iso } : p)),
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['chat_messages', isAr ? 'رسائل' : 'Chat msgs'],
                        ['image_quota', isAr ? 'صور' : 'Images'],
                        ['video_quota', isAr ? 'فيديو' : 'Videos'],
                        ['calling_minutes', isAr ? 'دقائق صوت' : 'Voice min'],
                        ['auto_questions', isAr ? 'أتمتة' : 'Automation'],
                        ['expiry_days', isAr ? 'أيام الصلاحية' : 'Expiry days'],
                      ] as const
                    ).map(([field, label]) => (
                      <label key={field} className="block space-y-1">
                        <span className="text-[10px] text-slate-500">{label}</span>
                        <input
                          type="number"
                          min={0}
                          value={Number(pkg[field] ?? 0)}
                          onChange={(e) => {
                            const v = Math.max(0, Math.floor(Number(e.target.value) || 0));
                            setPackages((prev) =>
                              prev.map((p) => (p.id === pkg.id ? { ...p, [field]: v } : p)),
                            );
                          }}
                          className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs font-mono"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] text-slate-400 font-semibold">
                      {isAr ? 'الميزات المتقدمة (تشغيل / إيقاف)' : 'Advanced features (ON / OFF)'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PACKAGE_FEATURE_TOGGLES.map((ft) => {
                        const on = Boolean(pkg[ft.key]);
                        return (
                          <button
                            key={ft.key}
                            type="button"
                            onClick={() => {
                              setPackages((prev) =>
                                prev.map((p) =>
                                  p.id === pkg.id ? { ...p, [ft.key]: !on } : p,
                                ),
                              );
                            }}
                            className={`text-[10px] px-2 py-1 rounded-full font-bold cursor-pointer border transition-all ${
                              on
                                ? 'bg-[var(--portal-cta)]/20 text-teal-200 border-teal-500/40'
                                : 'bg-slate-800 text-slate-500 border-slate-700'
                            }`}
                          >
                            {isAr ? ft.ar : ft.en}: {on ? 'ON' : 'OFF'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">{isAr ? 'نموذج النص' : 'Text model'}</span>
                      <input
                        type="text"
                        value={pkg.text_model || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPackages((prev) =>
                            prev.map((p) => (p.id === pkg.id ? { ...p, text_model: v } : p)),
                          );
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-purple-200 text-xs font-mono"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-500">{isAr ? 'نموذج الصورة' : 'Image model'}</span>
                      <input
                        type="text"
                        value={pkg.image_model || ''}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPackages((prev) =>
                            prev.map((p) => (p.id === pkg.id ? { ...p, image_model: v } : p)),
                          );
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-purple-200 text-xs font-mono"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={savingPackageId === pkg.id}
                    onClick={async () => {
                      setSavingPackageId(pkg.id);
                      try {
                        const res = await updateAiApiPackage(pkg.id, {
                          label_en: pkg.label_en,
                          label_ar: pkg.label_ar,
                          list_price_sar: pkg.list_price_sar ?? pkg.price_sar,
                          price_sar: pkg.price_sar,
                          offer_enabled: pkg.offer_enabled ?? true,
                          offer_ends_at: pkg.offer_ends_at ?? null,
                          is_enabled: pkg.is_enabled,
                          payment_enabled: pkg.payment_enabled ?? true,
                          sales_enabled: pkg.sales_enabled ?? true,
                          chat_messages: pkg.chat_messages,
                          image_quota: pkg.image_quota,
                          video_quota: pkg.video_quota,
                          text_tokens: pkg.text_tokens,
                          auto_questions: pkg.auto_questions,
                          calling_minutes: pkg.calling_minutes,
                          credits: pkg.credits,
                          text_model: pkg.text_model,
                          image_model: pkg.image_model,
                          video_model: pkg.video_model,
                          feat_chat: pkg.feat_chat,
                          feat_customer_support: pkg.feat_customer_support,
                          feat_images: pkg.feat_images,
                          feat_video: pkg.feat_video,
                          feat_voice: pkg.feat_voice,
                          feat_video_coming_soon: pkg.feat_video_coming_soon ?? true,
                          feat_voice_coming_soon: pkg.feat_voice_coming_soon ?? true,
                          feat_fix_assistant: pkg.feat_fix_assistant,
                          feat_automation: pkg.feat_automation,
                          feat_product_copy: pkg.feat_product_copy,
                          expiry_days: pkg.expiry_days,
                        });
                        setPackages((prev) =>
                          prev.map((p) => (p.id === pkg.id ? { ...p, ...res.package } : p)),
                        );
                        toast(isAr ? 'تم حفظ الباقة.' : 'Package saved.', 'success');
                      } catch (err) {
                        toast(err instanceof Error ? err.message : String(err), 'error');
                      } finally {
                        setSavingPackageId(null);
                      }
                    }}
                    className="w-full unity-btn-primary py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    {savingPackageId === pkg.id
                      ? t.saving
                      : isAr
                        ? 'حفظ هذه الباقة'
                        : 'Save this package'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Per-store gates: packages / payment / AI usage off for any store */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <h3 className="text-base font-bold text-white">
              {isAr ? 'بوابات المتاجر (تشغيل / إيقاف)' : 'Store gates (ON / OFF)'}
            </h3>
            <p className="text-xs text-slate-400">
              {isAr
                ? 'أوقف الباقات أو الدفع أو الاستخدام لمتجر واحد — حتى لو الباقة مفعّلة عالمياً.'
                : 'Turn off packages, payment, or AI usage for one store — even if the package is globally ON.'}
            </p>
            {storeGates.length === 0 ? (
              <div className="text-sm text-slate-500">
                {isAr ? 'لا متاجر أو فشل التحميل.' : 'No stores or failed to load.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] text-slate-500 border-b border-slate-800">
                      <th className="py-2 pe-3">{isAr ? 'المتجر' : 'Store'}</th>
                      <th className="py-2 px-2">{isAr ? 'الباقات' : 'Packages'}</th>
                      <th className="py-2 px-2">{isAr ? 'الدفع' : 'Payment'}</th>
                      <th className="py-2 px-2">{isAr ? 'الاستخدام' : 'Usage'}</th>
                      <th className="py-2 ps-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {storeGates.map((g) => (
                      <tr key={g.store_id} className="border-b border-slate-800/80">
                        <td className="py-2 pe-3">
                          <div className="font-semibold text-white">{g.store_name || g.store_id}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{g.store_id}</div>
                        </td>
                        {(
                          [
                            'packages_enabled',
                            'payment_enabled',
                            'ai_usage_enabled',
                          ] as const
                        ).map((field) => (
                          <td key={field} className="py-2 px-2">
                            <button
                              type="button"
                              onClick={() => {
                                setStoreGates((prev) =>
                                  prev.map((row) =>
                                    row.store_id === g.store_id
                                      ? { ...row, [field]: !row[field] }
                                      : row,
                                  ),
                                );
                              }}
                              className={`text-[10px] px-2 py-1 rounded-full font-bold cursor-pointer ${
                                g[field]
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {g[field] ? 'ON' : 'OFF'}
                            </button>
                          </td>
                        ))}
                        <td className="py-2 ps-2">
                          <button
                            type="button"
                            disabled={savingGateStoreId === g.store_id}
                            onClick={async () => {
                              setSavingGateStoreId(g.store_id);
                              try {
                                const res = await updateAiApiStoreGate({
                                  store_id: g.store_id,
                                  packages_enabled: g.packages_enabled,
                                  payment_enabled: g.payment_enabled,
                                  ai_usage_enabled: g.ai_usage_enabled,
                                  disabled_reason: g.disabled_reason ?? null,
                                });
                                setStoreGates((prev) =>
                                  prev.map((row) =>
                                    row.store_id === g.store_id
                                      ? { ...row, ...res.gate, store_name: row.store_name }
                                      : row,
                                  ),
                                );
                                toast(isAr ? 'تم حفظ بوابة المتجر.' : 'Store gate saved.', 'success');
                              } catch (err) {
                                toast(err instanceof Error ? err.message : String(err), 'error');
                              } finally {
                                setSavingGateStoreId(null);
                              }
                            }}
                            className="text-xs px-3 py-1.5 rounded-lg unity-btn-primary cursor-pointer disabled:opacity-60"
                          >
                            {savingGateStoreId === g.store_id
                              ? t.saving
                              : isAr
                                ? 'حفظ'
                                : 'Save'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: Pricing & Cost Management — editable model unit prices */}
      {activeTab === 'pricing' && pricing && (
        <div className="space-y-6">
          {/* Spend Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400 font-medium">{isAr ? 'استهلاك API الفعلي هذا الشهر' : 'Actual API Spend This Month'}</span>
              <div className="text-2xl font-black text-white tabular-nums flex items-baseline gap-1">
                <span>${pricing.actual_spending_this_month_usd}</span>
                <span className="text-xs text-slate-400 font-normal">USD</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400 font-medium">{isAr ? 'الحد الشهري الأقصى للمنصة' : 'Monthly Spending Limit'}</span>
              <div className="text-2xl font-black text-purple-400 tabular-nums flex items-baseline gap-1">
                <span>${pricing.monthly_spending_limit_usd}</span>
                <span className="text-xs text-slate-400 font-normal">USD</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400 font-medium">{isAr ? 'نسبة الاستهلاك من الميزانية' : 'Budget Utilization'}</span>
              <div className="text-2xl font-black text-emerald-400 tabular-nums">
                {pricing.spending_percentage}%
              </div>
            </div>
          </div>

          {/* Editable model pricing (Master) */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-purple-400" />
              {isAr ? 'أسعار النماذج (قابلة للتعديل من الماستر)' : 'Model unit prices (Master editable)'}
            </h2>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
              <table className="w-full text-start text-xs sm:text-sm">
                <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3 text-start font-semibold">{isAr ? 'النموذج' : 'Model'}</th>
                    <th className="px-4 py-3 text-start font-semibold">{isAr ? 'تكلفة الصورة USD' : 'Image $'}</th>
                    <th className="px-4 py-3 text-start font-semibold">{isAr ? 'مدخلات / 1M' : 'Input / 1M'}</th>
                    <th className="px-4 py-3 text-start font-semibold">{isAr ? 'مخرجات / 1M' : 'Output / 1M'}</th>
                    <th className="px-4 py-3 text-start font-semibold">{isAr ? 'حفظ' : 'Save'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {pricing.models.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-semibold text-white">
                        {isAr ? m.name_ar : m.name_en}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          step={0.000001}
                          disabled={!m.supports_image_generation}
                          value={m.image_generation_price_usd}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 0;
                            setPricing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    models: prev.models.map((x) =>
                                      x.id === m.id ? { ...x, image_generation_price_usd: v } : x,
                                    ),
                                  }
                                : prev,
                            );
                          }}
                          className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-purple-300 font-mono text-xs disabled:opacity-40"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          step={0.000001}
                          value={m.input_token_price_per_1m_usd}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 0;
                            setPricing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    models: prev.models.map((x) =>
                                      x.id === m.id ? { ...x, input_token_price_per_1m_usd: v } : x,
                                    ),
                                  }
                                : prev,
                            );
                          }}
                          className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-mono text-xs"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          step={0.000001}
                          value={m.output_token_price_per_1m_usd}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 0;
                            setPricing((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    models: prev.models.map((x) =>
                                      x.id === m.id ? { ...x, output_token_price_per_1m_usd: v } : x,
                                    ),
                                  }
                                : prev,
                            );
                          }}
                          className="w-24 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-mono text-xs"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await updateGeminiModel(m.id, {
                                image_generation_price_usd: m.image_generation_price_usd,
                                input_token_price_per_1m_usd: m.input_token_price_per_1m_usd,
                                output_token_price_per_1m_usd: m.output_token_price_per_1m_usd,
                              });
                              toast(isAr ? 'تم حفظ سعر النموذج.' : 'Model pricing saved.', 'success');
                            } catch (err) {
                              toast(err instanceof Error ? err.message : String(err), 'error');
                            }
                          }}
                          className="text-xs px-2.5 py-1 rounded-lg bg-teal-600/30 text-teal-200 border border-teal-500/40 font-bold cursor-pointer hover:bg-teal-600/50"
                        >
                          {isAr ? 'حفظ' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Usage Analytics */}
      {activeTab === 'analytics' && analytics && (
        <div className="space-y-6">
          {/* Period Filter */}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-purple-400" />
              {isAr ? 'مؤشرات الأداء وتحليلات الاستخدام' : 'Usage Analytics & Performance KPIs'}
            </h2>
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              {(['today', '7d', '30d'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setAnalyticsPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition-all ${
                    analyticsPeriod === p ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {p === 'today' ? (isAr ? 'اليوم' : 'Today') : p === '7d' ? (isAr ? 'آخر 7 أيام' : '7 Days') : (isAr ? 'آخر 30 يوماً' : '30 Days')}
                </button>
              ))}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">{isAr ? 'إجمالي الصور المولدة' : 'Total Images Generated'}</span>
              <div className="text-2xl font-bold text-white tabular-nums">
                {analytics.cards.total_generated_images}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">{isAr ? 'إجمالي طلبات API' : 'Total API Requests'}</span>
              <div className="text-2xl font-bold text-white tabular-nums">
                {analytics.cards.total_api_requests}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">{isAr ? 'الطلبات الناجحة' : 'Successful Requests'}</span>
              <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                {analytics.cards.successful_requests}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
              <span className="text-xs text-slate-400">{isAr ? 'الطلبات المتعثرة' : 'Failed Requests'}</span>
              <div className="text-2xl font-bold text-rose-400 tabular-nums">
                {analytics.cards.failed_requests}
              </div>
            </div>
          </div>

          {/* Daily Trend Chart (SVG / HTML Bar) */}
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-400" />
              {isAr ? 'مخطط الاستخدام اليومي' : 'Daily Usage Activity'}
            </h3>

            {analytics.chart_daily.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isAr ? 'لا توجد بيانات استخدام في هذه الفترة' : 'No activity recorded in this period'}
              </div>
            ) : (
              <div className="flex items-end gap-2 h-44 pt-6 pb-2 px-2 overflow-x-auto">
                {analytics.chart_daily.map((pt, i) => {
                  const maxH = Math.max(1, ...analytics.chart_daily.map((x) => x.images + x.requests));
                  const hPct = Math.min(100, Math.max(6, Math.round(((pt.images + pt.requests) / maxH) * 100)));
                  return (
                    <div key={i} className="flex-1 min-w-[28px] flex flex-col items-center gap-1.5 h-full justify-end group">
                      <div className="text-[10px] text-slate-400 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
                        {pt.images}
                      </div>
                      <div
                        style={{ height: `${hPct}%` }}
                        className="w-full max-w-[24px] rounded-t-md bg-gradient-to-t from-purple-700 to-purple-400 hover:from-purple-600 hover:to-purple-300 transition-all shadow-sm"
                        title={`${pt.date}: ${pt.images} images, ${pt.requests} requests`}
                      />
                      <span className="text-[9px] text-slate-500 tracking-tighter truncate max-w-[36px]">
                        {pt.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: API Logs & Errors */}
      {activeTab === 'logs' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-purple-400" />
                  {isAr ? 'سجلات استدعاءات API والتحكم في الأخطاء' : 'API Request Logs & Error Diagnostics'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isAr ? 'مراقبة فورية لزمن الاستجابة وحالة كل طلب (مفاتيح API محمية ومحجوبة)' : 'Real-time response latency and request statuses (API keys and sensitive data masked)'}
                </p>
              </div>

              <span className="text-xs text-slate-400 font-mono">
                {isAr ? 'إجمالي السجلات:' : 'Total Records:'} {logsTotal}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
              <table className="w-full text-start text-xs sm:text-sm">
                <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'معرف الطلب' : 'Request ID'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'المتجر' : 'Store'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'النموذج' : 'Model'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'الحالة' : 'Status'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'زمن الاستجابة' : 'Latency'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'التكلفة' : 'Cost'}</th>
                    <th className="px-3 py-3 text-start font-semibold">{isAr ? 'التوقيت' : 'Timestamp'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 text-xs">
                        {isAr ? 'لا توجد سجلات بعد' : 'No API logs recorded yet'}
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/30">
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                          {log.request_id || log.id.slice(0, 12)}
                        </td>
                        <td className="px-3 py-2.5 text-white font-medium">
                          {log.store_name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-purple-300 text-xs">
                          {log.model_id}
                        </td>
                        <td className="px-3 py-2.5">
                          {log.status === 'success' ? (
                            <span className="text-[11px] px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-400">
                              200 OK
                            </span>
                          ) : (
                            <span className="text-[11px] px-2 py-0.5 rounded font-bold bg-rose-500/20 text-rose-400" title={log.error_message || ''}>
                              {log.error_code || 'Error'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-300">
                          {log.response_time_ms}ms
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-purple-400">
                          ${log.cost_usd}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-500">
                          {new Date(log.created_at).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: Advanced Settings */}
      {activeTab === 'advanced' && config && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-purple-400" />
              {isAr ? 'إعدادات الاتصال المتقدمة والتحمل' : 'Advanced Resilience & Fault Tolerance'}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'مهلة الاتصال (Timeout بالثواني)' : 'API Timeout (Seconds)'}
                </label>
                <input
                  type="number"
                  min="5"
                  max="180"
                  value={config.api_timeout_seconds}
                  onChange={(e) => setConfig({ ...config, api_timeout_seconds: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'الحد الأقصى لإعادة المحاولة (Retries)' : 'Max Retries on Provider Failure'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={config.max_retries}
                  onChange={(e) => setConfig({ ...config, max_retries: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'حد الطلبات في الدقيقة (Rate Limit RPM)' : 'Rate Limit RPM'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={config.rate_limit_per_minute}
                  onChange={(e) => setConfig({ ...config, rate_limit_per_minute: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  {isAr ? 'نموذج البديل التلقائي (Fallback)' : 'Fallback Model'}
                </label>
                <input
                  type="text"
                  value={config.fallback_model}
                  onChange={(e) => setConfig({ ...config, fallback_model: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            {/* Toggle Switches */}
            <div className="space-y-3 pt-2">
              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    {isAr ? 'تفعيل التحويل التلقائي للبديل عند انشغال النموذج' : 'Enable Provider Fallback on Saturation'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {isAr ? 'التحويل التلقائي لنموذج Flash Lite عند وصول النموذج الرئيسي للحد' : 'Switches to Flash Lite if primary model hits rate limit'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.provider_fallback_enabled}
                  onChange={(e) => setConfig({ ...config, provider_fallback_enabled: e.target.checked })}
                  className="w-5 h-5 accent-purple-600 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/50 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-white block">
                    {isAr ? 'وضع الصيانة الشامل للذكاء الاصطناعي' : 'Global Maintenance Mode'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {isAr ? 'إيقاف استدعاءات التجار مؤقتاً مع إظهار رسالة صيانة لطيفة' : 'Gracefully blocks new merchant requests during API updates'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.global_maintenance_mode}
                  onChange={(e) => setConfig({ ...config, global_maintenance_mode: e.target.checked })}
                  className="w-5 h-5 accent-purple-600 rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? t.saving : t.save}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit API Key Modal */}
      {keyModalOpen && (
        <GlobalModal
          isOpen={keyModalOpen}
          onClose={() => setKeyModalOpen(false)}
          title={isAr ? 'تحديث مفتاح Google Gemini API' : 'Update Google Gemini API Key'}
          size="md"
        >
          <div className="space-y-4 p-4 text-start font-[var(--font-ui)]">
            <p className="text-xs text-slate-400 leading-relaxed">
              {isAr
                ? 'أدخل مفتاح Google AI Studio الرسمي (يبدأ بـ AIzaSy...). سيتم حفظه بأمان على السيرفر واختباره مباشرة.'
                : 'Enter your official Google AI Studio API key (starts with AIzaSy...). It will be stored securely on the API server and verified immediately.'}
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {isAr ? 'المفتاح الجديد' : 'New API Key'}
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500 font-mono"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3">
              <button
                type="button"
                onClick={() => setKeyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleUpdateApiKey}
                disabled={saving || !keyInput.trim()}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? (isAr ? 'جاري التحقق...' : 'Verifying...') : (isAr ? 'حفظ واختبار' : 'Save & Verify')}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}

      {/* Manual Credit Adjustment Modal */}
      {creditModalOpen && selectedMerchant && (
        <GlobalModal
          isOpen={creditModalOpen}
          onClose={() => setCreditModalOpen(false)}
          title={isAr ? `تعديل رصيد متجر: ${selectedMerchant.store_name}` : `Adjust Credits: ${selectedMerchant.store_name}`}
          size="md"
        >
          <div className="space-y-4 p-4 text-start font-[var(--font-ui)]">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
              <span className="text-slate-400 block">{isAr ? 'الرصيد الحالي:' : 'Current Balance:'}</span>
              <span className="text-base font-bold text-purple-400 font-mono">
                {selectedMerchant.remaining_credits} {isAr ? 'صورة' : 'credits'}
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {isAr ? 'مقدار التعديل (موجب للإضافة، سالب للخصم)' : 'Adjustment Amount (+ to add, - to deduct)'}
              </label>
              <input
                type="number"
                value={creditAmount}
                onChange={(e) => setCreditAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500 font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {isAr ? 'سبب التعديل (يُسجل في دفتر التدقيق)' : 'Reason (Recorded in Audit Ledger)'}
              </label>
              <input
                type="text"
                value={creditReason}
                onChange={(e) => setCreditReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3">
              <button
                type="button"
                onClick={() => setCreditModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleAdjustCredits}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'تأكيد التعديل' : 'Confirm Adjustment')}
              </button>
            </div>
          </div>
        </GlobalModal>
      )}
    </div>
  );
};
