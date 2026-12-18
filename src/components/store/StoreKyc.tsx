import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldCheck,
  ChevronDown,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  XCircle,
  Save,
  Send,
  Scale,
  ScrollText,
  Eye,
  EyeOff,
  Lock,
  X,
  Info,
} from 'lucide-react';
import { AdminPageHeader, AdminPageShell } from '../common/AdminPageHeader';
import { GlobalModal } from '../common/GlobalModal';
import { KycDocPlaceholder } from '../common/KycDocPlaceholder';
import { useTenant } from '../../context/TenantContext';
import { usePrefs } from '../../i18n/PrefsContext';
import {
  fetchStoreKyc,
  saveStoreKyc,
  submitStoreKyc,
  uploadMediaFile,
} from '../../api/tenantApi';
import { autoBilingualPair } from '../../i18n/autoBilingual';
import {
  KYC_BUSINESS_TYPES,
  KYC_REGULATION_POLICY,
  KYC_TERMS,
  docsForBusinessType,
  fieldsForBusinessType,
  formGuideForBusinessType,
  isCrRequired,
  sha256File,
  type KycBusinessType,
  type KycDocKey,
  type KycDocumentValue,
  type KycFormFieldKey,
} from '../../services/kycRequirements';

type FormState = {
  business_type: KycBusinessType;
  legal_name_ar: string;
  legal_name_en: string;
  trade_name: string;
  cr_number: string;
  cr_expiry: string;
  vat_number: string;
  national_id: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string;
  national_address: string;
  city: string;
  iban: string;
  bank_name: string;
  account_holder_name: string;
  store_domain: string;
  /** Saudi Business Center — رقم شهادة التوثيق */
  eauth_certificate_number: string;
  /** الرقم المعرف e.g. FL-… */
  entity_identifier: string;
  activity_description: string;
  documents: Partial<Record<KycDocKey, KycDocumentValue>>;
  doc_hashes: Partial<Record<KycDocKey, string>>;
  terms_accepted: boolean;
  policy_accepted: boolean;
  attestation_original: boolean;
  attestation_no_duplicate: boolean;
};

type AlertKind = 'success' | 'error' | 'info';
type AlertState = { kind: AlertKind; title: string; message: string } | null;

const emptyForm = (email = '', domain = ''): FormState => ({
  business_type: 'establishment',
  legal_name_ar: '',
  legal_name_en: '',
  trade_name: '',
  cr_number: '',
  cr_expiry: '',
  vat_number: '',
  national_id: '',
  owner_name: '',
  owner_phone: '',
  owner_email: email,
  national_address: '',
  city: '',
  iban: '',
  bank_name: '',
  account_holder_name: '',
  store_domain: domain,
  eauth_certificate_number: '',
  entity_identifier: '',
  activity_description: '',
  documents: {},
  doc_hashes: {},
  terms_accepted: false,
  policy_accepted: false,
  attestation_original: false,
  attestation_no_duplicate: false,
});

const KYC_DRAFT_PREFIX = 'unityteck_kyc_draft:';
const draftStorageKey = (storeId: string) => `${KYC_DRAFT_PREFIX}${storeId}`;

