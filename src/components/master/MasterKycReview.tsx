import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  Clock,
  AlertTriangle,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { AdminPageHeader, AdminPageShell } from '../common/AdminPageHeader';
import { KycDocPlaceholder, KycDocPreviewImg } from '../common/KycDocPlaceholder';
import { MasterLuxePanel, MasterMetaLine, MasterTabPills } from './MasterUiKit';
import { MasterStoreScopeFilter } from './MasterStoreScopeFilter';
import { GlobalModal } from '../common/GlobalModal';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { fetchMasterKycQueue, patchMasterKyc } from '../../api/tenantApi';
import { docsForBusinessType, type KycBusinessType, type KycDocKey } from '../../services/kycRequirements';

type StatusFilter = 'all' | 'pending' | 'under_review' | 'approved' | 'rejected' | 'needs_resubmit' | 'draft';

const statusLabel = (status: string, isAr: boolean) => {
  switch (status) {
    case 'approved':
      return isAr ? 'معتمد' : 'Approved';
    case 'pending':
      return isAr ? 'بانتظار المراجعة' : 'Pending';
    case 'under_review':
      return isAr ? 'قيد المراجعة' : 'Under review';
    case 'rejected':
      return isAr ? 'مرفوض' : 'Rejected';
    case 'needs_resubmit':
      return isAr ? 'إعادة إرسال' : 'Resubmit';
    case 'draft':
      return isAr ? 'مسودة' : 'Draft';
    default:
      return status || '—';
  }
};

const statusColor = (status: string) => {
  switch (status) {
    case 'approved':
      return '#059669';
    case 'pending':
    case 'under_review':
      return '#d97706';
    case 'rejected':
      return '#e11d48';
    case 'needs_resubmit':
      return '#ea580c';
    default:
      return 'var(--muted)';
  }
};

