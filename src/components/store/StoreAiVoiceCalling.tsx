import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Phone,
  PhoneCall,
  PhoneOff,
  Trash2,
  Volume2,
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

interface CallHistoryItem {
  id: string;
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  scenario: string;
  durationSeconds: number;
  script: string;
  createdAt: string;
}

type Props = {
  onBack?: () => void;
};

function readHistory(storeId: string): CallHistoryItem[] {
  if (!storeId) return [];
  try {
    const saved = localStorage.getItem(`souq_ai_call_history_${storeId}`);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const StoreAiVoiceCalling: React.FC<Props> = ({ onBack }) => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [suite, setSuite] = useState<AiSuiteStatus | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [callScenario, setCallScenario] = useState<'order_confirm' | 'abandoned_cart' | 'delivery_coord' | 'satisfaction'>('order_confirm');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [callStatus, setCallStatus] = useState<'idle' | 'calling' | 'connected' | 'ended'>('idle');
  const [callDuration, setCallDuration] = useState(0);
  const [callScript, setCallScript] = useState('');
  const [callBusy, setCallBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>(() => readHistory(storeId));
  const [historyOwner, setHistoryOwner] = useState(storeId);

  const loadSuite = useCallback(async () => {
    if (!storeId) return;
    try {
      setSuite(await fetchAiSuiteStatus(storeId));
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
    setCallHistory(readHistory(storeId));
  }, [storeId]);

  useEffect(() => {
    if (!storeId || historyOwner !== storeId) return;
    try {
      localStorage.setItem(`souq_ai_call_history_${storeId}`, JSON.stringify(callHistory));
    } catch {}
  }, [callHistory, storeId, historyOwner]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (callStatus === 'connected') {
      interval = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [callStatus]);

  const handleCopy = (text: string, id: string = 'generic') => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
    toast(isAr ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard', 'success');
  };

  const handleStartCall = async () => {
    if (!storeId) return;
    setCallBusy(true);
    setCallStatus('calling');
    setCallDuration(0);

    const scenarioText =
      callScenario === 'order_confirm'
        ? `Order Confirmation call for customer ${customerName}, order ${orderNumber}, phone ${customerPhone}. Verify shipping address in Saudi Arabia, COD payment method, and confirm dispatch.`
        : callScenario === 'abandoned_cart'
          ? `Abandoned Cart Recovery call for customer ${customerName}, phone ${customerPhone}. Offer 10% discount code SOUQ10 and assist checkout.`
          : callScenario === 'delivery_coord'
            ? `Delivery Coordination call for order ${orderNumber}. Courier arriving today between 4 PM and 8 PM.`
            : `VIP Customer Satisfaction follow-up call for customer ${customerName}.`;

    try {
      const res = await runAiEngineModule(storeId, 'voice_partner', scenarioText);
      if (res.ok && res.data?.content) {
        const scriptText = res.data.content;
        setCallScript(scriptText);
        setCallStatus('connected');
        void loadSuite();

        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const cleanSpeechText = scriptText
            .replace(/[#*`_]/g, '')
            .split('\n')
            .filter((l) => l.trim().length > 0)
            .slice(0, 4)
            .join(' ');

          const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
          utterance.lang = isAr ? 'ar-SA' : 'en-US';
          utterance.rate = 0.95;
          utterance.onstart = () => setIsSpeaking(true);
          utterance.onend = () => setIsSpeaking(false);
          utterance.onerror = () => setIsSpeaking(false);
          window.speechSynthesis.speak(utterance);
        }
      } else if (res.payment_required) {
        setCallStatus('idle');
        setPayOpen(true);
        toast(res.message || (isAr ? 'تم استهلاك الرصيد التجريبي' : 'Free trial exhausted. Please upgrade plan.'), 'error');
      } else {
        setCallStatus('idle');
        toast(res.message || (isAr ? 'تعذر تشغيل المكالمة' : 'Error generating voice call script'), 'error');
      }
    } catch (e) {
      setCallStatus('idle');
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setCallBusy(false);
    }
  };

  const handleEndCall = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setCallStatus('ended');

    if (callScript) {
      setCallHistory((prev) => [
        {
          id: `call_${Date.now()}`,
          customerName,
          customerPhone,
          orderNumber,
          scenario: callScenario,
          durationSeconds: callDuration,
          script: callScript,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev.slice(0, 19),
      ]);
    }

    setTimeout(() => setCallStatus('idle'), 2500);
  };

  return (
    <div className="space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between p-3 rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-black text-accent hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
        </button>
        <span className="text-xs font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
          <PhoneCall className="w-4 h-4" />
          {isAr ? 'المكالمات الصوتية — قريباً' : 'AI Voice Calling — Coming Soon'}
        </span>
      </div>

      <div
        className="rounded-2xl border p-6 text-center space-y-3"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <PhoneOff className="w-10 h-10 mx-auto" style={{ color: 'var(--muted)' }} />
        <h2 className="text-base font-black" style={{ color: 'var(--text)' }}>
          {isAr ? 'الصوت والمكالمات قريباً' : 'Voice & calling Coming Soon'}
        </h2>
        <p className="text-sm max-w-lg mx-auto" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'باقات الذكاء الحالية تشمل الدردشة وإصلاح الأخطاء والصور. الصوت والفيديو سيُفعَّلان لاحقاً من الماستر.'
            : 'Current AI packages include chat, bug fix, and images. Voice and video will unlock later from Master.'}
        </p>
        <button
          type="button"
          onClick={() => setPayOpen(true)}
          className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
        >
          {isAr ? 'عرض باقات الذكاء' : 'View AI packages'}
        </button>
      </div>

      <div className="rounded-2xl border p-5 md:p-6 space-y-6 opacity-50 pointer-events-none select-none" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }} aria-hidden>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'مساعد المكالمات الصوتية الذكي' : 'AI Voice Calling Partner'}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 border border-amber-500/20">
                {isAr ? 'قريباً' : 'Coming Soon'}
              </span>
            </div>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'إجراء ومحاكاة مكالمات هاتفية لتأكيد طلبات الدفع عند الاستلام واسترجاع السلات المتروكة بصوت ونبرة سعودية'
                : 'Interactive AI voice calling simulation with speech synthesis for COD orders and cart recovery'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-black mb-1" style={{ color: 'var(--text)' }}>
              {isAr ? 'سيناريو المكالمة الذكية:' : 'Call Scenario:'}
            </label>
            <select
              value={callScenario}
              onChange={(e) => setCallScenario(e.target.value as typeof callScenario)}
              className="w-full p-2.5 rounded-xl border text-xs bg-transparent"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="order_confirm">{isAr ? 'تأكيد طلب دفع عند الاستلام (COD)' : 'Order Confirmation (COD)'}</option>
              <option value="abandoned_cart">{isAr ? 'استرجاع سلة متروكة مع كود خصم' : 'Abandoned Cart Recovery'}</option>
              <option value="delivery_coord">{isAr ? 'تنسيق موعد وموقع التوصيل' : 'Delivery Address Coordination'}</option>
              <option value="satisfaction">{isAr ? 'متابعة وتقييم رضا العميل' : 'Customer Satisfaction Follow-up'}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-black mb-1" style={{ color: 'var(--text)' }}>
              {isAr ? 'اسم العميل ورقم الطلب:' : 'Customer Name & Order #:'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={isAr ? 'اسم العميل' : 'Customer Name'}
                className="w-2/3 p-2.5 rounded-xl border text-xs bg-transparent"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              />
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="#SO-9821"
                className="w-1/3 p-2.5 rounded-xl border text-xs bg-transparent font-mono"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black mb-1" style={{ color: 'var(--text)' }}>
              {isAr ? 'رقم هاتف العميل للتواصل:' : 'Customer Phone Number:'}
            </label>
            <input
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+966 5x xxx xxxx"
              className="w-full p-2.5 rounded-xl border text-xs bg-transparent font-mono"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
        </div>

        <div
          className="p-6 rounded-2xl border flex flex-col items-center justify-center text-center space-y-4 max-w-lg mx-auto shadow-sm"
          style={{
            borderColor: callStatus === 'connected' ? '#10b981' : 'var(--border)',
            background: callStatus === 'connected' ? 'color-mix(in srgb, #10b981 6%, var(--bg))' : 'var(--bg)',
          }}
        >
          <div className="relative">
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center text-white text-xl font-bold transition-all shadow-md ${
                callStatus === 'connected'
                  ? 'bg-emerald-600 ring-8 ring-emerald-500/20'
                  : callStatus === 'calling'
                    ? 'bg-blue-600 animate-bounce'
                    : 'bg-slate-700'
              }`}
            >
              <Phone className="w-8 h-8" />
            </div>
            {isSpeaking && (
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center animate-ping">
                <Volume2 className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          <div>
            <div className="text-sm font-black" style={{ color: 'var(--text)' }}>
              {customerName} ({orderNumber})
            </div>
            <div className="text-xs font-mono text-muted-foreground mt-0.5">
              {customerPhone}
            </div>
            <div className="text-xs font-bold mt-2">
              {callStatus === 'idle' && (
                <span className="text-muted-foreground">{isAr ? 'جاهز لبدء الاتصال الصوتي' : 'Ready to initiate call'}</span>
              )}
              {callStatus === 'calling' && (
                <span className="text-blue-600 animate-pulse">{isAr ? 'جاري الاتصال والربط الصوتي…' : 'Connecting to customer…'}</span>
              )}
              {callStatus === 'connected' && (
                <span className="text-emerald-600 font-mono font-bold">
                  {isAr ? 'مكالمة جارية' : 'In Call'} · {String(Math.floor(callDuration / 60)).padStart(2, '0')}:
                  {String(callDuration % 60).padStart(2, '0')}
                </span>
              )}
              {callStatus === 'ended' && (
                <span className="text-rose-600">{isAr ? 'تم إنهاء المكالمة وحفظ السجل بنجاح' : 'Call completed & logged'}</span>
              )}
            </div>
          </div>

          {isSpeaking && (
            <div className="flex items-center gap-1.5 h-6">
              {[40, 80, 55, 95, 70, 85, 45, 90, 60, 75].map((h, i) => (
                <span
                  key={i}
                  className="w-1 bg-emerald-500 rounded-full animate-pulse"
                  style={{
                    height: `${h}%`,
                    animationDuration: `${0.4 + (i % 3) * 0.2}s`,
                  }}
                />
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            {callStatus === 'idle' || callStatus === 'ended' ? (
              <button
                type="button"
                onClick={handleStartCall}
                disabled={callBusy}
                className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-md transition-transform active:scale-95"
              >
                <PhoneCall className="w-4 h-4" />
                {isAr ? 'بدء المكالمة الصوتية الآن' : 'Start Voice Call'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEndCall}
                className="px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-md transition-transform active:scale-95"
              >
                <PhoneOff className="w-4 h-4" />
                {isAr ? 'إنهاء المكالمة' : 'Hang Up'}
              </button>
            )}
          </div>
        </div>

        {callScript && (
          <div
            className="p-4 rounded-xl border space-y-3"
            style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--portal-cta) 4%, var(--bg))' }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black flex items-center gap-1.5 text-blue-600">
                <Volume2 className="w-4 h-4" />
                {isAr ? 'نص وسيناريو المكالمة الصوتية المنفذة:' : 'Voice Call Dialogue & Transcript:'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(callScript, 'active_call')}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-black/5"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {copiedId === 'active_call' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'active_call' ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الحوار' : 'Copy')}
              </button>
            </div>
            <p className="text-xs whitespace-pre-wrap leading-relaxed font-medium" style={{ color: 'var(--text)' }}>
              {callScript}
            </p>
          </div>
        )}
      </div>

      {callHistory.length > 0 && (
        <div className="rounded-2xl border p-5 space-y-4" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
          <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black" style={{ color: 'var(--text)' }}>
                {isAr ? 'سجل المكالمات الصوتية المنفذة' : 'Completed Voice Calls History'}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 font-bold">
                {callHistory.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCallHistory([])}
              className="text-xs text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isAr ? 'مسح السجل' : 'Clear'}
            </button>
          </div>

          <div className="space-y-3">
            {callHistory.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border space-y-2 text-xs"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              >
                <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                  <span className="font-bold text-blue-600">
                    {item.customerName} ({item.orderNumber})
                  </span>
                  <span>{item.createdAt} · {item.durationSeconds}s</span>
                </div>
                <div className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5 font-medium text-[11px] whitespace-pre-wrap flex justify-between gap-2">
                  <span className="line-clamp-2">{item.script}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.script, item.id)}
                    className="p-1 rounded hover:bg-black/10 shrink-0 text-muted-foreground"
                  >
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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

export default StoreAiVoiceCalling;
