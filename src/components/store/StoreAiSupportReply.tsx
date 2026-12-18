import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Headphones,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { StoreAiPaymentModal } from './StoreAiPaymentModal';
import {
  fetchAiSuiteStatus,
  runAiEngineModule,
  type AiSuiteStatus,
} from '../../services/storeAiSuiteApi';

interface SupportHistoryItem {
  id: string;
  query: string;
  reply: string;
  tone: 'saudi' | 'formal' | 'english';
  createdAt: string;
}

type Props = {
  onBack?: () => void;
};

function readHistory(storeId: string): SupportHistoryItem[] {
  if (!storeId) return [];
  try {
    const saved = localStorage.getItem(`souq_ai_support_history_${storeId}`);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const StoreAiSupportReply: React.FC<Props> = ({ onBack }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [suite, setSuite] = useState<AiSuiteStatus | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [supportQuery, setSupportQuery] = useState('');
  const [supportTone, setSupportTone] = useState<'saudi' | 'formal' | 'english'>('saudi');
  const [supportReply, setSupportReply] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportHistory, setSupportHistory] = useState<SupportHistoryItem[]>(() => readHistory(storeId));
  const [historyOwner, setHistoryOwner] = useState(storeId);

  const loadSuite = useCallback(async () => {
    if (!storeId) return;
    try {
      const data = await fetchAiSuiteStatus(storeId);
      setSuite(data);
    } catch (e) {
      setSuite(null);
      toast(e instanceof Error ? e.message : String(e), 'error');
    }
  }, [storeId, toast]);

  useEffect(() => {
    void loadSuite();
  }, [loadSuite]);

  useEffect(() => {
    setHistoryOwner(storeId);
    setSupportHistory(readHistory(storeId));
    setSupportQuery('');
    setSupportReply('');
  }, [storeId]);

  useEffect(() => {
    if (!storeId || historyOwner !== storeId) return;
    try {
      localStorage.setItem(`souq_ai_support_history_${storeId}`, JSON.stringify(supportHistory));
    } catch {}
  }, [supportHistory, storeId, historyOwner]);

  const handleCopy = (text: string, id: string = 'generic') => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
    toast(isAr ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard', 'success');
  };

  const handleRunSupport = async () => {
    if (!supportQuery.trim() || !storeId) return;
    setSupportBusy(true);
    setSupportReply('');
    try {
      const promptText = `Tone: ${supportTone === 'saudi' ? 'Friendly Saudi Arabic' : supportTone === 'formal' ? 'Formal Arabic' : 'Professional English'}\nCustomer Inquiry: ${supportQuery}`;
      const res = await runAiEngineModule(storeId, 'customer_support', promptText);
      if (res.ok && res.data?.content) {
        const replyText = res.data.content;
        setSupportReply(replyText);
        setSupportHistory((prev) => [
          {
            id: `supp_${Date.now()}`,
            query: supportQuery.trim(),
            reply: replyText,
            tone: supportTone,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev.slice(0, 24),
        ]);
        void loadSuite();
      } else if (res.payment_required || res.code === 'feature_locked') {
        setPayOpen(true);
        toast(
          res.message ||
            (isAr
              ? 'دعم العملاء يحتاج باقة احترافية أو فائقة — رقِّ الباقة.'
              : 'Customer Support needs AI Pro or Ultra — please upgrade.'),
          'error',
        );
      } else {
        toast(res.message || (isAr ? 'تعذر توليد رد الدعم' : 'Error generating support reply'), 'error');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setSupportBusy(false);
    }
  };

  return (
    <div className="space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      <div
        className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-black cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black border"
            style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--bg)' }}
          >
            <Headphones className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            {isAr ? 'دعم العملاء المؤسسي' : 'Enterprise Support Desk'}
          </span>
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black"
            style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', color: 'var(--accent)' }}
          >
            {supportHistory.length} {isAr ? 'في السجل' : 'in history'}
          </span>
        </div>
      </div>

      {suite?.active_package && suite.active_package.feat_customer_support === false ? (
        <div
          className="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'color-mix(in srgb, #d97706 40%, var(--border))', background: 'color-mix(in srgb, #d97706 8%, var(--surface))' }}
        >
          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            {isAr
              ? 'باقتك الحالية (أساسي) لا تشمل دعم العملاء — رقِّ إلى احترافي أو فائق.'
              : 'Your current Basic package does not include Customer Support — upgrade to Pro or Ultra.'}
          </p>
          <button
            type="button"
            onClick={() => setPayOpen(true)}
            className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            {isAr ? 'ترقية الباقة' : 'Upgrade package'}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div
          className="xl:col-span-7 rounded-2xl border overflow-hidden"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div
            className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <h2 className="text-base font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'صياغة رد الدعم' : 'Compose support reply'}
              </h2>
              <p className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'ردود حقيقية بالذكاء الاصطناعي — بدون أرقام أو وعود وهمية'
                  : 'Real AI replies — no invented numbers or fake promises'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl border" style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}>
              {(['saudi', 'formal', 'english'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setSupportTone(tone)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                  style={{
                    background: supportTone === tone ? 'var(--portal-cta)' : 'transparent',
                    color: supportTone === tone ? '#fff' : 'var(--muted)',
                  }}
                >
                  {tone === 'saudi' ? (isAr ? 'سعودي' : 'Saudi') : tone === 'formal' ? (isAr ? 'فصحى' : 'Formal') : 'EN'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div>
              <span className="block text-[10px] font-black uppercase tracking-wide mb-2" style={{ color: 'var(--muted)' }}>
                {isAr ? 'سيناريوهات سريعة' : 'Quick scenarios'}
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    labelAr: 'تأخر الشحنة',
                    labelEn: 'Delayed delivery',
                    query: isAr
                      ? 'العميل يقول: طلبي له عدة أيام ولم يصل بعد، متى موعد التوصيل؟'
                      : 'Customer asks: My order has been delayed for several days — when will it arrive?',
                  },
                  {
                    labelAr: 'استبدال / إرجاع',
                    labelEn: 'Return / exchange',
                    query: isAr
                      ? 'العميل يسأل: هل يمكنني استبدال المنتج إذا كان المقاس غير مناسب؟'
                      : 'Customer asks: Can I exchange the item if the size does not fit?',
                  },
                  {
                    labelAr: 'دفع وأقساط',
                    labelEn: 'Payment & installments',
                    query: isAr
                      ? 'العميل يسأل: هل تقبلون الدفع عند الاستلام وهل يتوفر تقسيط؟'
                      : 'Customer asks: Do you support cash on delivery and installments?',
                  },
                ].map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSupportQuery(p.query)}
                    className="px-3 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--bg)' }}
                  >
                    {isAr ? p.labelAr : p.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'رسالة العميل' : 'Customer message'}
              </label>
              <textarea
                rows={5}
                value={supportQuery}
                onChange={(e) => setSupportQuery(e.target.value)}
                placeholder={isAr ? 'الصق أو اكتب استفسار العميل…' : 'Paste or type the customer inquiry…'}
                className="w-full p-3.5 rounded-xl border text-sm bg-transparent leading-relaxed"
                style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--bg)' }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRunSupport}
                  disabled={supportBusy || !supportQuery.trim()}
                  className="unity-btn-primary px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  {supportBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                  {isAr ? 'توليد الرد' : 'Generate reply'}
                </button>
              </div>
            </div>

            {supportReply ? (
              <div
                className="p-4 rounded-xl border space-y-3"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 30%, var(--border))',
                  background: 'color-mix(in srgb, var(--accent) 6%, var(--bg))',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                    <CheckCircle2 className="w-4 h-4" />
                    {isAr ? 'الرد المقترح' : 'Suggested reply'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(supportReply, 'active_supp')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
                  >
                    {copiedId === 'active_supp' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'active_supp' ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}
                  </button>
                </div>
                <p className="text-sm whitespace-pre-wrap leading-relaxed font-medium" style={{ color: 'var(--text)' }}>
                  {supportReply}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div
          className="xl:col-span-5 rounded-2xl border overflow-hidden flex flex-col min-h-[420px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <div
            className="px-4 py-3.5 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <div>
              <h3 className="text-sm font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'سجل المحادثات' : 'Conversation history'}
              </h3>
              <p className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'محفوظ لهذا المتجر فقط' : 'Saved for this store only'}
              </p>
            </div>
            {supportHistory.length > 0 ? (
              <button
                type="button"
                onClick={() => setSupportHistory([])}
                className="text-[11px] font-bold flex items-center gap-1 cursor-pointer text-rose-500"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isAr ? 'مسح' : 'Clear'}
              </button>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[min(70vh,640px)]">
            {supportHistory.length === 0 ? (
              <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center px-6 gap-2">
                <Bot className="w-8 h-8" style={{ color: 'var(--muted)', opacity: 0.5 }} />
                <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                  {isAr ? 'لا يوجد سجل بعد' : 'No history yet'}
                </p>
                <p className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'كل رد مولَّد يظهر هنا للنسخ والمراجعة.'
                    : 'Each generated reply appears here for copy and review.'}
                </p>
              </div>
            ) : (
              supportHistory.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border p-3 space-y-2"
                  style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                    <span
                      className="px-2 py-0.5 rounded-full"
                      style={{
                        background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                        color: 'var(--accent)',
                      }}
                    >
                      {item.tone === 'saudi'
                        ? isAr
                          ? 'لهجة سعودية'
                          : 'Saudi'
                        : item.tone === 'formal'
                          ? isAr
                            ? 'فصحى'
                            : 'Formal'
                          : 'English'}
                    </span>
                    <span style={{ color: 'var(--muted)' }}>{item.createdAt}</span>
                  </div>
                  <p className="text-[11px] font-semibold line-clamp-2" style={{ color: 'var(--muted)' }}>
                    {item.query}
                  </p>
                  <div
                    className="rounded-lg p-2.5 text-xs leading-relaxed flex gap-2"
                    style={{ background: 'color-mix(in srgb, var(--surface) 80%, transparent)' }}
                  >
                    <p className="flex-1 whitespace-pre-wrap font-medium" style={{ color: 'var(--text)' }}>
                      {item.reply}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.reply, item.id)}
                      className="p-1.5 rounded-lg border shrink-0 self-start cursor-pointer"
                      style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                      title={isAr ? 'نسخ الرد' : 'Copy reply'}
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>

      <StoreAiPaymentModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        isAr={isAr}
        storeId={storeId}
        module="text"
        packages={suite?.payment_packages || []}
        bankDetails={suite?.bank_transfer_details}
        onlinePayment={suite?.online_payment ?? null}
        trial={suite?.trial ?? null}
        onPaymentSuccess={() => {
          void loadSuite();
        }}
      />
    </div>
  );
};

export default StoreAiSupportReply;
