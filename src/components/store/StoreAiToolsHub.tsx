import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CreditCard,
  Image as ImageIcon,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { StoreAiMediaGenerator } from './StoreAiMediaGenerator';
import { StoreAiPaymentModal } from './StoreAiPaymentModal';
import { StoreAiQuotaMeter } from './StoreAiQuotaMeter';
import { StoreAiProviderTabs } from './StoreAiProviderTabs';
import { StoreAiAgentAudit } from './StoreAiAgentAudit';
import { StoreGrowthAdvisor } from './StoreGrowthAdvisor';
import {
  askAiSuiteAutomation,
  fetchAiSuiteStatus,
  runAiEngineModule,
  type AiSuiteModule,
  type AiSuiteStatus,
} from '../../services/storeAiSuiteApi';

export interface StoreAiToolsHubProps {
  onNavigateTab?: (tab: string) => void;
}

type MainTab =
  | 'overview'
  | 'agent'
  | 'images'
  | 'growth';

interface GrowthLibraryItem {
  id: string;
  module: string;
  prompt: string;
  result: string;
  createdAt: string;
}

export const StoreAiToolsHub: React.FC<StoreAiToolsHubProps> = ({ onNavigateTab }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [activeTab, setActiveTab] = useState<MainTab>('overview');
  const [suite, setSuite] = useState<AiSuiteStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [payModule, setPayModule] = useState<AiSuiteModule>('text');

  // ========================================================
  // 4. Growth, SEO & Copy State & Dedicated Data
  // ========================================================
  const [growthModule, setGrowthModule] = useState<string>('seo_assistant');
  const [growthPrompt, setGrowthPrompt] = useState('');
  const [growthResult, setGrowthResult] = useState('');
  const [growthBusy, setGrowthBusy] = useState(false);
  const [copyLibrary, setCopyLibrary] = useState<GrowthLibraryItem[]>(() => {
    if (!storeId) return [];
    try {
      const saved = localStorage.getItem(`souq_ai_copy_lib_${storeId}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync state to localStorage per store
  useEffect(() => {
    if (!storeId) return;
    try {
      localStorage.setItem(`souq_ai_copy_lib_${storeId}`, JSON.stringify(copyLibrary));
    } catch {}
  }, [copyLibrary, storeId]);

  // Load suite status (إيصالات السداد moved to Payments hub)
  const loadAll = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const data = await fetchAiSuiteStatus(storeId);
      setSuite(data);
    } catch (e) {
      // Status 500/timeout: keep hub usable — free trial defaults (not fake paid Connected).
      setSuite((prev) =>
        prev ?? {
          store_id: storeId,
          pro_eligible: true,
          plan_code: 'free',
          openai_key_configured: false,
          gemini_ready: false,
          trial: {
            limit: 5,
            used: 0,
            remaining: 5,
            status: 'active',
            is_active: true,
            is_paid: false,
          },
          modules: {
            images: {
              module: 'images',
              pro_eligible: true,
              enabled: false,
              unlocked: false,
              payment_status: 'unpaid',
            },
            text: {
              module: 'text',
              pro_eligible: true,
              enabled: false,
              unlocked: false,
              payment_status: 'unpaid',
            },
            automation: {
              module: 'automation',
              pro_eligible: true,
              enabled: false,
              unlocked: false,
              payment_status: 'unpaid',
            },
          },
          engine_modules: [],
          payments: [],
          payment_packages: [],
          bank_transfer_details: {
            bank_name_ar: '',
            bank_name_en: '',
            beneficiary_name_ar: '',
            beneficiary_name_en: '',
            iban: '',
            account_number: '',
            stc_pay_phone: '',
            vat_number: '',
          },
          online_payment: { ready: false, status: 'not_connected', gateway: 'moyasar', methods: [] },
          levels: {},
          master_owned: true,
          note_en: 'AI status temporarily unavailable. Free trial defaults shown until API recovers.',
          note_ar: 'حالة الذكاء غير متاحة مؤقتاً. تظهر التجربة المجانية حتى يعود الاتصال.',
        },
      );
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setLoading(false);
    }
  }, [storeId, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openUpgradeModal = (mod: AiSuiteModule = 'text') => {
    setPayModule(mod);
    setPayOpen(true);
  };

  // Run Growth / Marketing Tool
  const handleRunGrowth = async () => {
    if (!growthPrompt.trim() || !storeId) return;
    setGrowthBusy(true);
    setGrowthResult('');
    try {
      let res;
      if (growthModule === 'analytics_assistant') {
        res = await askAiSuiteAutomation(storeId, growthPrompt);
      } else {
        res = await runAiEngineModule(storeId, growthModule, growthPrompt);
      }

      if (res.ok && res.data?.content) {
        const content = res.data.content;
        setGrowthResult(content);
        setCopyLibrary((prev) => [
          {
            id: `copy_${Date.now()}`,
            module: growthModule,
            prompt: growthPrompt.trim(),
            result: content,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev.slice(0, 29),
        ]);
        void loadAll();
      } else if (res.payment_required) {
        openUpgradeModal('text');
        toast(res.message || (isAr ? 'تم استهلاك الرصيد التجريبي، يُرجى الترقية' : 'Free trial exhausted. Please upgrade plan.'), 'error');
      } else {
        toast(res.message || (isAr ? 'تعذر توليد المحتوى' : 'Error generating content'), 'error');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setGrowthBusy(false);
    }
  };

  // Nav Items - 7 EQUAL SIZE BUTTONS
  const navButtons: Array<{
    id: MainTab;
    labelEn: string;
    labelAr: string;
    Icon: React.ElementType;
    badge?: string;
    accentColor: string;
  }> = [
    {
      id: 'overview',
      labelEn: 'All AI Hub',
      labelAr: 'مركز الوكلاء',
      Icon: Sparkles,
      accentColor: 'indigo',
    },
    {
      id: 'agent',
      labelEn: 'Store Audit Agent',
      labelAr: 'وكيل تدقيق المتجر',
      Icon: ShieldCheck,
      badge: isAr ? 'مباشر' : 'Live',
      accentColor: 'purple',
    },
    {
      id: 'images',
      labelEn: 'Creative Studio',
      labelAr: 'استوديو الصور',
      Icon: ImageIcon,
      accentColor: 'purple',
    },
    {
      id: 'growth',
      labelEn: 'Growth Advisor',
      labelAr: 'مستشار النمو',
      Icon: Megaphone,
      accentColor: 'rose',
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto space-y-7 pt-4 sm:pt-6 pb-20 px-3 sm:px-6 lg:px-8 overflow-x-hidden" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight" style={{ color: 'var(--text)' }}>
              {isAr ? 'منظومة وكلاء الذكاء الاصطناعي للمتجر' : 'Store AI Agents Suite'}
            </h1>
            <span
              className="text-[11px] font-black px-3 py-1 rounded-full border shadow-sm uppercase tracking-wider"
              style={{
                borderColor: 'var(--border)',
                background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                color: 'var(--accent)',
              }}
            >
              {(suite?.trial?.is_paid
              ? suite?.plan_code
              : suite?.trial?.is_active
                ? 'trial'
                : suite?.plan_code || 'free'
            )?.toUpperCase() || 'FREE'}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAr ? 'معتمد ومحمي' : 'Enterprise Grade'}
            </span>
          </div>
          <p className="text-xs sm:text-[13px] mt-1.5 font-medium leading-relaxed max-w-3xl" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'بيانات حقيقية لهذا المتجر: صور · دردشة · إصلاح · نمو. التجربة المجانية ثم باقات بحدود رصيد. الصوت والفيديو قريباً. إيصالات السداد من صفحة المدفوعات.'
              : 'Real store data: Images · Chat · Bug fix · Growth. Free trial then paid limited credits. Voice & video Coming Soon. Payment receipts live under Payments.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-all shadow-sm"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث السعات' : 'Refresh Quota'}</span>
          </button>
          <button
            type="button"
            onClick={() => openUpgradeModal('text')}
            className="unity-btn-primary px-5 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 cursor-pointer shadow-lg hover:brightness-110 transition-all"
          >
            <CreditCard className="w-4 h-4" />
            <span>{isAr ? 'ترقية الباقة والدفع' : 'Upgrade & Pay'}</span>
          </button>
        </div>
      </div>

      <StoreAiProviderTabs
        suite={suite}
        loading={loading}
        isAr={isAr}
        onUpgradeClick={() => openUpgradeModal('text')}
      />

      {/* Top Quota Meter & 5-Item Free Trial Strip */}
      <StoreAiQuotaMeter
        suite={suite}
        loading={loading}
        isAr={isAr}
        onLockedClick={openUpgradeModal}
        onUpgradeClick={() => openUpgradeModal('text')}
      />

      {/* ======================================================== */}
      {/* AI TOOL NAV — big equal cards (2×4), full labels, no truncate */}
      {/* ======================================================== */}
      <div className="w-full">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {navButtons.map((btn) => {
            const active = activeTab === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  if (btn.id === 'growth' && onNavigateTab) {
                    onNavigateTab('growth-advisor');
                    return;
                  }
                  setActiveTab(btn.id);
                }}
                className={`w-full min-h-[108px] sm:min-h-[118px] p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-2.5 relative select-none text-center ${
                  active
                    ? 'shadow-md font-black'
                    : 'hover:opacity-95 font-bold hover:shadow-sm'
                }`}
                style={{
                  background: active ? 'var(--portal-cta)' : 'var(--surface)',
                  borderColor: active ? 'transparent' : 'var(--border)',
                  color: active ? '#ffffff' : 'var(--text)',
                }}
              >
                <div
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: active ? 'rgba(255,255,255,0.2)' : 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                    color: active ? '#fff' : 'var(--accent)',
                  }}
                >
                  <btn.Icon className="w-5 h-5 sm:w-[22px] sm:h-[22px]" />
                </div>
                <span className="text-[13px] sm:text-sm leading-snug tracking-tight whitespace-normal break-words px-0.5 w-full">
                  {isAr ? btn.labelAr : btn.labelEn}
                </span>

                {btn.badge ? (
                  <span
                    className={`text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full font-black uppercase tracking-wider ${
                      active
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                    }`}
                  >
                    {btn.badge}
                  </span>
                ) : (
                  <span
                    className={`text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full font-semibold ${
                      active
                        ? 'bg-white/20 text-white'
                        : ''
                    }`}
                    style={!active ? { color: 'var(--muted)' } : undefined}
                  >
                    {active ? (isAr ? 'الصفحة النشطة' : 'Active') : (isAr ? 'فتح' : 'Open')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1. OVERVIEW & QUICK LAUNCHER TAB (SPACIOUS LUXURY CARDS) */}
      {/* ======================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-7">
          {/* AI Store Setup & Health Audit Agent Featured Luxury Hero */}
          <div
            onClick={() => setActiveTab('agent')}
            className="p-6 sm:p-7 rounded-2xl border transition-all duration-300 hover:shadow-md cursor-pointer relative overflow-hidden group select-none"
            style={{
              background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform"
                  style={{ background: 'var(--portal-cta)' }}
                >
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base sm:text-lg font-black tracking-tight" style={{ color: 'var(--text)' }}>
                      {isAr ? 'وكيل تدقيق وفحص إعدادات المتجر الشامل' : 'AI Store Setup & Health Audit Agent'}
                    </h3>
                    <span
                      className="px-3 py-0.5 rounded-full text-[10px] font-black tracking-wider"
                      style={{
                        background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                        color: 'var(--accent)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {isAr ? 'مجاني بالكامل' : 'Free audit'}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                      style={{
                        background: 'color-mix(in srgb, #10b981 12%, var(--surface))',
                        color: '#059669',
                        border: '1px solid color-mix(in srgb, #10b981 30%, var(--border))',
                      }}
                    >
                      {isAr ? 'فحص تلقائي' : 'Auto Health Check'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] font-medium mt-1.5 leading-relaxed max-w-3xl" style={{ color: 'var(--muted)' }}>
                    {isAr
                      ? 'يكتشف أي نقص في بوابات الدفع، الشحن، الضرائب، السياسات، أو تحسين الظهور ويعرض خيارات: الإصلاح اليدوي أو الإصلاح الذكي أو التأجيل.'
                      : 'Comprehensive store audit: scans payment gateways, shipping, VAT, legal terms, and SEO. Offers auto-fix or manual review.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="unity-btn-primary px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2">
                  <Wand2 className="w-4 h-4" />
                  <span>{isAr ? 'تشغيل وكيل التدقيق' : 'Launch Setup Agent'}</span>
                  <ChevronRight className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
                </span>
              </div>
            </div>
          </div>

          {/* 6 Ultra-Luxury Enterprise Feature Cards - Spacious & Responsive */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {/* Card 1: Creative Images Studio */}
            <div
              onClick={() => setActiveTab('images')}
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-2xl hover:border-purple-500/60 hover:-translate-y-1 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[310px]"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/25 group-hover:scale-105 transition-transform ring-1 ring-white/10">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', color: 'var(--accent)', border: '1px solid var(--border)' }}>
                    {isAr ? 'استوديو الصور' : 'Image Studio'}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-black mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'استوديو توليد وتصميم الصور بالذكاء' : 'AI Creative Image Studio'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'توليد صور إعلانية وبوسترات منتجات مطابقة لهوية المتجر بدقة 4K مع مقاسات مخصصة لإنستغرام، سناب شات، وموقع المتجر.'
                    : 'Generate high-res commercial product photography, social banners, and marketing mockups tailored to your brand.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>{isAr ? 'تصوير منتجات احترافي وعزل الخلفيات' : 'Product studio & background staging'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>{isAr ? 'تصدير مباشر لمكتبة وسائط المتجر' : 'Direct export to store media library'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-black pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'فتح استوديو الصور' : 'Open Studio Page'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Card 5: Store Growth AI (same page as tab=growth-advisor) */}
            <div
              onClick={() => {
                if (onNavigateTab) onNavigateTab('growth-advisor');
                else setActiveTab('growth');
              }}
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-2xl hover:border-rose-500/60 hover:-translate-y-1 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[310px]"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/25 group-hover:scale-105 transition-transform ring-1 ring-white/10">
                    <Megaphone className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider" style={{ background: 'color-mix(in srgb, #f43f5e 12%, var(--surface))', color: '#e11d48', border: '1px solid var(--border)' }}>
                    {isAr ? 'ذكاء نمو حقيقي' : 'Real AI chat'}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-black mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'مستشار نمو المتجر بالذكاء الاصطناعي' : 'Store Growth AI Advisor'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'إشارات حقيقية من متجرك + محادثة ذكاء اصطناعي لكل إشارة — بدون بيانات وهمية.'
                    : 'Live store signals plus real AI chat per signal — zero fake KPIs.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>{isAr ? 'إشارات الطلبات والشحن والإعداد' : 'Orders, shipping & setup signals'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span>{isAr ? 'خيارات وحل عبر الدردشة الحقيقية' : 'Options & plan via live AI chat'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-black pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'فتح مستشار النمو' : 'Open Growth Advisor'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 0. AI STORE SETUP & HEALTH AUDITOR AGENT PAGE */}
      {/* ======================================================== */}
      {activeTab === 'agent' && (
        <StoreAiAgentAudit
          onNavigateTab={onNavigateTab}
          onBackToOverview={() => setActiveTab('overview')}
        />
      )}

      {/* ======================================================== */}
      {/* 2. AI CREATIVE IMAGE STUDIO PAGE */}
      {/* ======================================================== */}
      {activeTab === 'images' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 text-xs font-black text-accent hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              {isAr ? 'العودة لمركز الوكلاء' : 'Back to All AI Agents Hub'}
            </button>
            <span className="text-xs font-black text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              {isAr ? 'استوديو Gemini — صور حقيقية لكل متجر' : 'Gemini Studio — real images per store'}
            </span>
          </div>

          <StoreAiMediaGenerator
            onNavigateTab={onNavigateTab}
            onBeforeGenerate={() => {
              if (suite?.store_ai_gate && suite.store_ai_gate.ai_usage_enabled === false) {
                toast(
                  isAr
                    ? 'تم إيقاف الذكاء الاصطناعي لهذا المتجر من الماستر.'
                    : 'AI usage is disabled for this store by Master.',
                  'error',
                );
                return false;
              }
              return true;
            }}
            onPaymentRequired={() => openUpgradeModal('images')}
          />
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. AUTONOMOUS STORE GROWTH ADVISOR DEDICATED PAGE */}
      {/* ======================================================== */}
      {activeTab === 'growth' && (
        <div className="space-y-6">
          {/* Breadcrumb Header */}
          <div className="flex items-center justify-between p-3 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 text-xs font-black text-accent hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              {isAr ? 'العودة لمركز الوكلاء' : 'Back to All AI Agents Hub'}
            </button>
            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              {isAr ? 'مستشار نمو المتجر الذكي والأتمتة المستقلة' : 'Autonomous AI Store Growth Advisor'}
            </span>
          </div>

          <StoreGrowthAdvisor onNavigateTab={onNavigateTab} />
        </div>
      )}

      {/* Real Payment & Slip Upload Modal */}
      <StoreAiPaymentModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        isAr={isAr}
        storeId={storeId}
        module={payModule}
        packages={suite?.payment_packages || []}
        bankDetails={suite?.bank_transfer_details}
        onlinePayment={suite?.online_payment ?? null}
        trial={suite?.trial ?? null}
        onPaymentSuccess={() => {
          void loadAll();
        }}
      />
    </div>
  );
};

export default StoreAiToolsHub;
