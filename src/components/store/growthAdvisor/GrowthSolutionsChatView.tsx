import React from 'react';
import { ArrowLeft, Bot, CheckCircle2, Loader2, Paperclip, Send, User } from 'lucide-react';
import type { GrowthAllowedAction, GrowthRecommendation } from '../../../services/storeGrowthAdvisorApi';
import { growthLooksLatinOnly } from './growthLocaleCopy';
import {
  allowedActionLabel,
  benefitOf,
  bodyOf,
  cardClass,
  localizeGrowthPlanLines,
  recommendationStatusLabel,
  tierLabel,
  titleOf,
  type ChatMsg,
} from './shared';

export interface GrowthSolutionsChatViewProps {
  isAr: boolean;
  rec: GrowthRecommendation;
  msgs: ChatMsg[];
  input: string;
  busy: boolean;
  accepting: boolean;
  selectedOptionId: string | null;
  customPlan: string;
  onBack: () => void;
  onInput: (v: string) => void;
  onCustomPlan: (v: string) => void;
  onSend: () => void;
  onSelectOption: (a: GrowthAllowedAction) => void;
  onAcceptCustom: () => void;
  onGoActionCenter: () => void;
}

export const GrowthSolutionsChatView: React.FC<GrowthSolutionsChatViewProps> = ({
  isAr,
  rec,
  msgs,
  input,
  busy,
  accepting,
  selectedOptionId,
  customPlan,
  onBack,
  onInput,
  onCustomPlan,
  onSend,
  onSelectOption,
  onAcceptCustom,
  onGoActionCenter,
}) => {
  const options = rec.allowed_actions || [];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <aside className="space-y-3 lg:col-span-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          {isAr ? 'العودة لتفاصيل الفرصة' : 'Back to Opportunity Details'}
        </button>

        <div className={`${cardClass} p-4`}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-black text-[color:var(--text)]">{titleOf(rec, isAr)}</h2>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
              {isAr ? 'فرصة نمو' : 'Growth Opportunity'}
            </span>
          </div>
          <p className="text-xs text-[color:var(--muted)]">{bodyOf(rec, isAr)}</p>
          <ul className="mt-3 space-y-2 text-xs">
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--muted)]">{isAr ? 'الأثر المتوقع' : 'Expected Impact'}</span>
              <span className="font-bold text-emerald-600">{benefitOf(rec, isAr)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--muted)]">{isAr ? 'الحالة' : 'Status'}</span>
              <span className="font-bold">{recommendationStatusLabel(rec.status, isAr)}</span>
            </li>
          </ul>
        </div>

        <div className={`${cardClass} p-4`}>
          <ul className="space-y-2 text-xs">
            {(options.length ? options : [{ id: '_', tier: 'platform' as const, label_ar: 'متاح على المنصة', label_en: 'Available on platform' }]).map((a) => (
              <li key={a.id} className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                {allowedActionLabel(a, isAr)}
              </li>
            ))}
          </ul>
          <div className="mt-3 inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800">
            {isAr ? 'الحلول متاحة' : 'All solutions are available'}
          </div>
        </div>
      </aside>

      <section className={`${cardClass} flex min-h-[520px] flex-col lg:col-span-8`}>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" style={{ maxHeight: '58vh' }}>
          {msgs.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  background:
                    m.role === 'user'
                      ? 'var(--portal-cta)'
                      : 'color-mix(in srgb, var(--accent) 18%, transparent)',
                  color: m.role === 'user' ? '#fff' : 'var(--accent)',
                }}
              >
                {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user' ? 'text-white' : 'border border-[color:var(--border)] bg-[color:var(--surface)] text-[color:var(--text)]'
                }`}
                style={m.role === 'user' ? { background: 'var(--portal-cta)' } : undefined}
              >
                {m.role === 'assistant' && isAr && growthLooksLatinOnly(m.content)
                  ? localizeGrowthPlanLines(m.content, true).join('\n') ||
                    'تم استلام الرد — اختر حلاً من الخيارات أو أعد إرسال الرسالة بالعربية.'
                  : m.content}
              </div>
            </div>
          ))}

          {options.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {options.map((a, i) => {
                const selected = selectedOptionId === a.id;
                const firstAiIdx = options.findIndex((o) => o.tier === 'ai');
                const isRecommended = firstAiIdx >= 0 ? i === firstAiIdx : i === 0;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={accepting}
                    onClick={() => onSelectOption(a)}
                    className={`rounded-2xl border p-3 text-start transition ${
                      selected
                        ? 'border-[color:var(--portal-cta)] text-white'
                        : 'border-[color:var(--border)] bg-[color:var(--surface)]'
                    }`}
                    style={selected ? { background: 'var(--portal-cta)' } : undefined}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span className={`text-[10px] font-black ${selected ? 'text-white/80' : 'text-[color:var(--muted)]'}`}>
                        {isAr ? `الحل ${i + 1}` : `Solution ${i + 1}`}
                      </span>
                      {isRecommended && (
                        <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${selected ? 'bg-white/20' : 'bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] text-[color:var(--accent)]'}`}>
                          {isAr ? 'موصى' : 'Recommended'}
                        </span>
                      )}
                    </div>
                    <div className={`text-xs font-bold ${selected ? 'text-white' : 'text-[color:var(--text)]'}`}>
                      {allowedActionLabel(a, isAr)}
                    </div>
                    <div className={`mt-1 text-[10px] ${selected ? 'text-white/75' : 'text-[color:var(--muted)]'}`}>
                      {tierLabel(a.tier, isAr)}
                    </div>
                    <div className={`mt-2 text-[10px] font-bold ${selected ? 'text-white' : 'text-[color:var(--accent)]'}`}>
                      {selected ? (isAr ? 'محدد ✓' : 'Selected ✓') : isAr ? 'اختر هذا الحل' : 'Select This Solution'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {rec.status === 'approved' && (
            <div className={`${cardClass} p-3`}>
              <p className="text-xs text-[color:var(--muted)]">
                {isAr ? 'تم اعتماد الخطة. تابع من مركز الإجراءات.' : 'Plan accepted. Continue in Action Center.'}
              </p>
              <button
                type="button"
                onClick={onGoActionCenter}
                className="unity-btn-primary mt-2 rounded-xl px-3 py-2 text-xs font-bold"
              >
                {isAr ? 'فتح مركز الإجراءات' : 'View in Action Center'}
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-[color:var(--border)] p-3">
          <textarea
            value={customPlan}
            onChange={(e) => onCustomPlan(e.target.value)}
            rows={2}
            placeholder={isAr ? 'أو اكتب حلّك الخاص…' : 'Or write your own plan…'}
            className="mb-2 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-xs outline-none focus:border-[color:var(--accent)]"
          />
          {customPlan.trim() && (
            <button
              type="button"
              disabled={accepting}
              onClick={onAcceptCustom}
              className="unity-btn-primary mb-2 w-full rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50"
            >
              {accepting ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : isAr ? 'اعتماد خطتي' : 'Accept my plan'}
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-[color:var(--border)] p-2 text-[color:var(--muted)]">
              <Paperclip className="h-4 w-4" />
            </span>
            <input
              value={input}
              onChange={(e) => onInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSend();
                }
              }}
              placeholder={isAr ? 'اسأل سؤالاً أو اطلب تعديلاً…' : 'Ask a question, request a modification…'}
              className="min-w-0 flex-1 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2.5 text-xs outline-none focus:border-[color:var(--accent)]"
            />
            <button
              type="button"
              disabled={busy || !input.trim()}
              onClick={onSend}
              className="unity-btn-primary rounded-xl p-2.5 disabled:opacity-50"
              aria-label={isAr ? 'إرسال' : 'Send'}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
