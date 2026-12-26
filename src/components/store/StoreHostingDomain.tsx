import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type { DomainRecord, Store } from '../../types';
import { createDomainApi, fetchDomainsApi, verifyDomainDnsApi } from '../../api/tenantApi';
import { CENTRAL_HOST, MERCHANT_PUBLIC_HOST } from '../../services/domainRoutingService';
import { PageDocsGuideModal } from '../common/PageDocsGuideModal';
import { GlobalModal } from '../common/GlobalModal';

/** Shared Hostinger Premium fee shown on Buy custom domain (matches PortalRegister Premium). */
const CUSTOM_DOMAIN_PRICE_SAR = 49;
const CUSTOM_DOMAIN_TIER: DomainRecord['hostingTier'] = 'Hostinger Shared Premium';

function cleanHost(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./i, '')
    .toLowerCase();
}

function platformDnsTarget(store: Store): string {
  const custom = cleanHost(store.custom_domain);
  const domain = cleanHost(store.domain);
  if (store.id === 'store-1') return custom || domain || 'giftshop-sa.com';
  if (store.id === 'store-coffee') return custom || domain || CENTRAL_HOST;
  const demo = cleanHost(store.demo_domain);
  if (demo) return demo;
  if (store.slug) return `${store.slug}.${MERCHANT_PUBLIC_HOST}`;
  return MERCHANT_PUBLIC_HOST;
}

function liveStorefrontUrl(store: Store): string {
  const host = cleanHost(store.custom_domain) || cleanHost(store.domain) || platformDnsTarget(store);
  return host ? `https://${host}/` : '';
}

function statusLabel(
  isAr: boolean,
  value: string | undefined,
  map: Record<string, { en: string; ar: string }>,
  emptyEn: string,
  emptyAr: string,
): string {
  const key = String(value || '').toLowerCase();
  if (key && map[key]) return isAr ? map[key].ar : map[key].en;
  return isAr ? emptyAr : emptyEn;
}

