import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import {
  disconnectMasterBundle,
  fetchMasterBundle,
  fetchMasterBundleLogs,
  reviewMasterBundlePayment,
  saveMasterBundleKey,
  saveMasterBundlePlan,
  saveMasterBundleBilling,
  saveMasterBundleSettings,
  setMasterBundleEnabled,
  setMasterBundleStoreAccess,
  testMasterBundle,
  type MasterBundleLog,
  type MasterBundleState,
} from '../../services/bundleSocialApi';

export const MasterBundleSocialSettings: React.FC = () => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const [data, setData] = useState<MasterBundleState | null>(null);
  const [logs, setLogs] = useState<MasterBundleLog[]>([]);
  const [keyInput, setKeyInput] = useState('');
  const [environment, setEnvironment] = useState('live');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [freeEnabled, setFreeEnabled] = useState(true);
  const [trialEnabled, setTrialEnabled] = useState(false);
  const [trialDays, setTrialDays] = useState('14');
  const [freeLimit, setFreeLimit] = useState('3');
  const [unlockUsd, setUnlockUsd] = useState('100');
  const [merchantSar, setMerchantSar] = useState('');
  const [providerCost, setProviderCost] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await fetchMasterBundle();
      setData(next);
      setEnvironment(next.environment === 'sandbox' ? 'sandbox' : 'live');
      setWebhookUrl(next.webhook_url || '');
      setFreeEnabled(next.free_enabled !== false);
      setTrialEnabled(next.trial_enabled === true);
      setTrialDays(String(next.trial_duration_days ?? 14));
      setFreeLimit(String(next.free_team_limit ?? 3));
      setUnlockUsd(String(next.paid_price_usd ?? 100));
      setMerchantSar(next.merchant_price_sar != null ? String(next.merchant_price_sar) : '');
      setProviderCost(next.provider_cost_override_usd != null ? String(next.provider_cost_override_usd) : '');
      setLogs(await fetchMasterBundleLogs());
    } catch (e) {
      toast(e instanceof Error ? e.message : 'bundle.social', 'error');
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'success');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : isAr ? 'فشل الطلب' : 'Request failed', 'error');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const status = data?.connection_status || 'untested';
  const connected = status === 'connected';
  const statusLabel = connected
    ? isAr
      ? 'متصل بعد فحص حقيقي'
      : 'Connected after real test'
    : status === 'failed'
      ? isAr
        ? 'فشل الاتصال'
        : 'Connection failed'
      : status === 'disconnected'
        ? isAr
          ? 'مفصول'
          : 'Disconnected'
        : isAr
          ? 'غير متصل'
          : 'Not Connected';

  const field = 'w-full px-3 py-2 rounded-xl border text-xs';
  const fieldStyle = { background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' } as const;

  return (
    <section
      className="mt-6 rounded-2xl border p-4 sm:p-5 space-y-4"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-black flex items-center gap-2">
            <KeyRound className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {isAr ? 'إعدادات التواصل المركزية' : 'Central social settings'}
          </h2>
          <p className="text-xs font-semibold mt-1" style={{ color: 'var(--muted)' }}>
            {isAr
              ? 'مفتاح واحد للمنصة. كل متجر له مساحة معزولة. الخطة المجانية تكفي 3 متاجر.'
              : 'One platform key. Each store stays isolated. The free plan covers 3 stores.'}
          </p>
          <p className="text-[11px] font-semibold mt-1" style={{ color: 'var(--muted)' }} dir="ltr">
            {data?.provider || 'bundle.social'} · {data?.endpoint || 'https://api.bundle.social/api/v1'}
          </p>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[11px] font-black border"
          style={{
            borderColor: connected ? '#10b981' : status === 'failed' ? '#e11d48' : 'var(--border)',
            color: connected ? '#047857' : status === 'failed' ? '#be123c' : 'var(--muted)',
          }}
        >
          {statusLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'مفتاح الواجهة' : 'API key'}</span>
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder={data?.key?.has_key ? data.key.masked : 'pk_live_…'}
            className={field}
            style={fieldStyle}
            dir="ltr"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'خطة الحساب المركزي' : 'Central account plan'}</span>
          <select
            value={data?.plan || 'free'}
            onChange={(e) => void run(() => saveMasterBundlePlan(e.target.value), isAr ? 'تم حفظ الخطة يدوياً' : 'Plan saved manually')}
            className={field}
            style={fieldStyle}
          >
            <option value="free">{isAr ? 'مجاني · 3 متاجر' : 'Free · 3 stores'}</option>
            <option value="pro">{isAr ? 'مدفوع · بعد ترقية الحساب' : 'Paid · after account upgrade'}</option>
            <option value="business">{isAr ? 'أعمال' : 'Business'}</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'البيئة' : 'Environment'}</span>
          <select value={environment} onChange={(e) => setEnvironment(e.target.value)} className={field} style={fieldStyle}>
            <option value="live">{isAr ? 'مباشر' : 'Live'}</option>
            <option value="sandbox">{isAr ? 'تجريبي' : 'Sandbox'}</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'رابط الإشعار' : 'Webhook URL'}</span>
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://"
            className={field}
            style={fieldStyle}
            dir="ltr"
          />
        </label>
        <label className="block space-y-1.5 lg:col-span-2">
          <span className="text-xs font-bold">{isAr ? 'سر الإشعار' : 'Webhook secret'}</span>
          <input
            type="password"
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
            placeholder={data?.webhook_secret?.has_key ? data.webhook_secret.masked : isAr ? 'اختياري' : 'Optional'}
            className={field}
            style={fieldStyle}
            dir="ltr"
          />
        </label>
      </div>

      <p className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
        {isAr
          ? 'حفظ الخطة يدوياً لا يؤكد اشتراك المزود. التأكيد يتم فقط بعد فحص الاتصال الحقيقي.'
          : 'Saving the plan by hand does not confirm the provider subscription. Only a real connection test can confirm it.'}
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || keyInput.trim().length < 12}
          onClick={() =>
            void run(async () => {
              await saveMasterBundleKey(keyInput.trim());
              setKeyInput('');
            }, isAr ? 'تم حفظ المفتاح' : 'Key saved')
          }
          className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-black"
        >
          {isAr ? 'حفظ المفتاح' : 'Save key'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(
              () =>
                saveMasterBundleSettings({
                  environment,
                  webhook_url: webhookUrl.trim(),
                  webhook_secret: webhookSecret.trim() || undefined,
                }).then(() => setWebhookSecret('')),
              isAr ? 'تم حفظ الإعدادات' : 'Settings saved',
            )
          }
          className="px-3 py-2 rounded-xl text-xs font-black border"
          style={{ borderColor: 'var(--border)' }}
        >
          {isAr ? 'حفظ الإعدادات' : 'Save settings'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const res = await testMasterBundle();
              return res;
            }, isAr ? 'تم الاتصال بنجاح' : 'API Connected Successfully')
          }
          className="px-3 py-2 rounded-xl text-xs font-black border inline-flex items-center gap-1.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          {isAr ? 'فحص الاتصال' : 'Test connection'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(
              () => setMasterBundleEnabled(!(data?.enabled !== false)),
              data?.enabled !== false
                ? isAr
                  ? 'تم إيقاف المزود'
                  : 'Provider disabled'
                : isAr
                  ? 'تم تشغيل المزود'
                  : 'Provider enabled',
            )
          }
          className="px-3 py-2 rounded-xl text-xs font-black border"
          style={{ borderColor: 'var(--border)' }}
        >
          {data?.enabled === false ? (isAr ? 'تشغيل المزود' : 'Enable provider') : isAr ? 'إيقاف المزود' : 'Disable provider'}
        </button>
        <button
          type="button"
          disabled={busy || !data?.key?.has_key}
          onClick={() => void run(() => disconnectMasterBundle(), isAr ? 'تم فصل المفتاح' : 'Key disconnected')}
          className="px-3 py-2 rounded-xl text-xs font-black border"
          style={{ borderColor: 'var(--border)' }}
        >
          {isAr ? 'فصل المفتاح' : 'Disconnect key'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'الخطة المجانية' : 'Free plan'}</span>
          <select value={freeEnabled ? '1' : '0'} onChange={(e) => setFreeEnabled(e.target.value === '1')} className={field} style={fieldStyle}>
            <option value="1">{isAr ? 'مفعّلة' : 'Enabled'}</option>
            <option value="0">{isAr ? 'متوقفة' : 'Disabled'}</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'عرض التجربة' : 'Trial display'}</span>
          <select value={trialEnabled ? '1' : '0'} onChange={(e) => setTrialEnabled(e.target.value === '1')} className={field} style={fieldStyle}>
            <option value="0">{isAr ? 'لا تُعرض إلا بعد تأكيد المزود' : 'Show only after provider confirm'}</option>
            <option value="1">{isAr ? 'مسموح عرض تجربة المزود' : 'Allow provider trial display'}</option>
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'مدة التجربة بالأيام' : 'Trial days'}</span>
          <input value={trialDays} onChange={(e) => setTrialDays(e.target.value)} className={field} style={fieldStyle} dir="ltr" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'حد المتاجر المجانية' : 'Free store limit'}</span>
          <input value={freeLimit} onChange={(e) => setFreeLimit(e.target.value)} className={field} style={fieldStyle} dir="ltr" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'رسوم فتح سوق بالدولار' : 'Souq unlock USD'}</span>
          <input value={unlockUsd} onChange={(e) => setUnlockUsd(e.target.value)} className={field} style={fieldStyle} dir="ltr" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold">{isAr ? 'سعر التاجر بالريال' : 'Merchant price SAR'}</span>
          <input value={merchantSar} onChange={(e) => setMerchantSar(e.target.value)} placeholder={isAr ? 'يحدده المدير' : 'Master sets this'} className={field} style={fieldStyle} dir="ltr" />
        </label>
        <label className="block space-y-1.5 lg:col-span-2">
          <span className="text-xs font-bold">{isAr ? 'تكلفة المزود بالدولار' : 'Provider cost USD'}</span>
          <input value={providerCost} onChange={(e) => setProviderCost(e.target.value)} placeholder={isAr ? 'فارغ = السعر الرسمي بعد الفحص' : 'Empty = official price after test'} className={field} style={fieldStyle} dir="ltr" />
        </label>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void run(
            () =>
              saveMasterBundleBilling({
                free_enabled: freeEnabled,
                trial_enabled: trialEnabled,
                trial_duration_days: Number(trialDays) || 14,
                free_team_limit: Number(freeLimit) || 3,
                paid_price_usd: Number(unlockUsd) || 0,
                merchant_price_sar: merchantSar.trim() === '' ? null : Number(merchantSar),
                provider_cost_usd: providerCost.trim() === '' ? null : Number(providerCost),
              }),
            isAr ? 'تم حفظ الفوترة' : 'Billing saved',
          )
        }
        className="unity-btn-primary px-3 py-2 rounded-xl text-xs font-black"
      >
        {isAr ? 'حفظ الفوترة' : 'Save billing'}
      </button>
      <p className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
        {isAr
          ? `الخانات المجانية: ${data?.free_teams_used ?? 0} / ${data?.free_team_limit ?? 3} · رسوم سوق ${data?.merchant_price_sar != null ? `${data.merchant_price_sar} ر.س` : `${data?.paid_price_usd ?? 100} دولار`} · تكلفة المزود ${data?.provider_cost_usd != null ? `${data.provider_cost_usd} دولار` : 'بانتظار الفحص'} · المجاني ليس تجربة.`
          : `Free slots: ${data?.free_teams_used ?? 0} / ${data?.free_team_limit ?? 3} · Souq fee ${data?.merchant_price_sar != null ? `${data.merchant_price_sar} SAR` : `$${data?.paid_price_usd ?? 100}`} · provider cost ${data?.provider_cost_usd != null ? `$${data.provider_cost_usd}` : 'waiting for test'} · Free is not a trial.`}
      </p>
      <p className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
        {isAr
          ? `حالة الخطة: ${data?.plan_state || 'غير مؤكد'} · التجربة ${data?.trial_active ? `نشطة · متبقي ${data.trial_remaining_days ?? '—'} يوم` : 'غير نشطة'} · الكتالوج الرسمي: مجاني 0 · احترافي 100 · أعمال 400 دولار.`
          : `Plan state: ${data?.plan_state || 'unconfirmed'} · trial ${data?.trial_active ? `active · ${data.trial_remaining_days ?? '—'} days left` : 'not active'} · official catalog: Free $0 · Pro $100 · Business $400.`}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
        <p>{isAr ? 'المزود' : 'Provider plan'}: {data?.provider_plan || (isAr ? 'بانتظار الفحص' : 'Waiting for test')}</p>
        <p>{isAr ? 'حالة الاشتراك' : 'Subscription'}: {data?.subscription_status || (isAr ? 'غير مؤكد' : 'Unconfirmed')}</p>
        <p>{isAr ? 'المؤسسة' : 'Organization'}: {data?.organization_name || data?.organization_id || '—'}</p>
        <p>{isAr ? 'آخر نجاح' : 'Last success'}: {data?.last_success_at || '—'}</p>
        <p>{isAr ? 'آخر فشل' : 'Last failure'}: {data?.last_fail_at || '—'}</p>
        <p>
          {isAr ? 'الاستجابة' : 'Response'}: {data?.last_http_status ?? '—'} · {data?.last_latency_ms ?? '—'}
          {data?.last_latency_ms != null ? (isAr ? ' مللي ثانية' : ' ms') : ''}
        </p>
        {data?.trial_ends_at ? (
          <p>
            {isAr ? 'التجربة حتى' : 'Trial ends'}: {data.trial_ends_at}
          </p>
        ) : null}
        <p>
          {isAr ? 'حالة التشغيل' : 'Runtime'}: {data?.enabled === false ? (isAr ? 'متوقف' : 'Disabled') : isAr ? 'يعمل' : 'Enabled'}
        </p>
      </div>
      {data?.last_error ? <p className="text-xs font-bold text-rose-600">{data.last_error}</p> : null}

      <div className="space-y-2">
        <h3 className="text-sm font-black">{isAr ? 'سجل الواجهة' : 'API log'}</h3>
        {logs.length === 0 ? (
          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد سجلات بعد.' : 'No log rows yet.'}
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-auto">
            {logs.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px]"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="font-black">{row.action}</span>
                <span style={{ color: 'var(--muted)' }}>
                  {Number(row.ok) === 1 || row.ok === true ? (isAr ? 'نجاح' : 'OK') : isAr ? 'فشل' : 'Fail'}
                  {row.http_status != null ? ` · ${row.http_status}` : ''}
                  {row.latency_ms != null ? ` · ${row.latency_ms}${isAr ? ' مللي ثانية' : ' ms'}` : ''}
                  {row.created_at ? ` · ${row.created_at}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-black">{isAr ? 'وصول المتاجر' : 'Store access'}</h3>
        {(data?.teams || []).length === 0 ? (
          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد مساحات متاجر بعد.' : 'No store workspaces yet.'}
          </p>
        ) : (
          (data?.teams || []).map((team) => (
            <div
              key={team.store_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <div className="font-black truncate">{team.store_id}</div>
                <div style={{ color: 'var(--muted)' }}>
                  {team.slot_type} · {team.access_status || 'active'}
                  {team.commercial_manual === 'paid' ? (isAr ? ' · تفعيل يدوي' : ' · manual paid') : ''}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="px-2.5 py-1.5 rounded-lg text-[11px] font-black border" style={{ borderColor: 'var(--border)' }} onClick={() => void run(() => setMasterBundleStoreAccess(team.store_id, 'activate'), isAr ? 'تم التفعيل اليدوي' : 'Manually activated')}>
                  {isAr ? 'تفعيل تجاري' : 'Activate'}
                </button>
                {team.access_status === 'suspended' ? (
                  <button type="button" className="unity-btn-primary px-2.5 py-1.5 rounded-lg text-[11px] font-black" onClick={() => void run(() => setMasterBundleStoreAccess(team.store_id, 'reactivate'), isAr ? 'أعيد التفعيل' : 'Reactivated')}>
                    {isAr ? 'إعادة تفعيل' : 'Reactivate'}
                  </button>
                ) : (
                  <button type="button" className="px-2.5 py-1.5 rounded-lg text-[11px] font-black border" style={{ borderColor: 'var(--border)' }} onClick={() => void run(() => setMasterBundleStoreAccess(team.store_id, 'suspend'), isAr ? 'تم الإيقاف' : 'Suspended')}>
                    {isAr ? 'إيقاف' : 'Suspend'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-black flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          {isAr ? 'مدفوعات فتح المتاجر' : 'Store unlock payments'}
        </h3>
        {(data?.payments || []).length === 0 ? (
          <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد مدفوعات.' : 'No payments yet.'}
          </p>
        ) : (
          <div className="space-y-2">
            {(data?.payments || []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="font-black truncate">{p.store_id}</div>
                  <div style={{ color: 'var(--muted)' }}>
                    ${p.amount_usd} · {p.transaction_ref} · {p.status === 'pending' ? (isAr ? 'بانتظار الموافقة' : 'Waiting for approval') : p.status === 'approved' ? (isAr ? 'موافق عليه' : 'Approved') : p.status === 'rejected' ? (isAr ? 'مرفوض' : 'Rejected') : p.status}
                  </div>
                </div>
                {p.status === 'pending' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="unity-btn-primary px-2.5 py-1.5 rounded-lg text-[11px] font-black"
                      onClick={() => void run(() => reviewMasterBundlePayment(p.id, 'approve'), isAr ? 'تمت الموافقة' : 'Approved')}
                    >
                      {isAr ? 'موافقة' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-black border"
                      style={{ borderColor: 'var(--border)' }}
                      onClick={() => void run(() => reviewMasterBundlePayment(p.id, 'reject'), isAr ? 'تم الرفض' : 'Rejected')}
                    >
                      {isAr ? 'رفض' : 'Reject'}
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
