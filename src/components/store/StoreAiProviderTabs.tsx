import React, { useMemo, useState } from 'react';
import { Bot, Lock, MessageCircle, Sparkles, Unlock, Zap } from 'lucide-react';
import type { AiSuiteStatus } from '../../services/storeAiSuiteApi';

type ProviderId = 'gemini' | 'openai' | 'claude' | 'grok';

const PROVIDERS: Array<{
  id: ProviderId;
  labelAr: string;
  labelEn: string;
  Icon: React.ElementType;
}> = [
  { id: 'gemini', labelAr: 'جيميني', labelEn: 'Gemini', Icon: Sparkles },
  { id: 'openai', labelAr: 'شات جي بي تي', labelEn: 'ChatGPT', Icon: Bot },
  { id: 'claude', labelAr: 'كلاود', labelEn: 'Claude', Icon: MessageCircle },
  { id: 'grok', labelAr: 'جروك', labelEn: 'Grok', Icon: Zap },
];

function quotaOf(suite: AiSuiteStatus | null): Record<string, unknown> {
  return (suite?.modules?.images?.gemini_quota || {}) as Record<string, unknown>;
}

export const StoreAiProviderTabs: React.FC<{
  suite: AiSuiteStatus | null;
  loading?: boolean;
  isAr: boolean;
  onUpgradeClick?: () => void;
}> = ({ suite, loading, isAr, onUpgradeClick }) => {
  const [active, setActive] = useState<ProviderId>('gemini');
  const statusMissing = !suite || String(suite.note_ar || '').includes('غير متاحة');

  const view = useMemo(() => {
    if (loading || statusMissing || !suite) {
      return {
        locked: true,
        title: isAr ? 'بانتظار بيانات هذا المتجر' : 'Waiting for this store data',
        detail: isAr
          ? 'لا يُعرض رصيد أو اتصال قبل وصول الحالة الحقيقية.'
          : 'No balance or connection is shown before the real status arrives.',
        meters: [] as Array<{ label: string; value: string }>,
      };
    }

    if (active === 'gemini') {
      const q = quotaOf(suite);
      const trial = suite.trial;
      const paid = Boolean(trial?.is_paid);
      const anyUnlocked = Boolean(
        suite.modules?.images?.unlocked ||
          suite.modules?.text?.unlocked ||
          suite.modules?.automation?.unlocked,
      );
      const creditOpen = Boolean(suite.gemini_ready && (paid || trial?.is_active || anyUnlocked));
      const imgLeft = Number(q.images_remaining_today ?? 0);
      const imgLimit = Number(q.images_daily_limit ?? 0);
      const msgLeft = Number(q.messages_remaining ?? 0);
      const msgLimit = Number(q.messages_limit ?? 0);
      const trialLeft = Number(trial?.remaining ?? 0);
      const trialLimit = Number(trial?.limit ?? 0);
      return {
        locked: !creditOpen,
        title: creditOpen
          ? isAr
            ? 'جيميني مفتوح لهذا المتجر'
            : 'Gemini is open for this store'
          : isAr
            ? 'جيميني مقفل'
            : 'Gemini is locked',
        detail: !suite.gemini_ready
          ? isAr
            ? 'جيميني غير جاهز الآن. العنصر يبقى مقفلاً حتى يعود الاتصال.'
            : 'Gemini is not ready. The element stays locked until the connection returns.'
          : creditOpen
            ? isAr
              ? 'الاستخدام المجاني والمحدود يظهر من رصيد هذا المتجر. إذا انتهى الرصيد يُقفل العنصر حتى الشراء.'
              : 'Free limited use comes from this store balance. When it ends, the element locks until purchase.'
            : isAr
              ? 'انتهى الرصيد. عنصر جيميني مقفل حتى شراء باقة أو رصيد.'
              : 'Balance ended. The Gemini element stays locked until a package or credits are bought.',
        meters: [
          {
            label: isAr ? 'الباقة الأساسية' : 'Basic package',
            value: paid
              ? isAr
                ? 'الباقة مدفوعة'
                : 'Paid package'
              : trialLimit
                ? `${trialLeft} / ${trialLimit}`
                : isAr
                  ? 'بانتظار البيانات'
                  : 'Waiting for data',
          },
          {
            label: isAr ? 'الصور اليوم' : 'Images today',
            value: imgLimit ? `${imgLeft} / ${imgLimit}` : isAr ? 'بانتظار البيانات' : 'Waiting for data',
          },
          {
            label: isAr ? 'الرسائل المتبقية' : 'Messages left',
            value: msgLimit ? `${msgLeft} / ${msgLimit}` : isAr ? 'بانتظار البيانات' : 'Waiting for data',
          },
        ],
      };
    }

    if (active === 'openai') {
      const keyOn = Boolean(suite.openai_key_configured);
      return {
        locked: true,
        title: isAr ? 'شات جي بي تي مقفل في هذه الصفحة' : 'ChatGPT is locked on this page',
        detail: keyOn
          ? isAr
            ? 'مفتاح شات جي بي تي موجود، والتوليد من هذا التبويب لم يُربط بعد. العنصر يبقى مقفلاً حتى الربط الحقيقي.'
            : 'A ChatGPT key exists, and generation from this tab is not wired yet. The element stays locked until the real connection.'
          : isAr
            ? 'لا يوجد مفتاح شات جي بي تي. العنصر مقفل ولن يظهر كمتصل.'
            : 'No ChatGPT key. The element is locked and will not show as connected.',
        meters: [
          {
            label: isAr ? 'المفتاح' : 'Key',
            value: keyOn ? (isAr ? 'موجود' : 'Present') : isAr ? 'غير موجود' : 'Missing',
          },
        ],
      };
    }

    const name = active === 'claude' ? (isAr ? 'كلاود' : 'Claude') : isAr ? 'جروك' : 'Grok';
    return {
      locked: true,
      title: isAr ? `${name} مقفل` : `${name} is locked`,
      detail: isAr
        ? `${name} غير مربوط بعد. لا مفتاح ولا رصيد ولا توليد. العنصر يبقى مقفلاً حتى الربط الحقيقي.`
        : `${name} is not connected yet. No key, balance, or generation. The element stays locked until the real connection.`,
      meters: [
        {
          label: isAr ? 'الحالة' : 'Status',
          value: isAr ? 'غير متصل' : 'Not connected',
        },
      ],
    };
  }, [active, isAr, loading, statusMissing, suite]);

  return (
    <section
      className="rounded-2xl border shadow-sm overflow-hidden"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
      aria-label={isAr ? 'مزودو الذكاء الاصطناعي' : 'AI providers'}
    >
      <div className="px-4 sm:px-5 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
        <h2 className="text-sm sm:text-base font-black" style={{ color: 'var(--text)' }}>
          {isAr ? 'مزود الذكاء الاصطناعي' : 'AI provider'}
        </h2>
        <p className="text-xs font-medium mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'أربعة تبويبات للعرض. التوليد الحالي على جيميني فقط. التبويب غير المربوط يبقى مقفلاً.'
            : 'Four preview tabs. Current generation stays on Gemini only. An unwired tab stays locked.'}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-3 sm:p-4" role="tablist">
        {PROVIDERS.map((provider) => {
          const selected = active === provider.id;
          return (
            <button
              key={provider.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(provider.id)}
              className="min-h-[72px] rounded-2xl border px-3 py-2.5 flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: selected ? 'var(--portal-cta)' : 'var(--surface)',
                borderColor: selected ? 'transparent' : 'var(--border)',
                color: selected ? '#ffffff' : 'var(--text)',
              }}
            >
              <provider.Icon className="w-5 h-5" />
              <span className="text-xs sm:text-sm font-black leading-snug text-center">{isAr ? provider.labelAr : provider.labelEn}</span>
            </button>
          );
        })}
      </div>

      <div
        className="mx-3 sm:mx-4 mb-4 rounded-2xl border p-4"
        style={{
          borderColor: 'var(--border)',
          background: view.locked
            ? 'color-mix(in srgb, #f43f5e 8%, var(--surface))'
            : 'color-mix(in srgb, var(--accent) 8%, var(--surface))',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white"
            style={{ background: view.locked ? '#e11d48' : 'var(--accent, #1d8b94)' }}
          >
            {view.locked ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black" style={{ color: 'var(--text)' }}>
              {view.title}
            </p>
            <p className="text-xs font-medium mt-1 leading-relaxed" style={{ color: 'var(--muted)' }}>
              {view.detail}
            </p>
          </div>
        </div>

        {view.meters.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
            {view.meters.map((meter) => (
              <div
                key={meter.label}
                className="rounded-xl border px-3 py-2"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <div className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                  {meter.label}
                </div>
                <div className="text-sm font-black mt-0.5" style={{ color: 'var(--text)' }}>
                  {meter.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {view.locked && active === 'gemini' && !loading && !statusMissing && (
          <button
            type="button"
            onClick={onUpgradeClick}
            className="unity-btn-primary mt-3 px-4 py-2 rounded-xl text-xs font-black cursor-pointer"
          >
            {isAr ? 'شراء رصيد لفتح جيميني' : 'Buy credits to open Gemini'}
          </button>
        )}
      </div>
    </section>
  );
};
