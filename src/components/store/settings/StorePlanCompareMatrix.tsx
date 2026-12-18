import React from 'react';
import {
  BarChart3,
  Check,
  Cpu,
  Headphones,
  Megaphone,
  Palette,
  ShoppingCart,
  Store,
  TrendingUp,
} from 'lucide-react';
import type { PlanType } from '../../../types';

type CellKind = 'ok' | 'limited' | 'text' | 'none';

type Cell = {
  kind: CellKind;
  en: string;
  ar: string;
};

type Row = {
  en: string;
  ar: string;
  basic: Cell;
  growth: Cell;
  premium: Cell;
};

type Group = {
  en: string;
  ar: string;
  icon: React.ReactNode;
  rows: Row[];
};

const ok = (en: string, ar: string): Cell => ({ kind: 'ok', en, ar });
const limited = (en: string, ar: string): Cell => ({ kind: 'limited', en, ar });
const text = (en: string, ar: string): Cell => ({ kind: 'text', en, ar });
const none = (): Cell => ({ kind: 'none', en: 'Not available', ar: 'غير متاح' });

const GROUPS: Group[] = [
  {
    en: 'Store Setup & Catalog',
    ar: 'إعداد المتجر والكتالوج',
    icon: <Store className="w-4 h-4" />,
    rows: [
      {
        en: 'Store creation & setup',
        ar: 'إنشاء المتجر وإعداده',
        basic: ok('Available', 'متاح'),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'Products & categories management',
        ar: 'إدارة المنتجات والتصنيفات',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Number of products',
        ar: 'عدد المنتجات',
        basic: text('Up to 20', 'حتى ٢٠'),
        growth: text('Up to 500', 'حتى ٥٠٠'),
        premium: text('Unlimited', 'غير محدود'),
      },
      {
        en: 'Product options & variants',
        ar: 'خيارات المنتج والمتغيرات',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Warehouses',
        ar: 'المستودعات',
        basic: text('1 warehouse', 'مستودع واحد'),
        growth: text('Up to 3', 'حتى ٣'),
        premium: text('Up to 10', 'حتى ١٠'),
      },
      {
        en: 'Inventory management',
        ar: 'إدارة المخزون',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Import & export products',
        ar: 'استيراد وتصدير المنتجات',
        basic: none(),
        growth: limited('Limited', 'محدود'),
        premium: ok('Advanced', 'متقدم'),
      },
    ],
  },
  {
    en: 'Orders & Customers',
    ar: 'الطلبات والعملاء',
    icon: <ShoppingCart className="w-4 h-4" />,
    rows: [
      {
        en: 'Orders management',
        ar: 'إدارة الطلبات',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Monthly orders limit',
        ar: 'حد الطلبات الشهري',
        basic: text('Up to 30', 'حتى ٣٠'),
        growth: text('Up to 500', 'حتى ٥٠٠'),
        premium: text('Unlimited', 'غير محدود'),
      },
      {
        en: 'Customers management',
        ar: 'إدارة العملاء',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Coupons & discounts',
        ar: 'القسائم والخصومات',
        basic: limited('Limited', 'محدود'),
        growth: ok('Available', 'متاح'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Abandoned cart recovery',
        ar: 'استرداد السلة المتروكة',
        basic: none(),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'Product reviews',
        ar: 'تقييمات المنتجات',
        basic: none(),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'Upselling & cross-selling',
        ar: 'البيع الإضافي والمتقاطع',
        basic: none(),
        growth: ok('Basic', 'أساسي'),
        premium: ok('Advanced', 'متقدم'),
      },
    ],
  },
  {
    en: 'Store Design & SEO',
    ar: 'تصميم المتجر وتحسين الظهور',
    icon: <Palette className="w-4 h-4" />,
    rows: [
      {
        en: 'Design Studio',
        ar: 'استوديو التصميم',
        basic: none(),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'Store themes',
        ar: 'قوالب المتجر',
        basic: text('Standard themes', 'قوالب أساسية'),
        growth: text('Multiple themes', 'قوالب متعددة'),
        premium: text('All available themes', 'كل القوالب المتاحة'),
      },
      {
        en: 'Store pages & policies',
        ar: 'صفحات المتجر والسياسات',
        basic: ok('Available', 'متاح'),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'SEO settings',
        ar: 'إعدادات تحسين الظهور',
        basic: ok('Advanced', 'متقدم'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Advanced', 'متقدم'),
      },
    ],
  },
  {
    en: 'AI Tools',
    ar: 'أدوات الذكاء',
    icon: <Cpu className="w-4 h-4" />,
    rows: [
      {
        en: 'AI images / month',
        ar: 'صور الذكاء شهرياً',
        basic: ok('50 images / month', '٥٠ صورة / شهر'),
        growth: ok('100 images / month', '١٠٠ صورة / شهر'),
        premium: ok('200 images / month', '٢٠٠ صورة / شهر'),
      },
      {
        en: 'Smart Store Advisor',
        ar: 'مستشار المتجر الذكي',
        basic: none(),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'AI Assistant',
        ar: 'المساعد الذكي',
        basic: limited('Limited', 'محدود'),
        growth: limited('Expanded', 'موسّع'),
        premium: limited('Expanded & top priority', 'موسّع وأولوية قصوى'),
      },
      {
        en: 'AI monthly credits',
        ar: 'رصيد الذكاء الشهري',
        basic: text('1 SAR / month', '١ ر.س / شهر'),
        growth: text('3 SAR / month', '٣ ر.س / شهر'),
        premium: text('8 SAR / month', '٨ ر.س / شهر'),
      },
    ],
  },
  {
    en: 'Marketing & Messaging',
    ar: 'التسويق والرسائل',
    icon: <Megaphone className="w-4 h-4" />,
    rows: [
      {
        en: 'Social post scheduling',
        ar: 'جدولة منشورات التواصل',
        basic: none(),
        growth: text('Up to 20', 'حتى ٢٠'),
        premium: text('Up to 60', 'حتى ٦٠'),
      },
      {
        en: 'WhatsApp messages',
        ar: 'رسائل واتساب',
        basic: text('20 marketing + 100 service', '٢٠ تسويق + ١٠٠ خدمة'),
        growth: text('60 marketing + 300 service', '٦٠ تسويق + ٣٠٠ خدمة'),
        premium: text('20 marketing + 100 service', '٢٠ تسويق + ١٠٠ خدمة'),
      },
      {
        en: 'Affiliate marketing',
        ar: 'التسويق بالعمولة',
        basic: none(),
        growth: ok('Available', 'متاح'),
        premium: ok('Available', 'متاح'),
      },
      {
        en: 'Marketing & tracking pixels',
        ar: 'بكسلات التسويق والتتبع',
        basic: none(),
        growth: ok('Basic', 'أساسي'),
        premium: ok('Advanced', 'متقدم'),
      },
    ],
  },
  {
    en: 'Reports, Team & Support',
    ar: 'التقارير والفريق والدعم',
    icon: <BarChart3 className="w-4 h-4" />,
    rows: [
      {
        en: 'Sales & performance reports',
        ar: 'تقارير المبيعات والأداء',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Advanced', 'متقدم'),
        premium: ok('Detailed', 'تفصيلي'),
      },
      {
        en: 'Staff accounts',
        ar: 'حسابات الموظفين',
        basic: text('1 account', 'حساب واحد'),
        growth: text('Up to 3', 'حتى ٣'),
        premium: text('Up to 10', 'حتى ١٠'),
      },
      {
        en: 'Staff permissions',
        ar: 'صلاحيات الموظفين',
        basic: ok('Basic', 'أساسي'),
        growth: ok('Multi-role', 'أدوار متعددة'),
        premium: ok('Advanced', 'متقدم'),
      },
      {
        en: 'Technical support',
        ar: 'الدعم الفني',
        basic: text('Help Center', 'مركز المساعدة'),
        growth: text('Standard support', 'دعم قياسي'),
        premium: text('Priority support', 'دعم بأولوية'),
      },
    ],
  },
];

function CellView({ cell, isAr }: { cell: Cell; isAr: boolean }) {
  const label = isAr ? cell.ar : cell.en;
  if (cell.kind === 'none') {
    return (
      <span className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
        — {label}
      </span>
    );
  }
  if (cell.kind === 'limited') {
    return (
      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
        {label}
      </span>
    );
  }
  if (cell.kind === 'ok') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Check className="w-2.5 h-2.5" />
        </span>
        {label}
      </span>
    );
  }
  return (
    <span className="text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
      {label}
    </span>
  );
}

