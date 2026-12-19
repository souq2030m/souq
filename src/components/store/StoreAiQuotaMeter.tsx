import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  Image as ImageIcon,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AiSuiteStatus } from '../../services/storeAiSuiteApi';
import { Skeleton } from '../common/skeleton';

type MeterRow = {
  key: string;
  Icon: React.ElementType;
  labelEn: string;
  labelAr: string;
  used: number;
  limit: number;
  remaining: number;
  locked: boolean;
  subEn?: string;
  subAr?: string;
};

function pct(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

export const StoreAiQuotaMeter: React.FC<{
  suite: AiSuiteStatus | null;
  loading?: boolean;
  isAr: boolean;
  onLockedClick?: (module: 'images' | 'text' | 'automation') => void;
  onUpgradeClick?: () => void;
}> = ({ suite, loading, isAr, onLockedClick, onUpgradeClick }) => {
  const trial = suite?.trial;
  const anyModuleUnlocked = Boolean(
    suite?.modules?.images?.unlocked ||
      suite?.modules?.text?.unlocked ||
      suite?.modules?.automation?.unlocked,
  );
  const isTrialActive = Boolean(trial?.is_active && !trial?.is_paid);
  const isPaid = Boolean(trial?.is_paid) || (anyModuleUnlocked && !isTrialActive);
  // Missing trial payload + unlocked modules ≠ expired — show paid/unlocked state instead
  const isTrialExhausted = Boolean(
    !isPaid && !isTrialActive && (trial ? !trial.is_active && !trial.is_paid : !anyModuleUnlocked),
  );

  const rows = useMemo((): MeterRow[] => {
    const images = suite?.modules?.images;
    const text = suite?.modules?.text;
    const auto = suite?.modules?.automation;
    const gq = (images?.gemini_quota || {}) as Record<string, unknown>;

    const imgDailyLimit = Number(gq.images_daily_limit ?? 0);
    const imgDailyUsed = Number(gq.images_used_today ?? 0);
    const imgDailyRem = Number(
      gq.images_remaining_today ?? Math.max(0, imgDailyLimit - imgDailyUsed),
    );
    const imgMonthLimit = Number(gq.images_limit ?? images?.monthly_image_quota ?? 0);
    const imgMonthUsed = Number(gq.images_used ?? 0);
    const imgMonthRem = Math.max(0, imgMonthLimit - imgMonthUsed);

    const messagesLimit = Number(gq.messages_limit ?? 0);
    const messagesUsed = Number(gq.messages_used ?? 0);
    const messagesRemaining = Number(
      gq.messages_remaining ?? Math.max(0, messagesLimit - messagesUsed),
    );
    const textDaily = messagesLimit > 0 ? messagesLimit : Number(text?.daily_token_limit ?? 0);
    const textUsed =
      messagesLimit > 0
        ? messagesUsed
        : Number((text as { tokens_used_today?: number } | undefined)?.tokens_used_today ?? 0);
    const textMonthly = Number(text?.monthly_token_limit ?? 0);
    const videosLimit = Number(gq.videos_limit ?? 0);
    const videosUsed = Number(gq.videos_used ?? 0);
    const autoDaily = Number(auto?.daily_question_quota ?? 0);
    const autoUsed = Number((auto as { questions_used_today?: number } | undefined)?.questions_used_today ?? 0);
    const autoMonthly = Number(auto?.monthly_question_quota ?? 0);

    const effectivelyUnlockedImg = Boolean(images?.unlocked || isTrialActive);
    const effectivelyUnlockedText = Boolean(text?.unlocked || isTrialActive);
    const effectivelyUnlockedAuto = Boolean(auto?.unlocked || isTrialActive);

    return [
      {
        key: 'images_daily',
        Icon: ImageIcon,
        labelEn: 'Images today',
        labelAr: 'الصور اليوم',
        used: imgDailyUsed,
        limit: imgDailyLimit,
        remaining: effectivelyUnlockedImg ? imgDailyRem : 0,
        locked: !effectivelyUnlockedImg,
        subEn: imgMonthLimit
          ? `Month ${imgMonthUsed}/${imgMonthLimit} · left ${imgMonthRem}${imgMonthRem <= 0 ? ' · Buy credits' : ''}`
          : 'Waiting for quota data',
        subAr: imgMonthLimit
          ? `الشهر ${imgMonthUsed}/${imgMonthLimit} · متبقي ${imgMonthRem}${imgMonthRem <= 0 ? ' · اشترِ رصيداً' : ''}`
          : 'بانتظار بيانات السعة',
      },
      {
        key: 'text',
        Icon: Wand2,
        labelEn: 'Chat / SEO messages',
        labelAr: 'رسائل الدردشة وتحسين الظهور',
        used: textUsed,
        limit: textDaily,
        remaining: effectivelyUnlockedText
          ? messagesLimit > 0
            ? messagesRemaining
            : Math.max(0, textDaily - textUsed)
          : 0,
        locked: !effectivelyUnlockedText,
        subEn: messagesLimit
          ? `Real wallet ${messagesUsed}/${messagesLimit} msgs/mo · left ${messagesRemaining}`
          : textMonthly
            ? `Monthly token cap ${textMonthly.toLocaleString()}`
            : 'Waiting for quota data',
        subAr: messagesLimit
          ? `المحفظة الحقيقية ${messagesUsed}/${messagesLimit} رسالة/شهر · متبقي ${messagesRemaining}`
          : textMonthly
            ? `الحد الشهري للرموز ${textMonthly.toLocaleString()}`
            : 'بانتظار بيانات السعة',
      },
      {
        key: 'videos',
        Icon: Gift,
        labelEn: 'Promo videos / mo',
        labelAr: 'فيديوهات ترويج / شهر',
        used: videosUsed,
        limit: videosLimit,
        remaining: Math.max(0, videosLimit - videosUsed),
        locked: videosLimit <= 0,
        subEn:
          videosLimit <= 0
            ? 'Coming Soon — video provider not connected'
            : `Used ${videosUsed}/${videosLimit}`,
        subAr:
          videosLimit <= 0
            ? 'قريباً — مزوّد الفيديو غير متصل'
            : `المستخدم ${videosUsed}/${videosLimit}`,
      },
      {
        key: 'automation',
        Icon: MessageSquareText,
        labelEn: 'Automation Q&A / day',
        labelAr: 'أسئلة الأتمتة / يوم',
        used: autoUsed,
        limit: autoDaily,
        remaining: effectivelyUnlockedAuto ? Math.max(0, autoDaily - autoUsed) : 0,
        locked: !effectivelyUnlockedAuto,
        subEn: autoMonthly ? `Monthly ${autoMonthly}` : 'Waiting for quota data',
        subAr: autoMonthly ? `شهرياً ${autoMonthly}` : 'بانتظار بيانات السعة',
      },
    ];
  }, [suite, isTrialActive]);

  return (
    <div
      className="rounded-2xl border shadow-sm overflow-hidden"
      style={{
        background: 'var(--surface)',
        borderColor: 'var(--border)',
        color: 'var(--text)',
      }}
      aria-busy={loading}
    >
      <div
        className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ background: 'var(--portal-cta)' }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black tracking-tight" style={{ color: 'var(--text)' }}>
                {isAr ? 'محاسبة حدود وسعات الذكاء الاصطناعي' : 'AI Limits & Accounting Meter'}
              </h2>
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                  color: 'var(--accent)',
                  border: '1px solid var(--border)',
                }}
              >
                {isAr ? 'سعة مباشرة معزولة' : 'Live isolated quota'}
              </span>
            </div>
            <p className="text-xs font-medium mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
              {loading
                ? isAr
                  ? 'جاري تحديث السعات…'
                  : 'Updating live store quotas…'
                : isAr
                  ? 'سعات هذا المتجر مستقلة · حصص يومية وشهرية'
                  : 'Isolated store accounting · daily & monthly quotas'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isTrialActive && (
            <div
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2"
              style={{
                background: 'color-mix(in srgb, #10b981 12%, var(--surface))',
                color: '#059669',
                border: '1px solid color-mix(in srgb, #10b981 30%, var(--border))',
              }}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `الباقة الأساسية: ${trial?.remaining} من ${trial?.limit} متبقية`
                  : `Basic: ${trial?.remaining}/${trial?.limit} left`}
              </span>
            </div>
          )}

          {isTrialExhausted && (
            <div
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2"
              style={{
                background: 'color-mix(in srgb, #f43f5e 12%, var(--surface))',
                color: '#e11d48',
                border: '1px solid color-mix(in srgb, #f43f5e 30%, var(--border))',
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `انتهت الحصة الأساسية (${trial?.used ?? 0}/${trial?.limit ?? 0})`
                  : `Basic quota ended (${trial?.used ?? 0}/${trial?.limit ?? 0} used)`}
              </span>
            </div>
          )}

          {isPaid && (
            <div
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2"
              style={{
                background: 'color-mix(in srgb, var(--accent) 12%, var(--surface))',
                color: 'var(--accent)',
                border: '1px solid var(--border)',
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAr ? 'الباقة الأساسية مفعّلة' : 'Basic plan active'}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onUpgradeClick}
            className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'ترقية الباقة والدفع' : 'Upgrade & Pay'}</span>
          </button>
        </div>
      </div>

      {trial && (
        <div
          className="px-5 sm:px-6 py-3 text-xs flex flex-wrap items-center justify-between gap-3 border-b"
          style={{
            borderColor: 'var(--border)',
            background: isTrialExhausted
              ? 'color-mix(in srgb, #f59e0b 8%, var(--surface))'
              : 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
            color: 'var(--text)',
          }}
        >
          <div className="flex items-center gap-2 font-semibold">
            {isPaid ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: '#059669' }} />
            ) : isTrialActive ? (
              <Gift className="w-4 h-4 shrink-0" style={{ color: '#059669' }} />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: '#d97706' }} />
            )}
            <span className="leading-relaxed">
              {isPaid
                ? isAr
                  ? 'الباقة الأساسية مفعّلة: صور ودردشة. المكالمات والفيديو إضافات منفصلة.'
                  : 'Basic is active: images and chat. Calling and video are separate addons.'
                : isTrialActive
                  ? isAr
                    ? `الباقة الأساسية مرة واحدة: صور ودردشة (استخدمت ${trial.used} من ${trial.limit}).`
                    : `Basic once: images and chat (used ${trial.used} of ${trial.limit}).`
                  : isAr
                    ? 'انتهت الحصة الأساسية. اختر الباقة وادفع لتفعيل الوكلاء.'
                    : 'Basic quota ended. Choose a package and pay to unlock agents.'}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
              {isPaid
                ? isAr
                  ? 'مفتوح'
                  : 'Unlocked'
                : `${trial.used} / ${trial.limit} ${isAr ? 'مستخدم' : 'used'}`}
            </span>
            <div
              className="w-28 h-2 rounded-full overflow-hidden"
              style={{ background: 'color-mix(in srgb, var(--muted) 18%, var(--surface))' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: isPaid ? '100%' : `${Math.min(100, (trial.used / Math.max(1, trial.limit)) * 100)}%`,
                  background: isPaid ? 'var(--accent)' : isTrialExhausted ? '#f43f5e' : 'var(--accent)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {loading && !suite ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="p-4 rounded-xl border space-y-3"
              style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
            >
              <Skeleton variant="rounded" height="18px" width="50%" />
              <Skeleton variant="rounded" height="10px" width="100%" className="rounded-full" />
              <Skeleton variant="rounded" height="14px" width="60%" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 sm:p-6">
          {rows.map((row) => {
            const usedPct = pct(row.used, row.limit);
            const module: 'images' | 'text' | 'automation' =
              row.key === 'images_daily' ? 'images' : row.key === 'text' ? 'text' : 'automation';

            return (
              <button
                key={row.key}
                type="button"
                onClick={() => {
                  if (row.locked || row.remaining <= 0) onLockedClick?.(module);
                }}
                className="text-start p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between"
                style={{
                  borderColor: row.locked
                    ? 'color-mix(in srgb, #f59e0b 40%, var(--border))'
                    : 'var(--border)',
                  background: row.locked
                    ? 'color-mix(in srgb, #f59e0b 6%, var(--surface))'
                    : 'var(--surface)',
                  color: 'var(--text)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0"
                        style={{ background: 'var(--portal-cta)' }}
                      >
                        <row.Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-black truncate" style={{ color: 'var(--text)' }}>
                        {isAr ? row.labelAr : row.labelEn}
                      </span>
                    </div>

                    <span className="text-xs font-black tabular-nums shrink-0">
                      {row.locked ? (
                        <span
                          className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full"
                          style={{
                            color: '#d97706',
                            background: 'color-mix(in srgb, #f59e0b 12%, var(--surface))',
                            border: '1px solid color-mix(in srgb, #f59e0b 30%, var(--border))',
                          }}
                        >
                          <Lock className="w-3 h-3" />
                          {isAr ? 'مقفل' : 'Locked'}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--accent)' }}>
                          {row.remaining}
                          <span style={{ color: 'var(--muted)', fontWeight: 500 }}>
                            {' '}
                            / {row.limit || '—'}
                          </span>
                        </span>
                      )}
                    </span>
                  </div>

                  <div
                    className="h-2.5 rounded-full overflow-hidden"
                    style={{ background: 'color-mix(in srgb, var(--muted) 16%, var(--surface))' }}
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={Math.max(1, row.limit)}
                    aria-valuenow={row.locked ? 0 : row.used}
                    aria-label={isAr ? row.labelAr : row.labelEn}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: row.locked
                          ? '100%'
                          : row.limit > 0
                            ? `${Math.max(row.used > 0 ? 6 : 0, usedPct)}%`
                            : '0%',
                        background: row.locked
                          ? '#f59e0b'
                          : row.remaining <= 0 && row.limit > 0
                            ? '#f43f5e'
                            : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>

                <div
                  className="mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] font-medium"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <span>
                    {row.locked
                      ? isAr
                        ? 'اضغط للترقية والفتح'
                        : 'Tap to unlock'
                      : isAr
                        ? row.subAr
                        : row.subEn}
                  </span>
                  <span style={{ color: row.locked ? '#d97706' : 'var(--muted)', fontWeight: row.locked ? 700 : 500 }}>
                    {row.locked
                      ? isAr
                        ? 'ترقية ←'
                        : 'Upgrade →'
                      : `${row.remaining} ${isAr ? 'متبقي' : 'left'}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StoreAiQuotaMeter;
