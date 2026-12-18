import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, Settings } from 'lucide-react';
import type { ExecutionMode, GrowthSettings } from '../../../services/storeGrowthAdvisorApi';
import { cardClass } from './shared';

export interface GrowthSettingsViewProps {
  isAr: boolean;
  settings: GrowthSettings | null;
  saving: boolean;
  onBack: () => void;
  onSave: (patch: Partial<GrowthSettings>) => Promise<void>;
  onOpenActivity: () => void;
}

export const GrowthSettingsView: React.FC<GrowthSettingsViewProps> = ({
  isAr,
  settings,
  saving,
  onBack,
  onSave,
  onOpenActivity,
}) => {
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<ExecutionMode>('merchant_approval');
  const [autoDaily, setAutoDaily] = useState(true);
  const [autoSeo, setAutoSeo] = useState(false);
  const [autoCart, setAutoCart] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setMode(settings.execution_mode || 'merchant_approval');
    setAutoDaily(!!settings.auto_daily_audit);
    setAutoSeo(!!settings.auto_apply_seo);
    setAutoCart(!!settings.auto_apply_cart_recovery);
  }, [settings]);

  const Toggle = ({
    checked,
    onChange,
    label,
  }: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
  }) => (
    <label className="flex items-center justify-between gap-3 py-2 text-xs font-semibold text-[color:var(--text)]">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition ${checked ? '' : 'bg-slate-300'}`}
        style={checked ? { background: 'var(--portal-cta)' } : undefined}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
            checked ? 'start-5' : 'start-0.5'
          }`}
        />
      </button>
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--accent)] px-3 py-1.5 text-xs font-bold text-[color:var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          {isAr ? 'العودة للتقارير' : 'Back to Reports'}
        </button>
        <button type="button" onClick={onOpenActivity} className="text-[11px] font-bold text-[color:var(--accent)]">
          {isAr ? 'سجل النشاط' : 'Activity Log'}
        </button>
      </div>

      <div>
        <h1 className="flex items-center gap-2 text-xl font-black text-[color:var(--text)]">
          <Settings className="h-5 w-5 text-[color:var(--accent)]" />
          {isAr ? 'مستشار النمو — الإعدادات' : 'AI Store Consultant – Settings'}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'إعدادات عامة' : 'General Settings'}</h2>
          <Toggle
            checked={enabled}
            onChange={setEnabled}
            label={isAr ? 'تفعيل مستشار النمو' : 'Enable AI Store Consultant'}
          />
          <label className="mt-2 block text-[11px] font-bold text-[color:var(--muted)]">
            {isAr ? 'وضع التنفيذ' : 'Execution mode'}
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ExecutionMode)}
            className="mt-1 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-xs"
          >
            <option value="recommendation_only">{isAr ? 'توصيات فقط' : 'Recommendation only'}</option>
            <option value="merchant_approval">{isAr ? 'موافقة التاجر' : 'Merchant approval'}</option>
            <option value="preapproved_automation">{isAr ? 'أتمتة معتمدة مسبقاً' : 'Preapproved automation'}</option>
          </select>
          <Toggle
            checked={autoDaily}
            onChange={setAutoDaily}
            label={isAr ? 'تدقيق يومي تلقائي' : 'Auto daily audit'}
          />
        </div>

        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'إدارة الحلول' : 'Solution Management'}</h2>
          <Toggle
            checked={mode === 'merchant_approval' || mode === 'recommendation_only'}
            onChange={(v) => setMode(v ? 'merchant_approval' : 'preapproved_automation')}
            label={isAr ? 'طلب موافقتي قبل التنفيذ' : 'Require my approval before execution'}
          />
          <Toggle
            checked={autoSeo}
            onChange={setAutoSeo}
            label={isAr ? 'تحضير تحسينات الظهور تلقائياً' : 'Auto-prepare SEO drafts'}
          />
          <Toggle
            checked={autoCart}
            onChange={setAutoCart}
            label={isAr ? 'استرداد السلة المتروكة' : 'Auto cart recovery'}
          />
        </div>

        <div className={`${cardClass} p-4`}>
          <h2 className="mb-3 text-sm font-black">{isAr ? 'البيانات والتكامل' : 'Data & Integration'}</h2>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between">
              <span>{isAr ? 'بيانات المتجر' : 'Store Data'}</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                {isAr ? 'متصل' : 'Connected'}
              </span>
            </li>
            <li className="flex items-center justify-between">
              <span>{isAr ? 'آخر تدقيق' : 'Last audited'}</span>
              <span className="font-bold text-[color:var(--muted)]">
                {settings?.last_audited_at
                  ? new Date(settings.last_audited_at).toLocaleString(isAr ? 'ar-SA' : 'en-GB')
                  : '—'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() =>
          void onSave({
            execution_mode: mode,
            auto_daily_audit: autoDaily,
            auto_apply_seo: autoSeo,
            auto_apply_cart_recovery: autoCart,
          })
        }
        className="unity-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
      </button>
    </div>
  );
};