type Props = {
  isAr: boolean;
  currentPlan: PlanType;
  masterGrantedPro?: boolean;
  basicPrice: number;
  growthPrice: number;
  premiumPrice: number;
  onChoose: (plan: PlanType) => void;
};

export const StorePlanCompareMatrix: React.FC<Props> = ({
  isAr,
  currentPlan,
  masterGrantedPro,
  basicPrice,
  growthPrice,
  premiumPrice,
  onChoose,
}) => {
  const sar = (n: number) =>
    isAr ? String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]) : String(n);

  const plans = [
    {
      code: 'starter' as PlanType,
      icon: <Store className="w-5 h-5" />,
      name: isAr ? 'الأساسية' : 'Basic',
      tag: isAr ? 'باقة سوق' : 'Souq Point Plan',
      blurb: isAr ? 'للتجار الجدد والمتاجر الصغيرة' : 'For new merchants & small stores',
      price: basicPrice,
    },
    {
      code: 'pro' as PlanType,
      icon: <TrendingUp className="w-5 h-5" />,
      name: isAr ? 'النمو' : 'Growth',
      tag: isAr ? 'باقة سوق' : 'Souq Point Plan',
      blurb: isAr ? 'للمتاجر النامية' : 'For growing stores',
      price: growthPrice,
    },
    {
      code: 'premium' as PlanType,
      icon: <Headphones className="w-5 h-5" />,
      name: isAr ? 'المميزة' : 'Premium',
      tag: isAr ? 'الأشمل' : 'Most Comprehensive',
      blurb: isAr ? 'للمتاجر النشطة والمتقدمة' : 'For active & advanced stores',
      price: premiumPrice,
      gold: true,
    },
  ];

  const activePaid =
    currentPlan === 'starter' || currentPlan === 'pro' || currentPlan === 'premium' ? currentPlan : null;

  return (
    <div className="space-y-4">
      {currentPlan === 'free' || currentPlan === 'paid' ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
          style={{ borderColor: 'var(--border)', background: 'color-mix(in srgb, var(--accent) 8%, var(--surface))' }}
        >
          <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
            {isAr
              ? currentPlan === 'free'
                ? 'باقتك الحالية مجانية. قارن الباقات المدفوعة أدناه.'
                : 'باقتك الحالية مدفوعة. قارن الأساسية والنمو والمميزة أدناه.'
              : currentPlan === 'free'
                ? 'Your current plan is Free. Compare the paid plans below.'
                : 'Your current plan is Paid. Compare Basic, Growth, and Premium below.'}
          </p>
          {currentPlan !== 'free' ? (
            <button
              type="button"
              onClick={() => onChoose('free')}
              className="rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {isAr ? 'الانتقال للمجانية' : 'Move to Free'}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[860px] space-y-3">
          <div className="grid grid-cols-[120px_minmax(168px,0.95fr)_repeat(3,minmax(180px,1fr))] gap-3">
            <div
              className="col-span-2 rounded-2xl px-4 py-5 text-white flex flex-col items-center justify-center text-center min-h-[148px]"
              style={{ background: '#0b1f3a' }}
            >
              <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <Store className="w-5 h-5 text-amber-300" />
              </span>
              <p className="text-lg font-black">{isAr ? 'الميزات' : 'Features'}</p>
              <p className="mt-1 text-[11px] text-white/70">
                {isAr ? 'مقارنة كاملة للميزات' : 'Full feature comparison'}
              </p>
            </div>

            {plans.map((plan) => {
              const current = activePaid === plan.code;
              return (
                <div
                  key={plan.code}
                  className="relative rounded-2xl px-4 pt-6 pb-4 text-white text-center min-h-[148px] flex flex-col items-center"
                  style={{
                    background: '#0b1f3a',
                    outline: current ? '2px solid var(--accent)' : 'none',
                    outlineOffset: 2,
                  }}
                >
                  <span
                    className={`absolute -top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      plan.gold ? 'bg-amber-300 text-slate-900' : 'bg-white/10 text-white/80'
                    }`}
                  >
                    {plan.tag}
                  </span>
                  <span className="mb-2 text-amber-300">{plan.icon}</span>
                  <p className="text-lg font-black">{plan.name}</p>
                  <p className="mt-1 text-[11px] text-white/70">{plan.blurb}</p>
                  {plan.code === 'pro' && masterGrantedPro ? (
                    <span className="mt-1 text-[10px] font-bold text-amber-200">
                      {isAr ? 'منحة الإدارة' : 'Master grant'}
                    </span>
                  ) : null}
                  <div className="mt-auto w-full rounded-xl bg-white px-3 py-2 text-slate-900">
                    <p className="text-sm font-black">
                      {sar(plan.price)} {isAr ? 'ر.س / شهر' : 'SAR / month'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="overflow-hidden rounded-2xl border"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            {GROUPS.map((group) => (
              <div
                key={group.en}
                className="grid grid-cols-[120px_minmax(0,1fr)] border-b last:border-b-0"
                style={{ borderColor: 'var(--border)' }}
              >
                <div
                  className="flex flex-col items-center justify-center gap-2 px-3 py-4 text-center"
                  style={{
                    background: 'color-mix(in srgb, var(--accent) 6%, var(--surface))',
                    color: 'var(--text)',
                  }}
                >
                  <span
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                    style={{ background: 'var(--surface)', color: 'var(--accent)' }}
                  >
                    {group.icon}
                  </span>
                  <p className="text-xs font-black leading-snug">{isAr ? group.ar : group.en}</p>
                </div>
                <div>
                  {group.rows.map((row, idx) => (
                    <div
                      key={row.en}
                      className="grid grid-cols-[minmax(168px,0.95fr)_repeat(3,minmax(180px,1fr))]"
                      style={{
                        borderBottom: idx === group.rows.length - 1 ? 'none' : '1px solid var(--border)',
                      }}
                    >
                      <div className="px-3 py-3 text-xs font-semibold" style={{ color: 'var(--text)' }}>
                        {isAr ? row.ar : row.en}
                      </div>
                      {(['basic', 'growth', 'premium'] as const).map((key) => (
                        <div
                          key={key}
                          className="flex items-center justify-center px-3 py-3 text-center"
                          style={{
                            background:
                              (key === 'basic' && activePaid === 'starter') ||
                              (key === 'growth' && activePaid === 'pro') ||
                              (key === 'premium' && activePaid === 'premium')
                                ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))'
                                : 'var(--surface)',
                          }}
                        >
                          <CellView cell={row[key]} isAr={isAr} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-[120px_minmax(168px,0.95fr)_repeat(3,minmax(180px,1fr))] gap-3">
            <div className="col-span-2" />
            {plans.map((plan) => {
              const current = activePaid === plan.code;
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => onChoose(plan.code)}
                  disabled={current}
                  className="w-full rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: current ? 'color-mix(in srgb, var(--portal-cta) 55%, #64748b)' : 'var(--portal-cta)' }}
                >
                  {current
                    ? isAr
                      ? 'الباقة الحالية'
                      : 'Current plan'
                    : isAr
                      ? `اختيار ${plan.name}`
                      : `Choose ${plan.name}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
