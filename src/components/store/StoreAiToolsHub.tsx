import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Eraser,
  ExternalLink,
  FileText,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { getStoreDisplayName } from '../../utils/storeLocalization';
import { useToast } from '../common/ToastProvider';
import { StoreAiStudio } from './StoreAiStudio';
import { StoreAiPaymentModal } from './StoreAiPaymentModal';
import { StoreAiQuotaMeter } from './StoreAiQuotaMeter';
import { StoreAiAgentAudit } from './StoreAiAgentAudit';
import {
  fetchAiPayments,
  fetchAiSuiteStatus,
  runAiEngineModule,
  type AiPaymentRecord,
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
  | 'support'
  | 'calling'
  | 'payments';

type SupportTone = 'saudi' | 'formal' | 'english';
type SupportChannel = 'whatsapp' | 'email' | 'livechat';
type SupportLength = 'short' | 'medium' | 'detailed';

interface SupportHistoryItem {
  id: string;
  query: string;
  reply: string;
  tone: SupportTone;
  channel: SupportChannel;
  length: SupportLength;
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

  // Copied indicator
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // ========================================================
  // 1. Customer Support State & Dedicated Data
  // ========================================================
  const storeName = getStoreDisplayName(activeStore, locale) || activeStore?.name || '';
  const [supportQuery, setSupportQuery] = useState('');
  const [supportTone, setSupportTone] = useState<SupportTone>('saudi');
  const [supportChannel, setSupportChannel] = useState<SupportChannel>('whatsapp');
  const [supportLength, setSupportLength] = useState<SupportLength>('medium');
  const [supportFacts, setSupportFacts] = useState('');
  const [supportReply, setSupportReply] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportHistory, setSupportHistory] = useState<SupportHistoryItem[]>(() => {
    if (!storeId) return [];
    try {
      const saved = localStorage.getItem(`souq_ai_support_history_${storeId}`);
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map((row: Partial<SupportHistoryItem> & { id?: string }) => ({
        id: String(row.id || `supp_${Date.now()}`),
        query: String(row.query || ''),
        reply: String(row.reply || ''),
        tone: (row.tone === 'formal' || row.tone === 'english' ? row.tone : 'saudi') as SupportTone,
        channel: (row.channel === 'email' || row.channel === 'livechat' ? row.channel : 'whatsapp') as SupportChannel,
        length: (row.length === 'short' || row.length === 'detailed' ? row.length : 'medium') as SupportLength,
        createdAt: String(row.createdAt || ''),
      }));
    } catch {
      return [];
    }
  });

  // ========================================================
  // 4. Payments List State (Growth Advisor = separate sidebar page)
  // ========================================================
  const [paymentsList, setPaymentsList] = useState<AiPaymentRecord[]>([]);
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');

  // Sync support draft history per store (real API replies only — UI cache)
  useEffect(() => {
    if (!storeId) return;
    try {
      localStorage.setItem(`souq_ai_support_history_${storeId}`, JSON.stringify(supportHistory));
    } catch {}
  }, [supportHistory, storeId]);

  // Load Status + Payments
  const loadAll = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const data = await fetchAiSuiteStatus(storeId);
      setSuite(data);
      if (data.payments) {
        setPaymentsList(data.payments);
      } else {
        try {
          const pays = await fetchAiPayments(storeId);
          setPaymentsList(pays);
        } catch {
          setPaymentsList([]);
        }
      }
    } catch (e) {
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

  const handleCopy = (text: string, id: string = 'generic') => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
    toast(isAr ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard', 'success');
  };

  // Run AI Customer Support — one language only (no EN↔AR mix in reply)
  const handleRunSupport = async () => {
    if (!storeId) return;
    const inquiry = supportQuery.trim();
    if (inquiry.length < 2) {
      toast(isAr ? 'اكتب استفسار العميل (حرفان على الأقل)' : 'Enter the customer inquiry (at least 2 characters)', 'error');
      return;
    }
    setSupportBusy(true);
    setSupportReply('');
    try {
      const channelLabelEn =
        supportChannel === 'email' ? 'Email' : supportChannel === 'livechat' ? 'Live chat' : 'WhatsApp';
      const channelLabelAr =
        supportChannel === 'email' ? 'بريد إلكتروني' : supportChannel === 'livechat' ? 'محادثة مباشرة' : 'واتساب';
      const channelLabel = supportTone === 'english' ? channelLabelEn : channelLabelAr;
      const lengthLabel =
        supportLength === 'short'
          ? 'short (2–4 sentences)'
          : supportLength === 'detailed'
            ? 'detailed (clear steps, still polite)'
            : 'medium (1 short paragraph)';
      const facts = supportFacts.trim();
      const storeLine = storeName ? `Store name: ${storeName}` : 'Store name: (this merchant store)';

      const promptText =
        supportTone === 'english'
          ? [
              'ROLE: Saudi ecommerce store customer-support agent.',
              storeLine,
              'LANGUAGE LOCK: English ONLY. Do not use Arabic script. Do not use Latin transliteration of Arabic (no Ahlan, Marhaba, Shukran, Wallah).',
              `CHANNEL: Draft a ready-to-send ${channelLabel} reply.`,
              `LENGTH: ${lengthLabel}.`,
              'Be polite and factual. Never invent order IDs, fees, tracking numbers, refunds, or payment status.',
              facts ? `Merchant-confirmed facts (use only these; do not invent more):\n${facts}` : 'No extra merchant facts provided — ask for missing real facts instead of inventing.',
              `Customer inquiry:\n${inquiry}`,
              'Output: ONLY the customer-facing reply text. No preamble.',
            ].join('\n')
          : supportTone === 'formal'
            ? [
                'الدور: موظف دعم عملاء لمتجر إلكتروني سعودي.',
                storeLine,
                'قاعدة اللغة: الرد بالعربية الفصحى فقط. ممنوع أي كلمة إنجليزية أو خليط أو كتابة عربية بحروف لاتينية.',
                `القناة: صِغ رداً جاهزاً للإرسال عبر ${channelLabel}.`,
                `الطول: ${supportLength === 'short' ? 'قصير (٢–٤ جمل)' : supportLength === 'detailed' ? 'مفصّل بخطوات واضحة' : 'متوسط (فقرة قصيرة)'}.`,
                'كن مهذباً وواقعياً. لا تخترع أرقام طلب أو رسوم أو تتبع أو استرجاع أو حالة دفع.',
                facts
                  ? `حقائق أكدها التاجر (استخدمها فقط ولا تخترع غيرها):\n${facts}`
                  : 'لا توجد حقائق إضافية من التاجر — اطلب المعلومة الحقيقية بدل الاختراع.',
                `استفسار العميل:\n${inquiry}`,
                'المخرجات: نص رد العميل فقط بدون مقدمة.',
              ].join('\n')
            : [
                'الدور: موظف دعم عملاء لمتجر إلكتروني سعودي.',
                storeLine,
                'قاعدة اللغة: الرد باللهجة السعودية العامية فقط. ممنوع إنجليزي أو خليط (لا Ahlan / Welcome باللاتيني).',
                `القناة: صِغ رداً جاهزاً للإرسال عبر ${channelLabel}.`,
                `الطول: ${supportLength === 'short' ? 'قصير (٢–٤ جمل)' : supportLength === 'detailed' ? 'مفصّل بخطوات واضحة' : 'متوسط (فقرة قصيرة)'}.`,
                'كن ودوداً وواقعياً. لا تخترع أرقام طلب أو رسوم أو تتبع أو استرجاع أو حالة دفع.',
                facts
                  ? `حقائق أكدها التاجر (استخدمها فقط ولا تخترع غيرها):\n${facts}`
                  : 'لا توجد حقائق إضافية من التاجر — اطلب المعلومة الحقيقية بدل الاختراع.',
                `استفسار العميل:\n${inquiry}`,
                'المخرجات: نص رد العميل فقط بدون مقدمة.',
              ].join('\n');

      const apiLocale =
        supportTone === 'english' ? 'en' : supportTone === 'formal' ? 'ar' : 'ar-saudi';
      const res = await runAiEngineModule(storeId, 'customer_support', promptText, {
        locale: apiLocale,
        tone: supportTone,
      });
      if (res.ok && res.data?.content) {
        const replyText = String(res.data.content || '').trim();
        setSupportReply(replyText);
        setSupportHistory((prev) => [
          {
            id: `supp_${Date.now()}`,
            query: inquiry,
            reply: replyText,
            tone: supportTone,
            channel: supportChannel,
            length: supportLength,
            createdAt: new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...prev.slice(0, 24),
        ]);
        void loadAll();
        toast(isAr ? 'تم توليد رد الدعم' : 'Support reply generated', 'success');
      } else if (res.payment_required) {
        openUpgradeModal('text');
        toast(
          (isAr && res.message_ar ? res.message_ar : null) ||
            res.message ||
            (isAr ? 'تم استهلاك الرصيد التجريبي، يُرجى الترقية' : 'Free trial exhausted. Please upgrade plan.'),
          'error',
        );
      } else {
        toast(
          (isAr && res.message_ar ? res.message_ar : null) ||
            res.message ||
            (isAr ? 'تعذر توليد رد الدعم' : 'Error generating support reply'),
          'error',
        );
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setSupportBusy(false);
    }
  };

  // Voice calling = Coming Soon — never fake a live phone call / invent discounts
  const handleStartCall = () => {
    toast(
      isAr
        ? 'المكالمات الصوتية غير مفعّلة بعد. ستظهر هنا بعد تفعيلها من الماستر.'
        : 'Voice calling is not enabled yet. It will appear here after Master unlocks it.',
      'error',
    );
  };

  // Nav Items — Growth Advisor lives on its own sidebar page (not inside AI Tools)
  const navButtons: Array<{
    id: MainTab;
    labelEn: string;
    labelAr: string;
    Icon: React.ElementType;
    badge?: string;
    badgeKind?: 'live' | 'soon';
  }> = [
    {
      id: 'overview',
      labelEn: 'All AI Hub',
      labelAr: 'مركز الوكلاء',
      Icon: Sparkles,
    },
    {
      id: 'agent',
      labelEn: 'Store Audit Agent',
      labelAr: 'وكيل تدقيق المتجر',
      Icon: ShieldCheck,
      badge: isAr ? 'مباشر' : 'Live',
      badgeKind: 'live',
    },
    {
      id: 'images',
      labelEn: 'Creative Studio',
      labelAr: 'استوديو الصور',
      Icon: ImageIcon,
      badge: suite?.gemini_ready ? (isAr ? 'مباشر' : 'Live') : (isAr ? 'قريباً' : 'Coming Soon'),
      badgeKind: suite?.gemini_ready ? 'live' : 'soon',
    },
    {
      id: 'support',
      labelEn: 'Customer Support',
      labelAr: 'دعم العملاء',
      Icon: Headphones,
      badge: suite?.gemini_ready || suite?.openai_key_configured ? (isAr ? 'مباشر' : 'Live') : (isAr ? 'قريباً' : 'Coming Soon'),
      badgeKind: suite?.gemini_ready || suite?.openai_key_configured ? 'live' : 'soon',
    },
    {
      id: 'calling',
      labelEn: 'Voice Calling',
      labelAr: 'المكالمات الذكية',
      Icon: PhoneCall,
      badge: isAr ? 'قريباً' : 'Coming Soon',
      badgeKind: 'soon',
    },
    {
      id: 'payments',
      labelEn: 'Payment Slips',
      labelAr: 'إيصالات السداد',
      Icon: CreditCard,
    },
  ];

  const realPayments = useMemo(() => {
    return paymentsList.filter((p) => {
      const ref = String(p.transaction_ref || '').toUpperCase();
      const name = String(p.package_name || p.package_id || '').toUpperCase();
      // Hide smoke / test / dummy rows — never show as live merchant history
      if (ref.startsWith('SMOKE') || ref.includes('TEST') || ref.includes('DUMMY') || ref.includes('FAKE')) {
        return false;
      }
      if (name.includes('SMOKE') || name.includes('DUMMY')) return false;
      return true;
    });
  }, [paymentsList]);

  const filteredPayments = useMemo(() => {
    if (paymentFilter === 'all') return realPayments;
    return realPayments.filter((p) => p.status === paymentFilter);
  }, [realPayments, paymentFilter]);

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
              {suite?.plan_code ? String(suite.plan_code).toUpperCase() : (isAr ? '—' : '—')}
            </span>
            {suite?.pro_eligible ? (
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isAr ? 'الباقة مفعّلة' : 'Plan active'}
              </span>
            ) : null}
          </div>
          <p className="text-xs sm:text-[13px] mt-1.5 font-medium leading-relaxed max-w-3xl" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'منصة موحدة لوكلاء الذكاء الاصطناعي (استوديو الصور، خدمة العملاء، تدقيق المتجر، المكالمات الذكية، وإيصالات السداد). مستشار النمو صفحة منفصلة من القائمة الجانبية.'
              : 'AI suite · image studio, support, store audit, voice calling, and payment slips. Growth Advisor is a separate sidebar page.'}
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {navButtons.map((btn) => {
            const active = activeTab === btn.id;
            const soon = btn.badgeKind === 'soon';
            const live = btn.badgeKind === 'live';
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setActiveTab(btn.id)}
                className={`w-full min-h-[100px] sm:min-h-[110px] p-3 sm:p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-2 relative select-none text-center ${
                  active ? 'shadow-md font-semibold' : 'hover:shadow-sm font-medium'
                }`}
                style={{
                  background: active ? 'var(--portal-cta)' : 'var(--surface)',
                  backgroundColor: active ? 'var(--portal-600, var(--accent))' : 'var(--surface)',
                  borderColor: active
                    ? 'transparent'
                    : 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                  color: active ? '#ffffff' : 'var(--text)',
                }}
              >
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: active
                      ? 'rgba(255,255,255,0.22)'
                      : 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                    color: active ? '#fff' : 'var(--portal-600, var(--accent))',
                  }}
                >
                  <btn.Icon className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                </div>
                <span className="text-[12px] sm:text-[13px] leading-snug tracking-tight whitespace-normal break-words px-0.5 w-full">
                  {isAr ? btn.labelAr : btn.labelEn}
                </span>

                {btn.badge ? (
                  <span
                    className="text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider"
                    style={
                      active
                        ? { background: 'rgba(255,255,255,0.22)', color: '#fff' }
                        : soon
                          ? {
                              background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                              color: 'var(--portal-600, var(--accent))',
                              border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
                            }
                          : live
                            ? {
                                background: 'color-mix(in srgb, #10b981 14%, var(--surface))',
                                color: '#059669',
                                border: '1px solid color-mix(in srgb, #10b981 30%, var(--border))',
                              }
                            : {
                                background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                                color: 'var(--accent)',
                              }
                    }
                  >
                    {btn.badge}
                  </span>
                ) : (
                  <span
                    className="text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full font-medium"
                    style={
                      active
                        ? { background: 'rgba(255,255,255,0.2)', color: '#fff' }
                        : { color: 'var(--muted)' }
                    }
                  >
                    {active ? (isAr ? 'نشط' : 'Active') : isAr ? 'فتح' : 'Open'}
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
                      ? 'يفحص إعدادات الدفع والشحن والضريبة والسياسات وتحسين الظهور، ويعرض خيارات الإكمال اليدوي أو المساعدة الذكية أو التأجيل.'
                      : 'Reviews payments, shipping, VAT, policies and SEO — then offers manual setup, AI help, or snooze.'}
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
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[310px]"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform"
                    style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
                  >
                    <ImageIcon className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wider" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', color: 'var(--portal-600, var(--accent))', border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))' }}>
                    {suite?.gemini_ready ? (isAr ? 'مباشر' : 'Live') : (isAr ? 'استوديو الصور' : 'Image Studio')}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'استوديو توليد وتصميم الصور بالذكاء' : 'AI Creative Image Studio'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'توليد صور إعلانية وبوسترات منتجات مطابقة لهوية المتجر بدقة 4K مع مقاسات مخصصة لإنستغرام، سناب شات، وموقع المتجر.'
                    : 'Generate high-res commercial product photography, social banners, and marketing mockups tailored to your brand.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'تصوير منتجات احترافي وعزل الخلفيات' : 'Product studio & background staging'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'تصدير مباشر لمكتبة وسائط المتجر' : 'Direct export to store media library'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-black pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'فتح استوديو الصور' : 'Open Studio Page'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Card 2: Customer Support Agent */}
            <div
              onClick={() => setActiveTab('support')}
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[310px]"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform"
                    style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
                  >
                    <Headphones className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wider" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', color: 'var(--portal-600, var(--accent))', border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))' }}>
                    {isAr ? 'لغة واحدة فقط' : 'One language'}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'وكيل دعم العملاء والمحادثات المباشرة' : 'AI Customer Support Agent'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'صياغة ردود فورية واحترافية — لهجة سعودية أو فصحى أو إنجليزي (لغة واحدة بدون خليط) للشحن والاسترجاع والدفع.'
                    : 'Draft instant polite replies — one language only, no EN/AR mix — for delivery, returns, and payments.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'واتساب · بريد · محادثة مباشرة' : 'WhatsApp · Email · Live chat drafts'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'سجل ردود ونسخ بنقرة' : 'History, regenerate & 1-click copy'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-black pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'فتح صفحة الدعم والمحادثات' : 'Open Support Chat Page'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Card 3: Voice Calling Partner */}
            <div
              onClick={() => setActiveTab('calling')}
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[310px]"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform"
                    style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
                  >
                    <PhoneCall className="w-6 h-6" />
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wider uppercase"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                      color: 'var(--portal-600, var(--accent))',
                      border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
                    }}
                  >
                    {isAr ? 'قريباً' : 'Coming Soon'}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'شريك المكالمات الصوتية الذكي' : 'AI Voice Calling Partner'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'مساعد المكالمات الصوتية لتأكيد الطلبات واسترجاع السلات — قيد التفعيل قريباً.'
                    : 'Voice calling for order confirmation and cart recovery — coming soon for this store.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'سيناريوهات تأكيد وشحن' : 'Confirmation & shipping scenarios'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'تفعيل لاحقاً من الماستر' : 'Unlock later from Master'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-semibold pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'عرض الحالة' : 'View status'}</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Card 5: Payment Slips & Subscriptions */}
            <div
              onClick={() => setActiveTab('payments')}
              className="group p-6 sm:p-7 rounded-3xl border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[280px] sm:min-h-[310px]"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform"
                    style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
                  >
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wider" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', color: 'var(--portal-600, var(--accent))', border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))' }}>
                    {isAr ? 'سجل رسمي' : 'Official Ledger'}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold mb-2 transition-colors" style={{ color: "var(--text)" }}>
                  {isAr ? 'إيصالات السداد وتاريخ الاشتراكات' : 'Payment Slips & Subscriptions'}
                </h3>
                <p className="text-xs sm:text-[13px] font-medium leading-relaxed line-clamp-3 mb-4" style={{ color: "var(--muted)" }}>
                  {isAr
                    ? 'عرض سجل الإيصالات المحولة (صورة أو PDF)، رقم الحوالة، حالة الاعتماد، والسعات الممنوحة للمتجر مع إمكانية رفع إيصال جديد.'
                    : 'View submitted bank transfer slips, transaction IDs, approval status, and granted limits with instant slip upload.'}
                </p>

                <div className="space-y-1.5 text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'اعتماد إيصالات التحويل' : 'Bank slip review & approval'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    <span>{isAr ? 'سجل حقيقي لهذا المتجر فقط' : 'Real ledger for this store only'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-black pt-4 mt-4 border-t" style={{ color: "var(--accent)", borderColor: "var(--border)" }}>
                <span>{isAr ? 'عرض الإيصالات والسداد' : 'View Slips & History Page'}</span>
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
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              {isAr ? 'العودة لمركز الوكلاء' : 'Back to All AI Agents Hub'}
            </button>
            <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
              <Sparkles className="w-4 h-4" />
              {isAr ? 'استوديو صور المنتجات' : 'AI Product Image Studio'}
            </span>
          </div>

          <StoreAiStudio />
        </div>
      )}

            {/* ======================================================== */}
      {/* 3. AI CUSTOMER SUPPORT DEDICATED PAGE */}
      {/* ======================================================== */}
      {activeTab === 'support' && (
        <div className="space-y-5 sm:space-y-6 font-[var(--font-ui)]" style={{ color: 'var(--text)' }}>
          {/* Breadcrumb — Holst */}
          <div
            className="flex items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl border shadow-sm"
            style={{
              borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
              background: 'var(--surface)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer min-h-[36px]"
              style={{ color: 'var(--portal-600, var(--accent))' }}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" />
              <span className="leading-none">{isAr ? 'العودة لمركز الوكلاء' : 'Back to All AI Agents Hub'}</span>
            </button>
            <span
              className="text-xs font-semibold inline-flex items-center gap-1.5 text-end leading-none"
              style={{ color: 'var(--portal-600, var(--accent))' }}
            >
              <Headphones className="w-4 h-4 shrink-0" />
              {isAr ? 'صفحة دعم العملاء الذكي' : 'Customer Support Agent Page'}
            </span>
          </div>

          {/* Stats + store context — same padding as form cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div
              className="p-5 md:p-6 rounded-2xl border shadow-sm flex items-center justify-between gap-4"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium leading-none" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'إجمالي الردود المولدة' : 'Total replies generated'}
                </div>
                <div className="text-2xl font-bold mt-2 leading-none" style={{ color: 'var(--portal-600, var(--accent))' }}>
                  {supportHistory.length}
                </div>
              </div>
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
              >
                <Bot className="w-5 h-5" />
              </div>
            </div>
            <div
              className="p-5 md:p-6 rounded-2xl border shadow-sm flex items-center justify-between gap-4"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                background: 'var(--surface)',
              }}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-medium leading-none" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'المتجر الحالي' : 'Current store'}
                </div>
                <div className="text-sm font-semibold mt-2 truncate" style={{ color: 'var(--text)' }}>
                  {storeName || (isAr ? '—' : '—')}
                </div>
                <div className="text-[10px] font-medium mt-1" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'لغة واحدة فقط · بدون خليط' : 'One language only · no EN/AR mix'}
                </div>
              </div>
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                  color: 'var(--portal-600, var(--accent))',
                  border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
                }}
              >
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Main Support Form */}
          <div
            className="rounded-2xl border p-5 md:p-6 space-y-5 shadow-sm"
            style={{
              borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
              background: 'var(--surface)',
              color: 'var(--text)',
            }}
          >
            <div
              className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b pb-5"
              style={{ borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))' }}
            >
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-base sm:text-lg font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                  {isAr ? 'وكيل خدمة العملاء الذكي للمتجر' : 'AI Customer Support Agent'}
                </h2>
                <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'صياغة ردود فورية ودقيقة لاستفسارات المتجر — لغة واحدة فقط بدون خليط'
                    : 'Draft instant polite replies — one language only, no EN/AR mix'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {(
                  [
                    { id: 'saudi' as const, labelAr: 'لهجة سعودية', labelEn: 'Saudi Arabic' },
                    { id: 'formal' as const, labelAr: 'عربي فصيح', labelEn: 'Formal Arabic' },
                    { id: 'english' as const, labelAr: 'الإنجليزية', labelEn: 'English' },
                  ] as const
                ).map((tone) => {
                  const selected = supportTone === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setSupportTone(tone.id)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border min-h-[36px] inline-flex items-center justify-center"
                      style={
                        selected
                          ? {
                              background: 'var(--portal-cta)',
                              backgroundColor: 'var(--portal-600, var(--accent))',
                              color: '#fff',
                              borderColor: 'transparent',
                            }
                          : {
                              background: 'var(--surface)',
                              color: 'var(--text)',
                              borderColor: 'color-mix(in srgb, var(--accent) 32%, var(--border))',
                            }
                      }
                    >
                      {isAr ? tone.labelAr : tone.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channel + length */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'قناة الرد:' : 'Reply channel:'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'whatsapp' as const, Icon: MessageCircle, labelAr: 'واتساب', labelEn: 'WhatsApp' },
                      { id: 'email' as const, Icon: Mail, labelAr: 'بريد', labelEn: 'Email' },
                      { id: 'livechat' as const, Icon: Headphones, labelAr: 'محادثة', labelEn: 'Live chat' },
                    ] as const
                  ).map((ch) => {
                    const selected = supportChannel === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setSupportChannel(ch.id)}
                        className="px-3 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer inline-flex items-center gap-1.5 min-h-[36px]"
                        style={
                          selected
                            ? {
                                background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                                color: 'var(--portal-600, var(--accent))',
                                borderColor: 'color-mix(in srgb, var(--accent) 40%, var(--border))',
                              }
                            : {
                                background: 'var(--surface)',
                                color: 'var(--muted)',
                                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                              }
                        }
                      >
                        <ch.Icon className="w-3.5 h-3.5 shrink-0" />
                        {isAr ? ch.labelAr : ch.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'طول الرد:' : 'Reply length:'}
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'short' as const, labelAr: 'قصير', labelEn: 'Short' },
                      { id: 'medium' as const, labelAr: 'متوسط', labelEn: 'Medium' },
                      { id: 'detailed' as const, labelAr: 'مفصّل', labelEn: 'Detailed' },
                    ] as const
                  ).map((len) => {
                    const selected = supportLength === len.id;
                    return (
                      <button
                        key={len.id}
                        type="button"
                        onClick={() => setSupportLength(len.id)}
                        className="px-3 py-2 rounded-xl text-[11px] font-semibold border cursor-pointer min-h-[36px] inline-flex items-center justify-center"
                        style={
                          selected
                            ? {
                                background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                                color: 'var(--portal-600, var(--accent))',
                                borderColor: 'color-mix(in srgb, var(--accent) 40%, var(--border))',
                              }
                            : {
                                background: 'var(--surface)',
                                color: 'var(--muted)',
                                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                              }
                        }
                      >
                        {isAr ? len.labelAr : len.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick presets */}
            <div className="space-y-2.5">
              <span className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr ? 'نماذج استفسارات شائعة سريعة:' : 'Quick Common Scenarios:'}
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    {
                      labelAr: 'تأخر وصول الشحنة',
                      labelEn: 'Delayed delivery inquiry',
                      queryAr: 'العميل يقول: طلبي لم يصل بعد منذ عدة أيام، متى موعد التوصيل؟',
                      queryEn: 'Customer asks: My order has not arrived after several days — when will it be delivered?',
                    },
                    {
                      labelAr: 'سياسة الاستبدال والاسترجاع',
                      labelEn: 'Return/exchange policy',
                      queryAr: 'العميل يسأل: هل يمكنني استبدال المنتج إذا كان المقاس غير مناسب وما هي الرسوم؟',
                      queryEn: 'Customer asks: Can I exchange the item if size does not fit, and what are the fees?',
                    },
                    {
                      labelAr: 'طرق الدفع والأقساط',
                      labelEn: 'Payment & installment inquiry',
                      queryAr: 'العميل يسأل: هل تقبلون الدفع عند الاستلام وهل يتوفر تقسيط؟',
                      queryEn: 'Customer asks: Do you support cash on delivery and installment options?',
                    },
                    {
                      labelAr: 'تغيير عنوان التوصيل',
                      labelEn: 'Change delivery address',
                      queryAr: 'العميل يطلب: أريد تغيير عنوان التوصيل قبل الشحن.',
                      queryEn: 'Customer asks: I want to change the delivery address before shipping.',
                    },
                    {
                      labelAr: 'منتج تالف أو ناقص',
                      labelEn: 'Damaged or missing item',
                      queryAr: 'العميل يقول: وصل الطلب وتبين أن المنتج تالف أو ناقص.',
                      queryEn: 'Customer says: The order arrived damaged or with a missing item.',
                    },
                    {
                      labelAr: 'إلغاء الطلب',
                      labelEn: 'Cancel order request',
                      queryAr: 'العميل يطلب: أريد إلغاء طلبي قبل الشحن.',
                      queryEn: 'Customer asks: I want to cancel my order before it ships.',
                    },
                  ] as const
                ).map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSupportQuery(supportTone === 'english' ? p.queryEn : p.queryAr)}
                    className="px-3 py-2 rounded-xl border text-[11px] font-semibold cursor-pointer min-h-[36px] inline-flex items-center"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                      color: 'var(--portal-600, var(--accent))',
                      background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
                    }}
                  >
                    {isAr ? p.labelAr : p.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Merchant facts */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {isAr ? 'حقائق أكدها التاجر (اختياري):' : 'Merchant-confirmed facts (optional):'}
              </label>
              <textarea
                rows={2}
                value={supportFacts}
                onChange={(e) => setSupportFacts(e.target.value)}
                placeholder={
                  isAr
                    ? 'مثال: مدة التوصيل ٣–٥ أيام داخل مكة · الاسترجاع خلال ٧ أيام…'
                    : 'Example: Delivery 3–5 days in Makkah · returns within 7 days…'
                }
                className="w-full p-3.5 rounded-xl border text-xs font-medium focus:outline-none leading-relaxed"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                  color: 'var(--text)',
                  background: 'var(--bg)',
                }}
              />
              <p className="text-[10px] font-medium" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'الذكاء الاصطناعي يستخدم هذه الحقائق فقط — بدون اختراع حالة طلب أو رسوم.'
                  : 'AI uses only these facts — never invents order status or fees.'}
              </p>
            </div>

            {/* Inquiry + actions */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {isAr ? 'نص رسالة أو استفسار العميل:' : 'Customer Message / Inquiry:'}
              </label>
              <textarea
                rows={4}
                value={supportQuery}
                onChange={(e) => setSupportQuery(e.target.value)}
                placeholder={isAr ? 'اكتب أو الصق رسالة العميل هنا…' : 'Enter customer query here…'}
                className="w-full p-3.5 rounded-xl border text-xs font-medium focus:outline-none leading-relaxed"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                  color: 'var(--text)',
                  background: 'var(--bg)',
                }}
              />
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSupportQuery('');
                    setSupportReply('');
                  }}
                  disabled={supportBusy || (!supportQuery.trim() && !supportReply)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 min-h-[40px] cursor-pointer disabled:opacity-45"
                  style={{
                    borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                    color: 'var(--text)',
                    background: 'var(--surface)',
                  }}
                >
                  <Eraser className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-none">{isAr ? 'مسح' : 'Clear'}</span>
                </button>
                {supportReply ? (
                  <button
                    type="button"
                    onClick={() => void handleRunSupport()}
                    disabled={supportBusy || supportQuery.trim().length < 2}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 min-h-[40px] cursor-pointer disabled:opacity-45"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                      color: 'var(--portal-600, var(--accent))',
                      background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
                    }}
                  >
                    <RotateCcw className={`w-3.5 h-3.5 shrink-0 ${supportBusy ? 'animate-spin' : ''}`} />
                    <span className="leading-none">{isAr ? 'إعادة التوليد' : 'Regenerate'}</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleRunSupport()}
                  disabled={supportBusy || supportQuery.trim().length < 2}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[40px] cursor-pointer disabled:opacity-45"
                  style={{
                    background: 'var(--portal-cta)',
                    backgroundColor: 'var(--portal-600, var(--accent))',
                    color: '#fff',
                    border: 'none',
                  }}
                >
                  {supportBusy ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Bot className="w-4 h-4 shrink-0" />}
                  <span className="leading-none">{isAr ? 'توليد رد الدعم الفوري' : 'Generate Support Reply'}</span>
                </button>
              </div>
            </div>

            {/* AI output */}
            {supportReply ? (
              <div
                className="p-4 sm:p-5 rounded-xl border space-y-3"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                  background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5" style={{ color: '#059669' }}>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {isAr ? 'الرد المقترح من المساعد الذكي:' : 'AI Suggested Reply:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(supportReply, 'active_supp')}
                    className="px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer min-h-[32px]"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
                      color: 'var(--text)',
                      background: 'var(--surface)',
                    }}
                  >
                    {copiedId === 'active_supp' ? (
                      <Check className="w-3.5 h-3.5" style={{ color: '#059669' }} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" style={{ color: 'var(--portal-600, var(--accent))' }} />
                    )}
                    <span className="leading-none">
                      {copiedId === 'active_supp' ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الرد' : 'Copy'}
                    </span>
                  </button>
                </div>
                <p
                  className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed font-medium"
                  style={{ color: 'var(--text)' }}
                  dir={supportTone === 'english' ? 'ltr' : 'rtl'}
                >
                  {supportReply}
                </p>
              </div>
            ) : (
              <div
                className="p-4 sm:p-5 rounded-xl border text-center"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                  background: 'color-mix(in srgb, var(--bg) 70%, var(--surface))',
                }}
              >
                <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'لا يوجد رد بعد — اكتب استفسار العميل ثم اضغط توليد.'
                    : 'No reply yet — enter the customer inquiry, then generate.'}
                </p>
              </div>
            )}
          </div>

          {/* History */}
          <div
            className="rounded-2xl border p-5 md:p-6 space-y-4 shadow-sm"
            style={{
              borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border))',
              background: 'var(--surface)',
            }}
          >
            <div
              className="flex items-center justify-between border-b pb-3 gap-2 flex-wrap"
              style={{ borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))' }}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  {isAr ? 'سجل المحادثات والاستفسارات السابقة' : 'Past Support Inquiries History'}
                </h3>
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-semibold"
                  style={{
                    background: 'color-mix(in srgb, #10b981 14%, var(--surface))',
                    color: '#059669',
                  }}
                >
                  {supportHistory.length}
                </span>
              </div>
              {supportHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSupportHistory([])}
                  className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer px-2.5 py-1.5 rounded-lg border min-h-[32px]"
                  style={{
                    color: '#e11d48',
                    borderColor: 'color-mix(in srgb, #f43f5e 28%, var(--border))',
                    background: 'color-mix(in srgb, #f43f5e 8%, var(--surface))',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isAr ? 'مسح السجل' : 'Clear History'}
                </button>
              ) : null}
            </div>

            {supportHistory.length === 0 ? (
              <p className="text-xs font-medium py-6 text-center" style={{ color: 'var(--muted)' }}>
                {isAr ? 'لا سجلات بعد' : 'No records found'}
              </p>
            ) : (
              <div className="space-y-3">
                {supportHistory.map((item) => {
                  const toneLabel =
                    item.tone === 'saudi'
                      ? isAr
                        ? 'لهجة سعودية'
                        : 'Saudi Arabic'
                      : item.tone === 'formal'
                        ? isAr
                          ? 'عربي فصيح'
                          : 'Formal Arabic'
                        : isAr
                          ? 'الإنجليزية'
                          : 'English';
                  const channelLabel =
                    item.channel === 'email'
                      ? isAr
                        ? 'بريد'
                        : 'Email'
                      : item.channel === 'livechat'
                        ? isAr
                          ? 'محادثة'
                          : 'Live chat'
                        : isAr
                          ? 'واتساب'
                          : 'WhatsApp';
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border space-y-2.5 text-xs"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                        background: 'var(--bg)',
                        color: 'var(--text)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold flex-wrap">
                        <div className="inline-flex items-center gap-2 flex-wrap">
                          <span style={{ color: 'var(--portal-600, var(--accent))' }}>{toneLabel}</span>
                          <span
                            className="px-2 py-0.5 rounded-full"
                            style={{
                              background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                              color: 'var(--portal-600, var(--accent))',
                            }}
                          >
                            {channelLabel}
                          </span>
                        </div>
                        <span style={{ color: 'var(--muted)' }}>{item.createdAt}</span>
                      </div>
                      <div className="font-medium leading-relaxed" style={{ color: 'var(--text)' }}>
                        <strong className="me-1" style={{ color: 'var(--muted)' }}>
                          {isAr ? 'سؤال العميل:' : 'Inquiry:'}
                        </strong>{' '}
                        {item.query}
                      </div>
                      <div
                        className="p-3 rounded-lg flex items-start justify-between gap-3 font-medium"
                        style={{
                          background: 'color-mix(in srgb, var(--accent) 10%, var(--surface))',
                          color: 'var(--text)',
                        }}
                        dir={item.tone === 'english' ? 'ltr' : 'rtl'}
                      >
                        <span className="whitespace-pre-wrap leading-relaxed">{item.reply}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.reply, item.id)}
                          className="p-1.5 rounded shrink-0 cursor-pointer"
                          style={{ color: 'var(--portal-600, var(--accent))' }}
                          title={isAr ? 'نسخ الرد' : 'Copy reply'}
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5" style={{ color: '#059669' }} />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

{/* ======================================================== */}
      {/* 4. AI VOICE CALLING PARTNER DEDICATED PAGE */}
      {/* ======================================================== */}
      {activeTab === 'calling' && (
        <div className="space-y-6">
          {/* Breadcrumb Header */}
          <div className="flex items-center justify-between p-3 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline cursor-pointer"
              style={{ color: 'var(--portal-600, var(--accent))' }}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              {isAr ? 'العودة لمركز الوكلاء' : 'Back to All AI Agents Hub'}
            </button>
            <span
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: 'var(--portal-600, var(--accent))' }}
            >
              <PhoneCall className="w-4 h-4" />
              {isAr ? 'صفحة المكالمات الصوتية الذكية' : 'AI Voice Calling Partner Page'}
            </span>
          </div>

          <div
            className="rounded-2xl border p-5 md:p-6 space-y-6"
            style={{
              borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
              background: 'var(--surface)',
            }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
              style={{ borderColor: 'color-mix(in srgb, var(--accent) 18%, var(--border))' }}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                    {isAr ? 'مساعد المكالمات الصوتية الذكي' : 'AI Voice Calling Partner'}
                  </h2>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 14%, var(--surface))',
                      color: 'var(--portal-600, var(--accent))',
                      border: '1px solid color-mix(in srgb, var(--accent) 28%, var(--border))',
                    }}
                  >
                    {isAr ? 'قريباً' : 'Coming Soon'}
                  </span>
                </div>
                <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'هذه الميزة غير مفعّلة بعد — لا مكالمات وهمية ولا أكواد خصم مخترعة.'
                    : 'Not enabled yet — no fake calls and no invented discount codes.'}
                </p>
              </div>
            </div>

            <div
              className="p-8 rounded-2xl border flex flex-col items-center justify-center text-center space-y-4 max-w-xl mx-auto"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 22%, var(--border))',
                background: 'color-mix(in srgb, var(--accent) 6%, var(--bg))',
              }}
            >
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-white shadow-sm"
                style={{ background: 'var(--portal-cta)', backgroundColor: 'var(--portal-600, var(--accent))' }}
              >
                <PhoneCall className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'قريباً — بانتظار تفعيل الماستر' : 'Coming Soon — waiting for Master unlock'}
                </div>
                <p className="text-xs font-medium leading-relaxed max-w-md mx-auto" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'عند التفعيل الحقيقي ستظهر هنا مكالمات تأكيد الطلب واسترجاع السلة من مزوّد صوتي متصل — بدون محاكاة وهمية.'
                    : 'When really unlocked, order-confirm and cart-recovery calls will use a connected voice provider here — never a fake simulator.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleStartCall()}
                className="unity-btn-primary px-5 py-2.5 rounded-xl text-xs font-black cursor-pointer opacity-90"
              >
                {isAr ? 'إشعار الحالة' : 'Show status'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PAYMENT SLIPS & HISTORY DEDICATED PAGE */}
      {/* ======================================================== */}
      {activeTab === 'payments' && (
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
            <span className="text-xs font-black text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4" />
              {isAr ? 'صفحة إيصالات السداد والاشتراكات' : 'Payment Slips & Subscriptions Page'}
            </span>
          </div>

          <div className="rounded-2xl border p-5 md:p-6 space-y-5" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h2 className="text-base font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'إيصالات السداد والاشتراكات' : 'Payment slips & subscriptions'}
                </h2>
                <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'سجل التحويلات الحقيقية لهذا المتجر فقط — بدون بيانات تجريبية'
                    : 'Real transfer history for this store only — no test or demo rows'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openUpgradeModal('text')}
                  className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {isAr ? 'إرفاق إيصال تحويل جديد' : 'Upload New Payment Slip'}
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5">
              {(['all', 'approved', 'pending', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPaymentFilter(st)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    paymentFilter === st ? 'bg-accent text-white' : 'border hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                  style={{ borderColor: 'var(--border)' }}
                >
                  {st === 'all'
                    ? isAr ? 'الكل' : 'All'
                    : st === 'approved'
                      ? isAr ? 'المعتمدة' : 'Approved'
                      : st === 'pending'
                        ? isAr ? 'قيد المراجعة' : 'Under Review'
                        : isAr ? 'المرفوضة' : 'Rejected'}
                </button>
              ))}
            </div>

            {/* Slips Table */}
            {filteredPayments.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-muted/20 flex items-center justify-center mx-auto text-muted-foreground">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
                  {isAr ? 'لا توجد إيصالات بعد' : 'No payment slips yet'}
                </div>
                <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'بعد التحويل البنكي ارفع الإيصال من زر الترقية. يظهر هنا فقط السجل الحقيقي لهذا المتجر.'
                    : 'After a bank transfer, upload your slip from Upgrade. Only real history for this store appears here.'}
                </p>
              </div>
            ) : (
              <div className="border rounded-xl overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                <table className="w-full text-xs text-start">
                  <thead className="bg-black/5 dark:bg-white/5 border-b" style={{ borderColor: 'var(--border)' }}>
                    <tr>
                      <th className="p-3 text-start font-black">{isAr ? 'رقم الحوالة' : 'Tx Ref'}</th>
                      <th className="p-3 text-start font-black">{isAr ? 'الباقة' : 'Package'}</th>
                      <th className="p-3 text-start font-black">{isAr ? 'المبلغ' : 'Amount'}</th>
                      <th className="p-3 text-start font-black">{isAr ? 'الحالة' : 'Status'}</th>
                      <th className="p-3 text-start font-black">{isAr ? 'الإيصال المرفق' : 'Receipt Slip'}</th>
                      <th className="p-3 text-start font-black">{isAr ? 'التاريخ' : 'Date'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {filteredPayments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                        <td className="p-3 font-mono font-bold text-accent">{pay.transaction_ref}</td>
                        <td className="p-3 font-semibold">{pay.package_name || pay.package_id}</td>
                        <td className="p-3 font-black">{pay.amount_sar} {isAr ? 'ر.س' : 'SAR'}</td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              pay.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                : pay.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {pay.status === 'approved' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                {isAr ? 'معتمد ومفعّل' : 'Approved'}
                              </>
                            ) : pay.status === 'rejected' ? (
                              isAr ? 'مرفوض' : 'Rejected'
                            ) : (
                              <>
                                <Clock className="w-3 h-3" />
                                {isAr ? 'قيد المراجعة' : 'Under Review'}
                              </>
                            )}
                          </span>
                        </td>
                        <td className="p-3">
                          {pay.proof_url ? (
                            <a
                              href={pay.proof_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              {pay.proof_type === 'pdf' ? (isAr ? 'عرض ملف PDF' : 'View PDF') : (isAr ? 'عرض الصورة' : 'View Slip')}
                            </a>
                          ) : (
                            <span className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                              {isAr ? 'بدون مرفق' : 'No file'}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-[11px] text-muted-foreground">
                          {pay.created_at ? new Date(pay.created_at).toLocaleDateString() : '—'}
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