export const StoreHostingDomain: React.FC = () => {
  const { activeStore, domains, addDomainRequest, addAuditLog, completeDomainPurchaseAfterApproval } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<DomainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [copied, setCopied] = useState(false);
  const [customDomainInput, setCustomDomainInput] = useState(cleanHost(activeStore.custom_domain));
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [buyDomainDraft, setBuyDomainDraft] = useState('');
  const [buyBusy, setBuyBusy] = useState(false);
  const customDomainFormRef = useRef<HTMLDivElement | null>(null);

  const storeRows = useMemo(() => {
    const fromApi = rows.filter((d) => d.storeId === activeStore.id);
    if (fromApi.length) return fromApi;
    return domains.filter((d) => d.storeId === activeStore.id);
  }, [rows, domains, activeStore.id]);

  const pendingBuyRequest = useMemo(() => {
    return (
      domains.find(
        (d) =>
          d.storeId === activeStore.id &&
          d.domainType === 'custom' &&
          (d.deploymentStatus === 'awaiting_master' || d.deploymentStatus === 'approved_for_purchase') &&
          !d.paymentReceived,
      ) || null
    );
  }, [domains, activeStore.id]);

  const primary = storeRows.find((d) => d.domainType === 'custom') || storeRows[0] || null;
  const activeHost =
    cleanHost(activeStore.custom_domain) ||
    cleanHost(activeStore.domain) ||
    cleanHost(primary?.domainName);
  const demoHost = cleanHost(activeStore.demo_domain) || (activeStore.slug ? `${activeStore.slug}.${MERCHANT_PUBLIC_HOST}` : '');
  const liveUrl = liveStorefrontUrl(activeStore);
  const dnsTarget = platformDnsTarget(activeStore);
  const serverIp = String(primary?.serverIp || '').trim();
  const sslStatus = activeStore.ssl_status || primary?.sslStatus;
  const dnsVerified = activeStore.dns_status === 'verified' || Boolean(primary?.dnsVerified);

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await fetchDomainsApi(activeStore.id);
      setRows(list.filter((d) => d.storeId === activeStore.id));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      setLoadError(message || (isAr ? 'تعذّر تحميل بيانات النطاق' : 'Could not load domain records'));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeStore.id, isAr]);

  useEffect(() => {
    void loadDomains();
    setCustomDomainInput(cleanHost(activeStore.custom_domain));
  }, [loadDomains, activeStore.custom_domain]);

  const copyLiveUrl = async () => {
    if (!liveUrl) return;
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopied(true);
      toast(isAr ? 'تم نسخ رابط المتجر' : 'Storefront URL copied', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(isAr ? 'تعذّر النسخ' : 'Copy failed', 'error');
    }
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = cleanHost(customDomainInput);
    if (!next) {
      toast(isAr ? 'أدخل اسم نطاق صالح' : 'Enter a valid domain name', 'error');
      return;
    }
    setSaving(true);
    try {
      await createDomainApi({ domain_name: next, store_id: activeStore.id, is_primary: false }, activeStore.id);
      toast(isAr ? 'تم حفظ النطاق لهذا المتجر' : 'Domain saved for this store', 'success');
      await loadDomains();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      toast(message || (isAr ? 'تعذّر حفظ النطاق' : 'Could not save domain'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyDns = async () => {
    const id = primary?.id;
    if (!id) {
      toast(isAr ? 'لا يوجد نطاق محفوظ للتحقق' : 'No saved domain to verify', 'error');
      return;
    }
    setVerifying(true);
    try {
      const res = await verifyDomainDnsApi(id, activeStore.id);
      toast(
        res.message || (isAr ? 'تم العثور على سجلات النطاق' : 'DNS records found'),
        res.success ? 'success' : 'error',
      );
      await loadDomains();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      toast(message || (isAr ? 'سجلات النطاق غير منشورة بعد' : 'DNS is not published yet'), 'error');
    } finally {
      setVerifying(false);
    }
  };

  const sslText = statusLabel(
    isAr,
    sslStatus,
    {
      active: { en: 'Active', ar: 'مفعّلة' },
      issuing: { en: 'Issuing', ar: 'قيد الإصدار' },
      expired: { en: 'Expired', ar: 'منتهية' },
      pending: { en: 'Pending', ar: 'قيد الانتظار' },
    },
    'Waiting for Data',
    'بانتظار البيانات',
  );
  const dnsText = dnsVerified
    ? isAr
      ? 'تم التحقق'
      : 'Verified'
    : isAr
      ? 'بانتظار البيانات'
      : 'Waiting for Data';
  const deployText = statusLabel(
    isAr,
    activeStore.deployment_status || primary?.deploymentStatus,
    {
      live: { en: 'Live', ar: 'مباشر' },
      deploying: { en: 'Deploying', ar: 'جاري النشر' },
      pending: { en: 'Pending', ar: 'قيد الانتظار' },
      failed: { en: 'Failed', ar: 'فشل' },
    },
    'Waiting for Data',
    'بانتظار البيانات',
  );

  return (
    <div
      className="u-page p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto w-full min-w-0"
      style={{ color: 'var(--text)', fontFamily: 'var(--font-ui)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'نطاق هذا المتجر، حالة الاستضافة، شهادة الأمان، وسجلات الربط. البيانات لهذا المتجر فقط.'
            : 'This store’s domain, hosting status, security certificate, and DNS records. Data is isolated to this store.'}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {isAr ? 'دليل الاستخدام' : 'How to use'}
          </button>
          {liveUrl ? (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              style={{ background: 'var(--portal-cta)' }}
            >
              <ExternalLink className="w-4 h-4" />
              <span>{isAr ? 'فتح المتجر' : 'Open storefront'}</span>
            </a>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isAr ? 'النطاق النشط' : 'Active domain', value: activeHost || (isAr ? 'بانتظار البيانات' : 'Waiting for Data') },
          { label: isAr ? 'شهادة الأمان' : 'Security certificate', value: sslText },
          { label: isAr ? 'سجلات النطاق' : 'DNS records', value: dnsText },
          { label: isAr ? 'حالة النشر' : 'Deployment', value: deployText },
        ].map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-2xl border min-w-0"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <span className="text-[10px] font-bold uppercase tracking-wide block" style={{ color: 'var(--muted)' }}>
              {card.label}
            </span>
            <span className="text-sm font-black mt-1 block truncate">{card.value}</span>
          </div>
        ))}
      </div>

      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="text-base font-bold">{isAr ? 'معلومات النطاق' : 'Domain information'}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <InfoRow label={isAr ? 'النطاق العام' : 'Public domain'} value={cleanHost(activeStore.domain)} isAr={isAr} />
          <InfoRow label={isAr ? 'النطاق المخصص' : 'Custom domain'} value={cleanHost(activeStore.custom_domain)} isAr={isAr} />
          <InfoRow label={isAr ? 'النطاق التجريبي / الفرعي' : 'Demo / subdomain'} value={demoHost} isAr={isAr} />
          <InfoRow
            label={isAr ? 'رابط المتجر' : 'Storefront URL'}
            value={liveUrl.replace(/\/$/, '')}
            isAr={isAr}
          />
        </div>
        {liveUrl ? (
          <button
            type="button"
            onClick={() => void copyLiveUrl()}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الرابط' : 'Copy URL'}</span>
          </button>
        ) : null}
      </div>

      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2 className="text-base font-bold">{isAr ? 'الاستضافة' : 'Hosting'}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={buyBusy || pendingBuyRequest?.deploymentStatus === 'awaiting_master'}
            onClick={() => {
              if (pendingBuyRequest?.deploymentStatus === 'approved_for_purchase') {
                setBuyBusy(true);
                const ok = completeDomainPurchaseAfterApproval(pendingBuyRequest.id);
                if (ok) {
                  addAuditLog({
                    userId: 'usr-client',
                    userName: 'Store Admin',
                    storeId: activeStore.id,
                    action: 'BUY_CUSTOM_DOMAIN_AFTER_MASTER',
                    affectedResource: `Custom Domain (${pendingBuyRequest.domainName})`,
                    status: 'success',
                    details: `Merchant completed buy after Master approval · SAR ${CUSTOM_DOMAIN_PRICE_SAR}/mo · Master fulfill DNS/deploy next`,
                  });
                  toast(
                    isAr
                      ? 'تم تسجيل الشراء بعد موافقة الماستر. سيكمل الماستر الربط والنشر.'
                      : 'Purchase recorded after Master approval. Master will complete bind and deploy.',
                    'success',
                  );
                } else {
                  toast(
                    isAr
                      ? 'الشراء غير متاح قبل موافقة مدير المنصة.'
                      : 'Purchase is not available before Master Admin approval.',
                    'error',
                  );
                }
                setBuyBusy(false);
                return;
              }
              setBuyDomainDraft(cleanHost(customDomainInput) || '');
              setBuyModalOpen(true);
            }}
            className="unity-btn-primary text-start px-4 py-3.5 rounded-xl cursor-pointer flex flex-col gap-1 min-h-[72px] disabled:opacity-60"
          >
            <span className="text-sm font-bold">
              {pendingBuyRequest?.deploymentStatus === 'awaiting_master'
                ? isAr
                  ? 'بانتظار موافقة الماستر'
                  : 'Awaiting Master approval'
                : pendingBuyRequest?.deploymentStatus === 'approved_for_purchase'
                  ? isAr
                    ? 'إتمام الشراء الآن'
                    : 'Complete purchase now'
                  : isAr
                    ? 'شراء نطاق مخصص'
                    : 'Buy custom domain'}
            </span>
            <span className="text-[11px] font-semibold opacity-90">
              {pendingBuyRequest?.deploymentStatus === 'awaiting_master'
                ? isAr
                  ? 'لا يمكن الشراء قبل الموافقة'
                  : 'Buy locked until Master approves'
                : isAr
                  ? `${CUSTOM_DOMAIN_PRICE_SAR} ر.س / شهر`
                  : `SAR ${CUSTOM_DOMAIN_PRICE_SAR}/mo`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (demoHost) {
                toast(
                  isAr
                    ? `النطاق الفرعي مجاني لهذا المتجر: ${demoHost}`
                    : `Free subdomain for this store: ${demoHost}`,
                  'success',
                );
              } else {
                toast(
                  isAr ? 'لا يوجد نطاق فرعي محفوظ لهذا المتجر' : 'No subdomain saved for this store',
                  'error',
                );
              }
            }}
            className="text-start px-4 py-3.5 rounded-xl border cursor-pointer flex flex-col gap-1 min-h-[72px]"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          >
            <span className="text-sm font-bold">
              {isAr ? 'نطاق فرعي مجاني' : 'Subdomain for free'}
            </span>
            <span className="text-[11px] font-semibold text-emerald-600">
              {isAr ? '٠ ر.س · مجاني' : 'SAR 0 · Free'}
            </span>
          </button>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'شراء النطاق المخصص يتطلب موافقة مدير المنصة أولاً، ثم يمكنك إتمام الشراء.'
            : 'Buying a custom domain requires Master Admin approval first, then you can complete the purchase.'}
        </p>
      </div>

      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-bold">{isAr ? 'نطاقات هذا المتجر' : 'Domains for this store'}</h2>
          </div>
          <button
            type="button"
            onClick={() => void loadDomains()}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
        {loading ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {isAr ? 'جاري التحميل…' : 'Loading…'}
          </p>
        ) : loadError ? (
          <p className="text-xs text-rose-600">{loadError}</p>
        ) : storeRows.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد سجلات نطاق' : 'No records found'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                  <th className="py-2 px-2 text-start">{isAr ? 'النطاق' : 'Domain'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'شهادة الأمان' : 'Certificate'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'حالة السجلات' : 'DNS status'}</th>
                  <th className="py-2 px-2 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {storeRows.map((row) => (
                  <tr key={row.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-2 px-2 font-mono">{row.domainName || '—'}</td>
                    <td className="py-2 px-2">
                      {statusLabel(
                        isAr,
                        row.sslStatus,
                        {
                          active: { en: 'Active', ar: 'مفعّلة' },
                          issuing: { en: 'Issuing', ar: 'قيد الإصدار' },
                          expired: { en: 'Expired', ar: 'منتهية' },
                          pending: { en: 'Pending', ar: 'قيد الانتظار' },
                        },
                        'Pending',
                        'قيد الانتظار',
                      )}
                    </td>
                    <td className="py-2 px-2">
                      {row.dnsVerified ? (isAr ? 'تم التحقق' : 'Verified') : isAr ? 'بانتظار البيانات' : 'Waiting for Data'}
                    </td>
                    <td className="py-2 px-2">
                      {statusLabel(
                        isAr,
                        row.status,
                        {
                          active: { en: 'Active', ar: 'نشط' },
                          live: { en: 'Live', ar: 'مباشر' },
                          pending_payment: { en: 'Payment pending', ar: 'بانتظار الدفع' },
                          dns_propagation: { en: 'DNS pending', ar: 'السجلات قيد الانتظار' },
                          suspended: { en: 'Suspended', ar: 'موقوف' },
                          pending: { en: 'Pending', ar: 'قيد الانتظار' },
                        },
                        'Pending',
                        'قيد الانتظار',
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        ref={customDomainFormRef}
        className="p-5 rounded-2xl border space-y-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <h2 className="text-base font-bold">{isAr ? 'ربط نطاق مخصص' : 'Connect a custom domain'}</h2>
        <form onSubmit={(e) => void handleSaveDomain(e)} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customDomainInput}
            onChange={(e) => setCustomDomainInput(e.target.value)}
            placeholder={isAr ? 'مثال: mystore.sa' : 'e.g. mystore.sa'}
            className="flex-1 px-3 py-2 text-xs rounded-xl border font-mono"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            style={{ background: 'var(--portal-cta)' }}
          >
            {saving ? (isAr ? 'جاري الحفظ…' : 'Saving…') : isAr ? 'حفظ النطاق' : 'Save domain'}
          </button>
          <button
            type="button"
            onClick={() => void handleVerifyDns()}
            disabled={verifying}
            className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            style={{ borderColor: 'var(--border)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
            <span>{verifying ? (isAr ? 'جاري الفحص…' : 'Checking…') : isAr ? 'فحص السجلات' : 'Check DNS'}</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                <th className="py-2 px-2 text-start">{isAr ? 'النوع' : 'Type'}</th>
                <th className="py-2 px-2 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                <th className="py-2 px-2 text-start">{isAr ? 'القيمة' : 'Value'}</th>
                <th className="py-2 px-2 text-start">{isAr ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                <td className="py-2 px-2">CNAME</td>
                <td className="py-2 px-2">www</td>
                <td className="py-2 px-2">{dnsTarget}</td>
                <td className="py-2 px-2">{dnsText}</td>
              </tr>
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                <td className="py-2 px-2">A</td>
                <td className="py-2 px-2">@</td>
                <td className="py-2 px-2">{serverIp || (isAr ? 'بانتظار البيانات' : 'Waiting for Data')}</td>
                <td className="py-2 px-2">{dnsText}</td>
              </tr>
              <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                <td className="py-2 px-2">CNAME</td>
                <td className="py-2 px-2">{isAr ? 'النطاق الفرعي' : 'www'}</td>
                <td className="py-2 px-2">{dnsTarget}</td>
                <td className="py-2 px-2">{isAr ? 'بروكسي مفعّل' : 'Proxy ON'}</td>
              </tr>
              <tr>
                <td className="py-2 px-2">NS</td>
                <td className="py-2 px-2">{isAr ? 'كلاودفلير' : 'Cloudflare'}</td>
                <td className="py-2 px-2">
                  {isAr
                    ? 'أسماء الخوادم من لوحة كلاودفلير — لا تُخترع هنا'
                    : 'Copy nameservers from the Cloudflare dashboard — none invented here'}
                </td>
                <td className="py-2 px-2">{dnsText}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? `الاستضافة على هوستنجر Cloud. النطاق الفرعي الافتراضي ${demoHost || `{slug}.${MERCHANT_PUBLIC_HOST}`}. يمكن شراء نطاق مخصص أو ربط نطاق تملكه عبر DNS هوستنجر أو كلاودفلير.`
            : `Hosting stays on Hostinger Cloud. Default subdomain is ${demoHost || `{slug}.${MERCHANT_PUBLIC_HOST}`}. Buy a custom domain or connect one you already own via Hostinger or Cloudflare DNS.`}
        </p>
        <p className="text-[11px] inline-flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
          <Lock className="w-3.5 h-3.5" />
          <span>
            {isAr
              ? 'شهادة الأمان تُعرض كما هي محفوظة لهذا المتجر. لا تُعلَّم مفعّلة دون سجل حقيقي.'
              : 'Certificate status is shown from this store’s saved record. It is marked active only when that record says so.'}
          </span>
        </p>
      </div>

      <GlobalModal
        isOpen={buyModalOpen}
        onClose={() => {
          if (buyBusy) return;
          setBuyModalOpen(false);
        }}
        aria-label={isAr ? 'طلب شراء نطاق مخصص' : 'Request custom domain purchase'}
        contentClassName="w-full max-w-md mx-4"
      >
        <div
          className="rounded-2xl border shadow-xl overflow-hidden"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <div
            className="unity-modal-header px-5 py-4 border-b"
            style={{
              borderColor: 'transparent',
              background: 'var(--modal-header, #1d8b94)',
              color: 'var(--modal-header-fg, #fff)',
            }}
          >
            <h3 className="text-sm font-black text-white">
              {isAr ? 'طلب شراء نطاق مخصص' : 'Request custom domain purchase'}
            </h3>
            <p className="text-[11px] text-white/90 mt-1">
              {isAr
                ? 'يُرسل الطلب إلى مدير المنصة للموافقة. بعد الموافقة يمكنك إتمام الشراء.'
                : 'Request goes to Master Admin for approval. After approval you can complete the purchase.'}
            </p>
          </div>
          <form
            className="p-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const next = cleanHost(buyDomainDraft);
              if (!next) {
                toast(isAr ? 'أدخل اسم نطاق صالح' : 'Enter a valid domain name', 'error');
                return;
              }
              if (pendingBuyRequest?.deploymentStatus === 'awaiting_master') {
                toast(
                  isAr ? 'لديك طلباً بانتظار موافقة الماستر' : 'You already have a request awaiting Master approval',
                  'info',
                );
                return;
              }
              setBuyBusy(true);
              addDomainRequest(activeStore.id, next, CUSTOM_DOMAIN_TIER);
              addAuditLog({
                userId: 'usr-client',
                userName: 'Store Admin',
                storeId: activeStore.id,
                action: 'REQUEST_CUSTOM_DOMAIN_MASTER_APPROVAL',
                affectedResource: `Custom Domain (${next})`,
                status: 'success',
                details: `Merchant requested custom domain · SAR ${CUSTOM_DOMAIN_PRICE_SAR}/mo · awaiting Master Admin approval before buy`,
              });
              toast(
                isAr
                  ? 'تم إرسال الطلب إلى مدير المنصة. الشراء يُفتح بعد الموافقة.'
                  : 'Request sent to Master Admin. Purchase unlocks after approval.',
                'success',
              );
              setBuyBusy(false);
              setBuyModalOpen(false);
              setBuyDomainDraft('');
            }}
          >
            <label className="block space-y-1.5">
              <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                {isAr ? 'اسم النطاق' : 'Domain name'}
              </span>
              <input
                type="text"
                value={buyDomainDraft}
                onChange={(e) => setBuyDomainDraft(e.target.value)}
                placeholder={isAr ? 'مثال: mystore.sa' : 'e.g. mystore.sa'}
                className="w-full px-3 py-2 text-xs rounded-xl border font-mono"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
                dir="ltr"
                autoFocus
              />
            </label>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {isAr
                ? `السعر بعد الموافقة: ${CUSTOM_DOMAIN_PRICE_SAR} ر.س / شهر`
                : `Price after approval: SAR ${CUSTOM_DOMAIN_PRICE_SAR}/mo`}
            </p>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                disabled={buyBusy}
                onClick={() => setBuyModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-60"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={buyBusy}
                className="unity-btn-primary px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isAr ? 'إرسال للموافقة' : 'Send for approval'}
              </button>
            </div>
          </form>
        </div>
      </GlobalModal>

      <PageDocsGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} pageId="hosting" />
    </div>
  );
};

function InfoRow({ label, value, isAr }: { label: string; value?: string; isAr: boolean }) {
  const empty = isAr ? 'بانتظار البيانات' : 'Waiting for Data';
  return (
    <div className="p-3 rounded-xl border min-w-0" style={{ borderColor: 'var(--border)' }}>
      <span className="text-[10px] block" style={{ color: 'var(--muted)' }}>
        {label}
      </span>
      <span className="font-bold text-xs mt-0.5 block truncate">{value?.trim() ? value : empty}</span>
    </div>
  );
}