function readLocalDraft(storeId: string): FormState | null {
  if (!storeId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(draftStorageKey(storeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FormState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...emptyForm(), ...parsed } as FormState;
  } catch {
    return null;
  }
}

function writeLocalDraft(storeId: string, form: FormState): void {
  if (!storeId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(draftStorageKey(storeId), JSON.stringify(form));
  } catch {
    /* ignore quota */
  }
}

function clearLocalDraft(storeId: string): void {
  if (!storeId || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(draftStorageKey(storeId));
  } catch {
    /* ignore */
  }
}

/** Prefer local typed draft over empty/stale API draft fields (reload-safe until logout). */
function mergeDraftOverApi(apiForm: FormState, local: FormState | null): FormState {
  if (!local) return apiForm;
  const next: FormState = { ...apiForm };
  (Object.keys(local) as Array<keyof FormState>).forEach((key) => {
    const lv = local[key];
    const av = apiForm[key];
    if (typeof lv === 'string' && lv.trim() && (!String(av ?? '').trim() || lv !== av)) {
      // Local typed value wins for draft editing across reloads
      (next as Record<string, unknown>)[key] = lv;
    } else if (typeof lv === 'boolean' && lv && !av) {
      (next as Record<string, unknown>)[key] = lv;
    } else if (key === 'documents' && lv && typeof lv === 'object') {
      next.documents = { ...(apiForm.documents || {}), ...(local.documents || {}) };
    } else if (key === 'doc_hashes' && lv && typeof lv === 'object') {
      next.doc_hashes = { ...(apiForm.doc_hashes || {}), ...(local.doc_hashes || {}) };
    } else if (key === 'business_type' && lv) {
      next.business_type = local.business_type;
    }
  });
  return next;
}

const statusMeta = (status: string, isAr: boolean) => {
  switch (status) {
    case 'approved':
      return { label: isAr ? 'معتمد' : 'Approved', color: '#059669', icon: CheckCircle2 };
    case 'pending':
    case 'under_review':
      return {
        label: isAr ? 'قيد المراجعة' : status === 'under_review' ? 'Under review' : 'Pending review',
        color: '#d97706',
        icon: Clock,
      };
    case 'rejected':
      return { label: isAr ? 'مرفوض' : 'Rejected', color: '#e11d48', icon: XCircle };
    case 'needs_resubmit':
      return {
        label: isAr ? 'مطلوب إعادة الإرسال' : 'Resubmit required',
        color: '#ea580c',
        icon: AlertTriangle,
      };
    default:
      return { label: isAr ? 'مسودة' : 'Draft', color: 'var(--muted)', icon: FileText };
  }
};

const fieldClass =
  'w-full rounded-xl border text-sm px-3 py-2.5 bg-transparent outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_30%,transparent)] placeholder:opacity-50';
const fieldStyle: React.CSSProperties = {
  borderColor: 'var(--border)',
  color: 'var(--text)',
  fontFamily: 'var(--font-ui)',
};

/** Single visible legal-name box → persists legal_name_en + legal_name_ar. */
const LEGAL_NAME_FIELD = {
  labelEn: 'Legal name',
  labelAr: 'الاسم النظامي',
  placeholderEn: 'Type Arabic or English — both sides save',
  placeholderAr: 'اكتب عربي أو إنجليزي — يُحفظ للغتين',
} as const;

const FIELD_META: Array<{
  key: KycFormFieldKey;
  labelEn: string | ((bt: KycBusinessType) => string);
  labelAr: string | ((bt: KycBusinessType) => string);
  placeholderEn: string;
  placeholderAr: string;
  required: (bt: KycBusinessType) => boolean;
  type?: string;
}> = [
  {
    key: 'trade_name',
    labelEn: 'Trade / store name',
    labelAr: 'الاسم التجاري / المتجر',
    placeholderEn: 'Store display name (AR/EN as on e-auth)',
    placeholderAr: 'اسم المتجر الظاهر (كما في شهادة التوثيق)',
    required: () => false,
  },
  {
    key: 'eauth_certificate_number',
    labelEn: 'Auth certificate number',
    labelAr: 'رقم شهادة التوثيق',
    placeholderEn: 'e.g. 0000150349',
    placeholderAr: 'مثال: 0000150349',
    required: () => false,
  },
  {
    key: 'entity_identifier',
    labelEn: (bt) =>
      bt === 'freelancer' ? 'Freelance document ID' : 'Entity identifier',
    labelAr: (bt) =>
      bt === 'freelancer' ? 'الرقم المعرف لوثيقة العمل الحر' : 'الرقم المعرف',
    placeholderEn: 'e.g. FL-863547975',
    placeholderAr: 'مثال: FL-863547975',
    required: () => false,
  },
  {
    key: 'cr_number',
    labelEn: (bt) =>
      bt === 'nonprofit' ? 'License / CR number' : 'CR number',
    labelAr: (bt) =>
      bt === 'nonprofit' ? 'رقم الترخيص / السجل' : 'رقم السجل التجاري',
    placeholderEn: '10-digit CR',
    placeholderAr: 'رقم السجل (١٠ أرقام)',
    required: (bt) => isCrRequired(bt),
  },
  {
    key: 'cr_expiry',
    labelEn: (bt) => (bt === 'nonprofit' ? 'License / CR expiry' : 'CR expiry'),
    labelAr: (bt) => (bt === 'nonprofit' ? 'انتهاء الترخيص / السجل' : 'انتهاء السجل'),
    placeholderEn: 'yyyy-mm-dd',
    placeholderAr: 'yyyy-mm-dd',
    required: () => false,
    type: 'date',
  },
  {
    key: 'vat_number',
    labelEn: 'VAT number',
    labelAr: 'الرقم الضريبي',
    placeholderEn: 'If VAT registered',
    placeholderAr: 'إن كنت مسجلاً ضريبياً',
    required: () => false,
  },
  {
    key: 'national_id',
    labelEn: 'National ID number',
    labelAr: 'رقم الهوية الوطنية',
    placeholderEn: '10-digit National ID',
    placeholderAr: 'رقم الهوية الوطنية (١٠ أرقام)',
    required: () => true,
  },
  {
    key: 'owner_name',
    labelEn: (bt) =>
      bt === 'freelancer'
        ? 'Full name (as on freelance certificate)'
        : bt === 'company'
          ? 'Authorized signatory name'
          : bt === 'nonprofit'
            ? 'Authorized person name'
            : 'Owner name',
    labelAr: (bt) =>
      bt === 'freelancer'
        ? 'الاسم الكامل (كما في وثيقة العمل الحر)'
        : bt === 'company'
          ? 'اسم المفوض بالتوقيع'
          : bt === 'nonprofit'
            ? 'اسم المفوض'
            : 'اسم المالك',
    placeholderEn: 'Full name',
    placeholderAr: 'الاسم الكامل',
    required: () => true,
  },
  {
    key: 'owner_phone',
    labelEn: 'Owner phone',
    labelAr: 'جوال المالك',
    placeholderEn: '05xxxxxxxx',
    placeholderAr: '05xxxxxxxx',
    required: () => true,
  },
  {
    key: 'owner_email',
    labelEn: 'Owner email',
    labelAr: 'البريد الإلكتروني',
    placeholderEn: 'name@example.com',
    placeholderAr: 'name@example.com',
    required: () => true,
    type: 'email',
  },
  {
    key: 'city',
    labelEn: 'City',
    labelAr: 'المدينة',
    placeholderEn: 'e.g. Makkah',
    placeholderAr: 'مثال: مكة المكرمة',
    required: () => true,
  },
  {
    key: 'national_address',
    labelEn: 'National address (short)',
    labelAr: 'العنوان الوطني المختصر',
    placeholderEn: 'Short national address',
    placeholderAr: 'العنوان الوطني المختصر',
    required: () => false,
  },
  {
    key: 'iban',
    labelEn: (bt) =>
      bt === 'freelancer' ? 'IBAN (personal OK)' : 'IBAN (entity / commercial)',
    labelAr: (bt) =>
      bt === 'freelancer' ? 'الآيبان (شخصي مقبول)' : 'الآيبان (تجاري / باسم الكيان)',
    placeholderEn: 'SAxxxxxxxxxxxxxxxxxxxxxx',
    placeholderAr: 'SAxxxxxxxxxxxxxxxxxxxxxx',
    required: () => true,
  },
  {
    key: 'bank_name',
    labelEn: 'Bank name',
    labelAr: 'اسم البنك',
    placeholderEn: 'Bank name',
    placeholderAr: 'اسم البنك',
    required: () => true,
  },
  {
    key: 'account_holder_name',
    labelEn: 'Account holder name',
    labelAr: 'اسم صاحب الحساب',
    placeholderEn: 'As on bank certificate',
    placeholderAr: 'كما في شهادة البنك',
    required: () => true,
  },
  {
    key: 'store_domain',
    labelEn: 'Store domain',
    labelAr: 'نطاق المتجر',
    placeholderEn: 'store.example.com',
    placeholderAr: 'store.example.com',
    required: () => false,
  },
];

function fieldLabel(
  meta: (typeof FIELD_META)[number],
  bt: KycBusinessType,
  isAr: boolean,
): string {
  const raw = isAr ? meta.labelAr : meta.labelEn;
  return typeof raw === 'function' ? raw(bt) : raw;
}

export const StoreKyc: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const storeDomainHint = activeStore?.custom_domain || activeStore?.domain || '';
  const [form, setForm] = useState<FormState>(() =>
    emptyForm(activeStore?.ownerEmail || '', storeDomainHint),
  );
  const [status, setStatus] = useState('draft');
  const [reviewReason, setReviewReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);
  const [uploadingKey, setUploadingKey] = useState<KycDocKey | null>(null);
  const [openPolicy, setOpenPolicy] = useState(false);
  const [openTerms, setOpenTerms] = useState(false);
  const [revealedDocs, setRevealedDocs] = useState<Partial<Record<KycDocKey, boolean>>>({});
  const [previewFailed, setPreviewFailed] = useState<Partial<Record<KycDocKey, boolean>>>({});
  const [alert, setAlert] = useState<AlertState>(null);

  const docs = useMemo(() => docsForBusinessType(form.business_type), [form.business_type]);
  const visibleFields = useMemo(
    () => new Set(fieldsForBusinessType(form.business_type)),
    [form.business_type],
  );
  const typeGuide = useMemo(
    () => formGuideForBusinessType(form.business_type),
    [form.business_type],
  );
  const locked = status === 'pending' || status === 'under_review' || status === 'approved';
  const meta = statusMeta(status, isAr);
  const StatusIcon = meta.icon;
  const [headerActionsHost, setHeaderActionsHost] = useState<HTMLElement | null>(() => {
    if (typeof document === 'undefined') return null;
    const host = document.querySelector('[data-kyc-header-actions="1"]');
    return host instanceof HTMLElement ? host : null;
  });
  useLayoutEffect(() => {
    const syncHost = () => {
      const host = document.querySelector('[data-kyc-header-actions="1"]');
      setHeaderActionsHost(host instanceof HTMLElement ? host : null);
    };
    syncHost();
    const wrap = document.querySelector('[data-store-tab-header-wrap="1"]') || document.body;
    const obs = new MutationObserver(syncHost);
    obs.observe(wrap, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  const showAlert = useCallback((kind: AlertKind, title: string, message: string) => {
    setAlert({ kind, title, message });
  }, []);

  const hydrate = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    const local = readLocalDraft(storeId);
    try {
      const res = await fetchStoreKyc(storeId);
      const row = res?.data;
      if (!row) {
        const base = emptyForm(
          activeStore?.ownerEmail || '',
          activeStore?.custom_domain || activeStore?.domain || '',
        );
        setForm(local ? mergeDraftOverApi(base, local) : base);
        setStatus('draft');
        setReviewReason('');
        setPreviewFailed({});
        return;
      }
      const documents = (row.documents as FormState['documents']) || {};
      const doc_hashes = (row.doc_hashes as FormState['doc_hashes']) || {};
      const apiForm: FormState = {
        business_type: (String(row.business_type || 'establishment') as KycBusinessType) || 'establishment',
        legal_name_ar: String(row.legal_name_ar || ''),
        legal_name_en: String(row.legal_name_en || ''),
        trade_name: String(row.trade_name || ''),
        cr_number: String(row.cr_number || ''),
        cr_expiry: String(row.cr_expiry || '').slice(0, 10),
        vat_number: String(row.vat_number || ''),
        national_id: String(row.national_id || ''),
        owner_name: String(row.owner_name || ''),
        owner_phone: String(row.owner_phone || ''),
        owner_email: String(row.owner_email || activeStore?.ownerEmail || ''),
        national_address: String(row.national_address || ''),
        city: String(row.city || ''),
        iban: String(row.iban || ''),
        bank_name: String(row.bank_name || ''),
        account_holder_name: String(row.account_holder_name || ''),
        store_domain: String(row.store_domain || activeStore?.custom_domain || activeStore?.domain || ''),
        eauth_certificate_number: String(row.eauth_certificate_number || ''),
        entity_identifier: String(row.entity_identifier || ''),
        activity_description: String(row.activity_description || ''),
        documents,
        doc_hashes,
        terms_accepted: Boolean(row.terms_accepted_at),
        policy_accepted: Boolean(row.policy_accepted_at),
        attestation_original: Boolean(row.attestation_original),
        attestation_no_duplicate: Boolean(row.attestation_no_duplicate),
      };
      const nextStatus = String(row.status || 'draft');
      setStatus(nextStatus);
      setReviewReason(String(row.review_reason || ''));
      setRevealedDocs({});
      setPreviewFailed({});
      const lockedStatus =
        nextStatus === 'pending' || nextStatus === 'under_review' || nextStatus === 'approved';
      if (lockedStatus) {
        clearLocalDraft(storeId);
        setForm(apiForm);
      } else {
        setForm(mergeDraftOverApi(apiForm, local));
      }
    } catch {
      // Soft fail: keep typing / local draft. Never spam "Load failed" on every page open
      // when live /store/kyc is missing (404) or offline — empty draft is valid.
      const base = emptyForm(
        activeStore?.ownerEmail || '',
        activeStore?.custom_domain || activeStore?.domain || '',
      );
      setForm(local ? mergeDraftOverApi(base, local) : base);
      setStatus('draft');
      setReviewReason('');
      setPreviewFailed({});
    } finally {
      setLoading(false);
    }
  }, [
    storeId,
    activeStore?.ownerEmail,
    activeStore?.custom_domain,
    activeStore?.domain,
  ]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Keep typed KYC draft across page reload until logout / submit lock.
  useEffect(() => {
    if (!storeId || loading || locked) return;
    writeLocalDraft(storeId, form);
  }, [storeId, form, loading, locked]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    if (locked) return;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const buildPayload = () => ({
    ...form,
    documents: form.documents,
    doc_hashes: form.doc_hashes,
  });

  const onUpload = async (key: KycDocKey, file: File | null) => {
    if (!file || !storeId || locked) return;
    if (file.size > 12 * 1024 * 1024) {
      showAlert(
        'error',
        isAr ? 'حجم الملف' : 'File size',
        isAr ? 'الحد الأقصى 12 ميجابايت' : 'Max file size is 12 MB',
      );
      return;
    }
    setUploadingKey(key);
    try {
      const hash = await sha256File(file);
      const existingHashes = Object.entries(form.doc_hashes).filter(([k]) => k !== key);
      if (existingHashes.some(([, h]) => h === hash)) {
        showAlert(
          'error',
          isAr ? 'تكرار الملف' : 'Duplicate file',
          isAr
            ? 'نفس الملف مرفوع مسبقاً في مستند آخر — ممنوع التكرار'
            : 'Same file already used on another document — duplicates blocked',
        );
        return;
      }
      const asset = await uploadMediaFile(storeId, file, {
        folder: 'kyc',
        alt: key,
        caption: `KYC ${key}`,
      });
      const url = asset.originalUrl || '';
      if (!url) throw new Error('upload failed');
      setForm((prev) => ({
        ...prev,
        documents: {
          ...prev.documents,
          [key]: {
            url,
            name: file.name,
            mime: file.type,
            hash,
            uploadedAt: new Date().toISOString(),
          },
        },
        doc_hashes: { ...prev.doc_hashes, [key]: hash },
      }));
      setRevealedDocs((prev) => ({ ...prev, [key]: false }));
      setPreviewFailed((prev) => ({ ...prev, [key]: false }));
      showAlert(
        'success',
        isAr ? 'تم الرفع' : 'Uploaded',
        isAr
          ? 'تم رفع المستند مع حماية الخصوصية (ضبابي حتى تكشف)'
          : 'Document uploaded with privacy blur until you reveal it',
      );
    } catch {
      showAlert('error', isAr ? 'فشل الرفع' : 'Upload failed', isAr ? 'فشل رفع الملف' : 'Upload failed');
    } finally {
      setUploadingKey(null);
    }
  };

  const onSave = async () => {
    if (!storeId || locked) return;
    setBusy('save');
    try {
      const res = await saveStoreKyc(storeId, buildPayload());
      if (res?.data?.status) setStatus(String(res.data.status));
      showAlert('success', isAr ? 'تم الحفظ' : 'Saved', isAr ? 'تم حفظ المسودة' : 'Draft saved');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : isAr ? 'فشل الحفظ' : 'Save failed';
      showAlert('error', isAr ? 'فشل الحفظ' : 'Save failed', msg);
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = async () => {
    if (!storeId || locked) return;
    setBusy('submit');
    try {
      const res = await submitStoreKyc(storeId, buildPayload());
      if (res?.data?.status) setStatus(String(res.data.status));
      clearLocalDraft(storeId);
      showAlert(
        'success',
        isAr ? 'تم الإرسال' : 'Submitted',
        isAr ? 'تم إرسال التحقق إلى منصة سوق للمراجعة' : 'KYC submitted to Souq for review',
      );
      await hydrate();
    } catch (e: unknown) {
      const anyErr = e as { message?: string; body?: { message?: string } };
      const msg =
        anyErr?.body?.message ||
        anyErr?.message ||
        (isAr ? 'فشل الإرسال — أكمل الحقول والمستندات' : 'Submit failed — complete fields & documents');
      showAlert('error', isAr ? 'فشل الإرسال' : 'Submit failed', String(msg));
    } finally {
      setBusy(null);
    }
  };

  const AlertIcon =
    alert?.kind === 'success' ? CheckCircle2 : alert?.kind === 'error' ? XCircle : Info;
  const alertAccent =
    alert?.kind === 'success' ? '#059669' : alert?.kind === 'error' ? '#e11d48' : 'var(--accent)';

  const statusBadge = (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full shrink-0"
      style={{
        color: meta.color,
        background: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
      }}
    >
      <StatusIcon className="w-3 h-3" aria-hidden />
      {meta.label}
    </span>
  );
  const headerActions = !locked ? (
    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
      <button
        type="button"
        className="unity-btn-ghost text-sm inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border shrink-0"
        style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
        disabled={busy !== null || loading}
        aria-busy={busy === 'save'}
        onClick={() => void onSave()}
      >
        <Save className="w-4 h-4" aria-hidden />
        {isAr ? 'حفظ مسودة' : 'Save draft'}
      </button>
      <button
        type="button"
        className="unity-btn-primary text-sm inline-flex items-center gap-1.5 px-3 py-2 shrink-0"
        disabled={busy !== null || loading}
        aria-busy={busy === 'submit'}
        onClick={() => void onSubmit()}
      >
        <Send className="w-4 h-4" aria-hidden />
        {isAr ? 'إرسال للمراجعة' : 'Submit for review'}
      </button>
    </div>
  ) : null;
  const headerCluster = (
    <div className="flex items-center gap-2 flex-wrap min-w-0 w-full justify-end">
      {statusBadge}
      {headerActions}
    </div>
  );

  return (
    <AdminPageShell>
      {headerActionsHost ? (
        createPortal(headerCluster, headerActionsHost)
      ) : (
        <AdminPageHeader
          titleInChrome
          title={isAr ? 'توثيق المتجر' : 'Store verification'}
          badge={statusBadge}
          actions={headerActions}
        />
      )}

      {/* Compact centered alert popup */}
      <GlobalModal
        isOpen={Boolean(alert)}
        onClose={() => setAlert(null)}
        dir={isAr ? 'rtl' : 'ltr'}
        aria-label={alert?.title || 'Alert'}
        role="alertdialog"
        backdropClassName="bg-black/35 backdrop-blur-[1px]"
        contentClassName="p-3"
      >
        {alert ? (
          <div
            className="relative w-full max-w-sm rounded-2xl border px-4 py-4 shadow-lg space-y-3"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <button
              type="button"
              onClick={() => setAlert(null)}
              className="absolute top-2.5 end-2.5 p-1 rounded-md opacity-50 hover:opacity-100"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-start gap-3 pe-5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `color-mix(in srgb, ${alertAccent} 14%, transparent)` }}
              >
                <AlertIcon className="w-4.5 h-4.5" style={{ color: alertAccent }} aria-hidden />
              </span>
              <div className="min-w-0 pt-0.5">
                <div className="text-sm font-extrabold leading-tight">{alert.title}</div>
                <p className="text-sm mt-1.5 leading-snug" style={{ color: 'var(--muted)' }}>
                  {alert.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="w-full text-sm font-bold py-2.5 rounded-xl text-white"
              style={{ background: 'var(--portal-cta)' }}
              onClick={() => setAlert(null)}
            >
              {isAr ? 'حسناً' : 'OK'}
            </button>
          </div>
        ) : null}
      </GlobalModal>

      {reviewReason ? (
        <div
          className="rounded-xl border px-3 py-2.5 text-xs flex gap-2 items-start"
          style={{
            borderColor: 'color-mix(in srgb, #e11d48 30%, var(--border))',
            background: 'color-mix(in srgb, #e11d48 6%, var(--surface))',
            color: 'var(--text)',
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: '#e11d48' }} aria-hidden />
          <div>
            <div className="font-bold text-xs mb-0.5" style={{ color: '#e11d48' }}>
              {isAr ? 'ملاحظة الماستر' : 'Master note'}
            </div>
            <p className="text-sm leading-relaxed">{reviewReason}</p>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-20 rounded-xl animate-pulse"
              style={{ background: 'color-mix(in srgb, var(--muted) 10%, transparent)' }}
            />
          ))}
        </div>
      ) : (
        <>
          <section
            className="rounded-xl border p-4 space-y-3"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden />
              <h2 className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                {isAr ? 'نوع الكيان' : 'Business type'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
              {KYC_BUSINESS_TYPES.map((bt) => {
                const active = form.business_type === bt.id;
                return (
                  <button
                    key={bt.id}
                    type="button"
                    disabled={locked}
                    onClick={() => setField('business_type', bt.id)}
                    className="text-start rounded-xl border p-3 transition-colors disabled:opacity-60"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      background: active
                        ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))'
                        : 'transparent',
                      color: 'var(--text)',
                    }}
                  >
                    <div className="text-sm font-bold">{isAr ? bt.labelAr : bt.labelEn}</div>
                    <div className="text-xs mt-1 leading-snug" style={{ color: 'var(--muted)' }}>
                      {isAr ? bt.descAr : bt.descEn}
                    </div>
                  </button>
                );
              })}
            </div>
            <p
              className="text-xs sm:text-sm leading-relaxed rounded-lg border px-3 py-2"
              style={{
                color: 'var(--text)',
                borderColor: 'var(--border)',
                background: 'color-mix(in srgb, var(--muted) 6%, transparent)',
              }}
            >
              {isAr ? typeGuide.ar : typeGuide.en}
            </p>
          </section>

          <section
            className="rounded-xl border p-4 space-y-3"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <h2 className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
              {isAr ? 'البيانات النظامية' : 'Legal identity'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {form.business_type === 'freelancer'
                    ? isAr
                      ? 'الاسم كما في وثيقة العمل الحر'
                      : 'Name as on freelance certificate'
                    : isAr
                      ? LEGAL_NAME_FIELD.labelAr
                      : LEGAL_NAME_FIELD.labelEn}
                  <span style={{ color: '#e11d48' }}> *</span>
                </span>
                <input
                  type="text"
                  className={fieldClass}
                  style={fieldStyle}
                  disabled={locked}
                  placeholder={isAr ? LEGAL_NAME_FIELD.placeholderAr : LEGAL_NAME_FIELD.placeholderEn}
                  value={
                    isAr
                      ? form.legal_name_ar || form.legal_name_en
                      : form.legal_name_en || form.legal_name_ar
                  }
                  onChange={(e) => {
                    if (locked) return;
                    const pair = autoBilingualPair(e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      legal_name_en: pair.en,
                      legal_name_ar: pair.ar,
                    }));
                  }}
                />
                <span className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                  {isAr
                    ? 'حقل واحد — يُحفظ عربي وإنجليزي'
                    : 'One field — saves AR + EN'}
                </span>
              </label>
              {FIELD_META.filter((f) => visibleFields.has(f.key)).map((f) => {
                const required = f.required(form.business_type);
                return (
                  <label key={f.key} className="block space-y-1.5">
                    <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                      {fieldLabel(f, form.business_type, isAr)}
                      {required ? <span style={{ color: '#e11d48' }}> *</span> : null}
                    </span>
                    <input
                      type={f.type || 'text'}
                      className={fieldClass}
                      style={fieldStyle}
                      disabled={locked}
                      placeholder={isAr ? f.placeholderAr : f.placeholderEn}
                      value={String(form[f.key] ?? '')}
                      onChange={(e) => setField(f.key, e.target.value as never)}
                    />
                  </label>
                );
              })}
              <label className="block space-y-1.5 sm:col-span-2 lg:col-span-3">
                <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'وصف النشاط والمنتجات' : 'Activity & products description'}
                </span>
                <textarea
                  className={`${fieldClass} min-h-[88px] resize-y`}
                  style={fieldStyle}
                  disabled={locked}
                  placeholder={
                    isAr ? 'اكتب وصف نشاطك باختصار…' : 'Briefly describe your activity…'
                  }
                  value={form.activity_description}
                  onChange={(e) => setField('activity_description', e.target.value)}
                />
              </label>
            </div>
          </section>

          <section
            className="rounded-xl border p-4 space-y-3"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <div>
              <h2 className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
                {isAr ? 'المستندات المطلوبة' : 'Required documents'}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'أصل واضح · صورة أو PDF · بدون تكرار · حد 12 ميجابايت · العرض محمي بالخصوصية'
                  : 'Clear original · image/PDF · no duplicates · max 12 MB · privacy-blurred preview'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {docs.map((doc) => {
                const current = form.documents[doc.key];
                const busyDoc = uploadingKey === doc.key;
                const isImage =
                  Boolean(current?.url) &&
                  (!current?.mime || current.mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(current.url));
                const revealed = Boolean(revealedDocs[doc.key]);
                const hasFile = Boolean(current?.url);
                const previewBroken = Boolean(previewFailed[doc.key]);
                const docTitle = isAr ? doc.labelAr : doc.labelEn;

                return (
                  <div
                    key={doc.key}
                    className="rounded-xl border overflow-hidden flex flex-col"
                    style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                  >
                    <div
                      className="aspect-[16/9] relative"
                      style={{ background: 'color-mix(in srgb, var(--muted) 6%, transparent)' }}
                    >
                      {hasFile && isImage && !previewBroken ? (
                        <>
                          <img
                            src={current!.url}
                            alt=""
                            className={`absolute inset-0 w-full h-full object-cover transition-[filter,transform] duration-200 ${
                              revealed ? '' : 'blur-[18px] scale-110'
                            }`}
                            loading="lazy"
                            draggable={false}
                            onError={() =>
                              setPreviewFailed((prev) => ({ ...prev, [doc.key]: true }))
                            }
                          />
                          {!revealed ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/25">
                              <Lock className="w-4 h-4 text-white/90" aria-hidden />
                              <span className="text-xs font-bold text-white/95 px-2 text-center">
                                {isAr ? 'محمي بالخصوصية' : 'Privacy protected'}
                              </span>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            className="absolute bottom-1.5 end-1.5 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md border"
                            style={{
                              background: 'color-mix(in srgb, var(--surface) 92%, transparent)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }}
                            onClick={() =>
                              setRevealedDocs((prev) => ({ ...prev, [doc.key]: !revealed }))
                            }
                          >
                            {revealed ? (
                              <EyeOff className="w-3 h-3" aria-hidden />
                            ) : (
                              <Eye className="w-3 h-3" aria-hidden />
                            )}
                            {revealed
                              ? isAr
                                ? 'إخفاء'
                                : 'Hide'
                              : isAr
                                ? 'إظهار'
                                : 'Reveal'}
                          </button>
                        </>
                      ) : hasFile && previewBroken ? (
                        <KycDocPlaceholder
                          title={isAr ? 'المعاينة غير متاحة' : 'Preview unavailable'}
                        />
                      ) : hasFile ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-3">
                          <FileText className="w-6 h-6" style={{ color: 'var(--muted)' }} aria-hidden />
                          <span className="text-xs font-semibold text-center" style={{ color: 'var(--muted)' }}>
                            {isAr ? 'ملف PDF مرفوع · محمي' : 'PDF uploaded · protected'}
                          </span>
                          <span className="text-xs truncate max-w-full px-2" style={{ color: 'var(--text)' }}>
                            {current?.name || 'document.pdf'}
                          </span>
                        </div>
                      ) : (
                        <KycDocPlaceholder title={docTitle} />
                      )}
                      {doc.required ? (
                        <span
                          className="absolute top-1.5 start-1.5 text-[10px] font-bold px-2 py-0.5 rounded"
                          style={{
                            background: 'color-mix(in srgb, var(--text) 88%, transparent)',
                            color: '#fff',
                          }}
                        >
                          {isAr ? 'مطلوب' : 'Required'}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-3 space-y-2 flex-1 flex flex-col">
                      <div className="text-sm font-bold leading-snug" style={{ color: 'var(--text)' }}>
                        {isAr ? doc.labelAr : doc.labelEn}
                      </div>
                      <p className="text-xs leading-snug flex-1" style={{ color: 'var(--muted)' }}>
                        {isAr ? doc.hintAr : doc.hintEn}
                      </p>
                      {current?.name ? (
                        <div className="text-xs truncate font-medium" style={{ color: 'var(--muted)' }}>
                          {current.name}
                        </div>
                      ) : null}
                      <label
                        className={`inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-3 py-2 cursor-pointer border ${
                          locked ? 'opacity-50 pointer-events-none' : ''
                        }`}
                        style={{
                          borderColor: 'var(--border)',
                          background: 'color-mix(in srgb, var(--muted) 6%, transparent)',
                          color: 'var(--text)',
                        }}
                      >
                        <Upload className="w-3 h-3" aria-hidden />
                        {busyDoc
                          ? isAr
                            ? 'جارٍ الرفع…'
                            : 'Uploading…'
                          : current
                            ? isAr
                              ? 'استبدال'
                              : 'Replace'
                            : isAr
                              ? 'رفع'
                              : 'Upload'}
                        <input
                          type="file"
                          className="sr-only"
                          accept={doc.accept}
                          disabled={locked || busyDoc}
                          onChange={(e) => void onUpload(doc.key, e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <button
              type="button"
              className="w-full flex items-center justify-between gap-2 px-4 py-3 text-start"
              onClick={() => setOpenPolicy((v) => !v)}
              aria-expanded={openPolicy}
            >
              <span className="inline-flex items-center gap-2 font-extrabold text-sm" style={{ color: 'var(--text)' }}>
                <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden />
                {isAr ? KYC_REGULATION_POLICY.titleAr : KYC_REGULATION_POLICY.titleEn}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${openPolicy ? 'rotate-180' : ''}`}
                style={{ color: 'var(--muted)' }}
                aria-hidden
              />
            </button>
            {openPolicy ? (
              <div className="px-4 pb-4 space-y-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <p className="text-xs font-bold pt-3" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'صفحة: الأنظمة والسياسات' : 'Page: Regulation Policy'}
                </p>
                <ul className="space-y-2.5 list-none m-0 p-0">
                  {(isAr ? KYC_REGULATION_POLICY.bodyAr : KYC_REGULATION_POLICY.bodyEn).map((line) => (
                    <li
                      key={line.slice(0, 24)}
                      className="flex gap-2.5 text-sm leading-relaxed"
                      style={{ color: 'var(--text)' }}
                    >
                      <span
                        className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: 'var(--text)' }}
                        aria-hidden
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section
            className="rounded-xl border overflow-hidden"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <button
              type="button"
              className="w-full flex items-center justify-between gap-2 px-4 py-3 text-start"
              onClick={() => setOpenTerms((v) => !v)}
              aria-expanded={openTerms}
            >
              <span className="inline-flex items-center gap-2 font-extrabold text-sm" style={{ color: 'var(--text)' }}>
                <ScrollText className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden />
                {isAr ? KYC_TERMS.titleAr : KYC_TERMS.titleEn}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${openTerms ? 'rotate-180' : ''}`}
                style={{ color: 'var(--muted)' }}
                aria-hidden
              />
            </button>
            {openTerms ? (
              <div className="px-4 pb-4 space-y-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <p className="text-xs font-bold pt-3" style={{ color: 'var(--muted)' }}>
                  {isAr ? 'صفحة: الشروط والأحكام' : 'Page: Terms & Conditions'}
                </p>
                <ul className="space-y-2.5 list-none m-0 p-0">
                  {(isAr ? KYC_TERMS.bodyAr : KYC_TERMS.bodyEn).map((line) => (
                    <li
                      key={line.slice(0, 24)}
                      className="flex gap-2.5 text-sm leading-relaxed"
                      style={{ color: 'var(--text)' }}
                    >
                      <span
                        className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: 'var(--text)' }}
                        aria-hidden
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section
            className="rounded-xl border p-4 space-y-2.5"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
          >
            <h2 className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>
              {isAr ? 'إقرارات قبل الإرسال' : 'Attestations before submit'}
            </h2>
            {(
              [
                ['policy_accepted', isAr ? 'أقرّ بأنني قرأت الأنظمة والسياسات' : 'I have read the Regulation Policy'],
                ['terms_accepted', isAr ? 'أوافق على الشروط والأحكام' : 'I agree to the Terms & Conditions'],
                [
                  'attestation_original',
                  isAr
                    ? 'أؤكد أن جميع المستندات أصلية وغير مزوّرة وغير معدّلة'
                    : 'I confirm all documents are original, not forged or edited',
                ],
                [
                  'attestation_no_duplicate',
                  isAr
                    ? 'أؤكد أن الملفات ليست مكررة أو مستخدمة لمتجر آخر بغير حق'
                    : 'I confirm files are not duplicated or reused for another store without right',
                ],
              ] as Array<[keyof FormState, string]>
            ).map(([key, label]) => (
              <label key={key} className="flex items-start gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 rounded border"
                  disabled={locked}
                  checked={Boolean(form[key])}
                  onChange={(e) => setField(key, e.target.checked as never)}
                />
                <span style={{ color: 'var(--text)' }}>{label}</span>
              </label>
            ))}
          </section>
        </>
      )}
    </AdminPageShell>
  );
};