export const MasterKycReview: React.FC = () => {
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';

  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [storeScope, setStoreScope] = useState('all');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchMasterKycQueue(
        statusFilter === 'all' ? undefined : { status: statusFilter },
      );
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setRows([]);
      toast(isAr ? 'تعذر تحميل طلبات التحقق' : 'Could not load KYC queue', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, isAr, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (storeScope !== 'all' && String(r.store_id || '') !== storeScope) return false;
      if (!needle) return true;
      const hay = `${r.store_id} ${r.owner_name} ${r.owner_email} ${r.legal_name_ar} ${r.legal_name_en} ${r.cr_number} ${r.status}`
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [rows, q, storeScope]);

  const pendingCount = useMemo(
    () => rows.filter((r) => String(r.status) === 'pending' || String(r.status) === 'under_review').length,
    [rows],
  );

  const review = async (status: 'approved' | 'rejected' | 'needs_resubmit' | 'under_review') => {
    if (!selected?.id && !selected?.store_id) return;
    if ((status === 'rejected' || status === 'needs_resubmit') && !reason.trim()) {
      toast(isAr ? 'سبب الرفض / إعادة الإرسال مطلوب' : 'Reason required for reject / resubmit', 'error');
      return;
    }
    setBusy(true);
    try {
      await patchMasterKyc(String(selected.id || selected.store_id), {
        status,
        reason: reason.trim(),
      });
      toast(isAr ? 'تم تحديث حالة التحقق' : 'KYC status updated', 'success');
      setSelected(null);
      setReason('');
      await load();
    } catch {
      toast(isAr ? 'فشل التحديث' : 'Update failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const docsMap = (row: Record<string, unknown>) => {
    const docs = (row.documents as Record<string, { url?: string; name?: string }>) || {};
    const type = (String(row.business_type || 'establishment') as KycBusinessType) || 'establishment';
    return docsForBusinessType(type).map((spec) => ({
      ...spec,
      uploaded: docs[spec.key as KycDocKey],
    }));
  };

  return (
    <AdminPageShell>
      <AdminPageHeader
        title={isAr ? 'التحقق من التجار (KYC)' : 'Merchant KYC Review'}
        subtitle={
          isAr
            ? 'مراجعة مستندات السجل والهوية والآيبان وفق أنظمة المملكة — اعتماد أو رفض'
            : 'Review CR, ID, IBAN packs under KSA rules — approve or reject'
        }
        badge={
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full"
            style={{
              color: '#d97706',
              background: 'color-mix(in srgb, #d97706 14%, transparent)',
            }}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden />
            {isAr ? `${pendingCount} بانتظار` : `${pendingCount} awaiting`}
          </span>
        }
        actions={
          <button
            type="button"
            className="unity-btn-ghost text-sm inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border"
            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
        }
      />

      <MasterTabPills
        className="mt-1"
        active={statusFilter}
        onChange={(id) => setStatusFilter(id as StatusFilter)}
        tabs={[
          { id: 'pending', label: isAr ? 'بانتظار' : 'Pending' },
          { id: 'under_review', label: isAr ? 'قيد المراجعة' : 'Under review' },
          { id: 'approved', label: isAr ? 'معتمد' : 'Approved' },
          { id: 'rejected', label: isAr ? 'مرفوض' : 'Rejected' },
          { id: 'needs_resubmit', label: isAr ? 'إعادة إرسال' : 'Resubmit' },
          { id: 'all', label: isAr ? 'الكل' : 'All' },
        ]}
      />

      <div className="mt-3 flex flex-col sm:flex-row sm:items-end gap-3">
        <MasterStoreScopeFilter
          value={storeScope}
          onChange={setStoreScope}
          showStatusChips={false}
        />
        <div className="relative w-full max-w-full sm:max-w-md flex-1">
          <Search
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
            style={{ [isAr ? 'right' : 'left']: 12, color: 'var(--muted)' }}
            aria-hidden
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full rounded-xl border text-sm py-2.5 bg-transparent"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text)',
              paddingInlineStart: 36,
              paddingInlineEnd: 12,
            }}
            placeholder={isAr ? 'بحث بالاسم / السجل / المتجر…' : 'Search name / CR / store…'}
          />
        </div>
      </div>

      <MasterLuxePanel className="mt-4 overflow-x-auto" padding="none">
        {loading ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--muted)' }}>
            {isAr ? 'جارٍ التحميل…' : 'Loading…'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد سجلات' : 'No records found'}
          </div>
        ) : (
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr style={{ color: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                <th className="text-start p-3 font-semibold">{isAr ? 'التاجر' : 'Merchant'}</th>
                <th className="text-start p-3 font-semibold">{isAr ? 'الكيان' : 'Entity'}</th>
                <th className="text-start p-3 font-semibold hidden md:table-cell">
                  {isAr ? 'السجل' : 'CR'}
                </th>
                <th className="text-start p-3 font-semibold">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="text-start p-3 font-semibold">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const st = String(row.status || 'draft');
                const color = statusColor(st);
                return (
                  <tr key={String(row.id)} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className="p-3">
                      <div className="font-semibold" style={{ color: 'var(--text)' }}>
                        {String(row.owner_name || row.legal_name_ar || row.legal_name_en || '—')}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {String(row.owner_email || '')} · {String(row.store_id || '—')}
                      </div>
                    </td>
                    <td className="p-3 text-xs" style={{ color: 'var(--muted)' }}>
                      {String(row.business_type || '—')}
                      <div className="mt-0.5 truncate max-w-[180px]">
                        {String(row.legal_name_ar || row.legal_name_en || '')}
                      </div>
                    </td>
                    <td className="p-3 text-xs font-mono hidden md:table-cell" style={{ color: 'var(--muted)' }}>
                      {String(row.cr_number || '—')}
                    </td>
                    <td className="p-3">
                      <span
                        className="inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          color,
                          background: `color-mix(in srgb, ${color} 14%, transparent)`,
                        }}
                      >
                        {statusLabel(st, isAr)}
                      </span>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        className="text-xs font-bold inline-flex items-center gap-1"
                        style={{ color: 'var(--accent)' }}
                        onClick={() => {
                          setSelected(row);
                          setReason(String(row.review_reason || ''));
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden />
                        {isAr ? 'مراجعة' : 'Review'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </MasterLuxePanel>

      <MasterMetaLine>
        {isAr
          ? 'المصدر: طلبات التحقق الحقيقية (store_kyc_submissions) · عزل store_id'
          : 'Source: real KYC submissions (store_kyc_submissions) · store_id isolated'}
      </MasterMetaLine>

      <GlobalModal
        isOpen={Boolean(selected)}
        onClose={() => {
          if (!busy) setSelected(null);
        }}
        dir={isAr ? 'rtl' : 'ltr'}
        aria-label={isAr ? 'مراجعة مستندات التحقق' : 'Review KYC documents'}
        contentClassName="w-full max-w-3xl mx-2 sm:mx-4"
      >
        {selected ? (
          <div
            className="w-full rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[min(92dvh,900px)]"
            style={{ background: 'var(--surface)', color: 'var(--text)' }}
          >
            <div
              className="flex items-start justify-between gap-3 px-5 py-4 shrink-0"
              style={{ background: 'var(--portal-cta)', color: '#fff' }}
            >
              <div className="min-w-0">
                <div className="font-extrabold text-base inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" aria-hidden />
                  {isAr ? 'مراجعة مستندات التحقق' : 'Review KYC documents'}
                </div>
                <div className="text-xs opacity-90 mt-0.5 truncate">
                  {String(selected.store_id || '')} · {String(selected.owner_email || '')}
                </div>
              </div>
              <button
                type="button"
                className="text-white/90 hover:text-white text-sm font-bold"
                onClick={() => {
                  if (!busy) setSelected(null);
                }}
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {(
                  [
                    [isAr ? 'المتجر' : 'Store', String(selected.store_id || '—')],
                    [isAr ? 'النوع' : 'Type', String(selected.business_type || '—')],
                    [
                      isAr ? 'الاسم النظامي' : 'Legal name',
                      String(selected.legal_name_ar || selected.legal_name_en || '—'),
                    ],
                    [isAr ? 'السجل التجاري' : 'CR', String(selected.cr_number || '—')],
                    [
                      isAr ? 'رقم شهادة التوثيق' : 'Auth certificate No.',
                      String(selected.eauth_certificate_number || '—'),
                    ],
                    [
                      isAr ? 'الرقم المعرف' : 'Entity ID',
                      String(selected.entity_identifier || '—'),
                    ],
                    [isAr ? 'الضريبة' : 'VAT', String(selected.vat_number || '—')],
                    [isAr ? 'الهوية' : 'National ID', String(selected.national_id || '—')],
                    [isAr ? 'المالك' : 'Owner', String(selected.owner_name || '—')],
                    [isAr ? 'الجوال' : 'Phone', String(selected.owner_phone || '—')],
                    [isAr ? 'البريد' : 'Email', String(selected.owner_email || '—')],
                    [isAr ? 'المدينة' : 'City', String(selected.city || '—')],
                    [isAr ? 'الآيبان' : 'IBAN', String(selected.iban || '—')],
                    [isAr ? 'البنك' : 'Bank', String(selected.bank_name || '—')],
                  ] as Array<[string, string]>
                ).map(([label, value]) => (
                  <div key={label} className="rounded-xl border p-3" style={{ borderColor: 'var(--border)' }}>
                    <div className="text-[11px] font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                      {label}
                    </div>
                    <div className="font-medium break-all" style={{ color: 'var(--text)' }}>
                      {value}
                    </div>
                  </div>
                ))}
              </div>

              {selected.attestation_original || selected.attestation_no_duplicate ? (
                <div
                  className="rounded-xl border px-3 py-2 text-xs flex flex-wrap gap-3"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  {selected.attestation_original ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#059669' }} aria-hidden />
                      {isAr ? 'أقرّ بالأصالة' : 'Originality attested'}
                    </span>
                  ) : null}
                  {selected.attestation_no_duplicate ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#059669' }} aria-hidden />
                      {isAr ? 'أقرّ بعدم التكرار' : 'No-duplicate attested'}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div>
                <h3 className="text-sm font-extrabold mb-2" style={{ color: 'var(--text)' }}>
                  {isAr ? 'المستندات المرفوعة' : 'Uploaded documents'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {docsMap(selected).map((doc) => {
                    const url = doc.uploaded?.url || '';
                    const docTitle = isAr ? doc.labelAr : doc.labelEn;
                    return (
                      <div
                        key={doc.key}
                        className="rounded-xl border overflow-hidden"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div
                          className="aspect-[16/10] relative"
                          style={{ background: 'color-mix(in srgb, var(--muted) 10%, transparent)' }}
                        >
                          {url ? (
                            url.toLowerCase().includes('.pdf') ||
                            doc.uploaded?.name?.toLowerCase().endsWith('.pdf') ? (
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                                <FileText className="w-8 h-8" style={{ color: 'var(--accent)' }} aria-hidden />
                                <span className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                                  PDF
                                </span>
                              </div>
                            ) : (
                              <KycDocPreviewImg
                                src={url}
                                alt={docTitle}
                                className="absolute inset-0 w-full h-full object-cover"
                                fallbackTitle={isAr ? 'المعاينة غير متاحة' : 'Preview unavailable'}
                              />
                            )
                          ) : (
                            <KycDocPlaceholder title={docTitle} />
                          )}
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate" style={{ color: 'var(--text)' }}>
                              {isAr ? doc.labelAr : doc.labelEn}
                            </div>
                            <div className="text-[10px]" style={{ color: url ? '#059669' : '#e11d48' }}>
                              {url
                                ? isAr
                                  ? 'مرفوع'
                                  : 'Uploaded'
                                : doc.required
                                  ? isAr
                                    ? 'ناقص'
                                    : 'Missing'
                                  : isAr
                                    ? 'غير مرفوع'
                                    : 'Not uploaded'}
                            </div>
                          </div>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 text-xs font-bold inline-flex items-center gap-1"
                              style={{ color: 'var(--accent)' }}
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                              {isAr ? 'فتح' : 'Open'}
                            </a>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'سبب الرفض / طلب إعادة الإرسال' : 'Reject / resubmit reason'}
                </span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border text-sm px-3 py-2.5 min-h-[80px] bg-transparent"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  placeholder={
                    isAr
                      ? 'مثال: السجل منتهي · الآيبان باسم شخصي · صورة غير واضحة'
                      : 'e.g. CR expired · personal IBAN · unreadable scan'
                  }
                />
              </label>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  className="unity-btn-primary text-sm inline-flex items-center gap-1.5"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={() => void review('approved')}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden />
                  {isAr ? 'اعتماد' : 'Approve'}
                </button>
                <button
                  type="button"
                  className="text-sm font-bold inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border"
                  style={{ borderColor: 'var(--border)', color: '#d97706' }}
                  disabled={busy}
                  onClick={() => void review('under_review')}
                >
                  <Clock className="w-4 h-4" aria-hidden />
                  {isAr ? 'وضع قيد المراجعة' : 'Mark under review'}
                </button>
                <button
                  type="button"
                  className="text-sm font-bold inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border"
                  style={{
                    borderColor: 'color-mix(in srgb, #ea580c 40%, var(--border))',
                    color: '#ea580c',
                  }}
                  disabled={busy}
                  onClick={() => void review('needs_resubmit')}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden />
                  {isAr ? 'طلب إعادة إرسال' : 'Request resubmit'}
                </button>
                <button
                  type="button"
                  className="text-sm font-bold inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border"
                  style={{
                    borderColor: 'color-mix(in srgb, #e11d48 40%, var(--border))',
                    color: '#e11d48',
                  }}
                  disabled={busy}
                  onClick={() => void review('rejected')}
                >
                  <XCircle className="w-4 h-4" aria-hidden />
                  {isAr ? 'رفض' : 'Reject'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </GlobalModal>
    </AdminPageShell>
  );
};
