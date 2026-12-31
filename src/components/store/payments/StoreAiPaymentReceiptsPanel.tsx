import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
} from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { StoreAiPaymentModal } from '../StoreAiPaymentModal';
import {
  fetchAiPayments,
  fetchAiSuiteStatus,
  type AiPaymentRecord,
  type AiSuiteModule,
  type AiSuiteStatus,
} from '../../../services/storeAiSuiteApi';

/**
 * AI package bank-transfer receipts — store_id isolated, zero fake rows.
 * Lives under Payments hub (moved from AI Agents Hub).
 */
export const StoreAiPaymentReceiptsPanel: React.FC = () => {
  const { activeStore } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStore?.id || '';

  const [suite, setSuite] = useState<AiSuiteStatus | null>(null);
  const [paymentsList, setPaymentsList] = useState<AiPaymentRecord[]>([]);
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [payModule, setPayModule] = useState<AiSuiteModule>('text');

  const loadAll = useCallback(async () => {
    if (!storeId) {
      setSuite(null);
      setPaymentsList([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchAiSuiteStatus(storeId);
      setSuite(data);
      if (Array.isArray(data.payments) && data.payments.length > 0) {
        setPaymentsList(data.payments);
      } else {
        try {
          const pays = await fetchAiPayments(storeId);
          setPaymentsList(Array.isArray(pays) ? pays : []);
        } catch {
          setPaymentsList([]);
        }
      }
    } catch {
      setSuite(null);
      try {
        const pays = await fetchAiPayments(storeId);
        setPaymentsList(Array.isArray(pays) ? pays : []);
      } catch {
        setPaymentsList([]);
      }
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredPayments = useMemo(() => {
    if (paymentFilter === 'all') return paymentsList;
    return paymentsList.filter((p) => p.status === paymentFilter);
  }, [paymentsList, paymentFilter]);

  const openUploadModal = () => {
    setPayModule('text');
    setPayOpen(true);
  };

  return (
    <div className="u-pay-receipts space-y-6" dir={isAr ? 'rtl' : 'ltr'}>
      <div
        className="rounded-2xl border p-5 md:p-6 space-y-5"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <h2 className="text-base font-black" style={{ color: 'var(--text)' }}>
              {isAr ? 'إيصالات السداد وتاريخ الاشتراكات' : 'Payment Slips & Subscription History'}
            </h2>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'سجل الحوالات البنكية وإيصالات الدفع المرفوعة لتفعيل باقات الذكاء'
                : 'Bank transfer receipts and upgrade history'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              {isAr ? 'تحديث' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={openUploadModal}
              className="unity-btn-primary px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {isAr ? 'إرفاق إيصال تحويل جديد' : 'Upload New Payment Slip'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['all', 'approved', 'pending', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setPaymentFilter(st)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                paymentFilter === st
                  ? 'bg-accent text-white'
                  : 'border hover:bg-black/5 dark:hover:bg-white/5'
              }`}
              style={{ borderColor: 'var(--border)' }}
            >
              {st === 'all'
                ? isAr
                  ? 'الكل'
                  : 'All'
                : st === 'approved'
                  ? isAr
                    ? 'المعتمدة'
                    : 'Approved'
                  : st === 'pending'
                    ? isAr
                      ? 'قيد المراجعة'
                      : 'Under Review'
                    : isAr
                      ? 'المرفوضة'
                      : 'Rejected'}
            </button>
          ))}
        </div>

        {loading && paymentsList.length === 0 ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs font-bold" style={{ color: 'var(--muted)' }}>
            <Loader2 className="w-4 h-4 animate-spin" />
            {isAr ? 'جاري التحميل…' : 'Loading…'}
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-muted/20 flex items-center justify-center mx-auto text-muted-foreground">
              <FileText className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
              {isAr ? 'لا توجد إيصالات سداد مطابقة' : 'No matching payment slips found'}
            </div>
            <p className="text-[11px] max-w-sm mx-auto" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'عند استهلاك الحد المجاني أو الرغبة بالترقية، يمكنك تحويل المبلغ ورفع صورة أو ملف الإيصال هنا لفتح السعات.'
                : 'Upgrade by transferring and uploading payment proof (image or PDF).'}
            </p>
          </div>
        ) : (
          <div className="border rounded-xl overflow-x-auto" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full text-xs text-start min-w-[720px]">
              <thead className="bg-black/5 dark:bg-white/5 border-b" style={{ borderColor: 'var(--border)' }}>
                <tr>
                  <th className="p-3 text-start font-black">{isAr ? 'رقم الحوالة' : 'Tx Ref'}</th>
                  <th className="p-3 text-start font-black">{isAr ? 'الباقة' : 'Package'}</th>
                  <th className="p-3 text-start font-black">{isAr ? 'المبلغ' : 'Amount'}</th>
                  <th className="p-3 text-start font-black">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="p-3 text-start font-black">{isAr ? 'الإيصال المرفق' : 'Receipt Slip'}</th>
                  <th className="p-3 text-start font-black">{isAr ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {filteredPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="p-3 font-mono font-bold text-accent">{pay.transaction_ref}</td>
                    <td className="p-3 font-semibold">{pay.package_name || pay.package_id}</td>
                    <td className="p-3 font-black">
                      {pay.amount_sar} {isAr ? 'ر.س' : 'SAR'}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          pay.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : pay.status === 'rejected'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {pay.status === 'approved' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            {isAr ? 'معتمد ومفعّل' : 'Approved'}
                          </>
                        ) : pay.status === 'rejected' ? (
                          isAr ? 'مرفوض' : 'Rejected'
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            {isAr ? 'قيد المراجعة' : 'Under Review'}
                          </>
                        )}
                      </span>
                    </td>
                    <td className="p-3">
                      {pay.proof_url ? (
                        <a
                          href={pay.proof_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {pay.proof_type === 'pdf'
                            ? isAr
                              ? 'عرض ملف PDF'
                              : 'View PDF'
                            : isAr
                              ? 'عرض الصورة'
                              : 'View Slip'}
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-[10px]">
                          {isAr ? 'غير متوفر' : 'N/A'}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-[11px] text-muted-foreground">
                      {pay.created_at ? new Date(pay.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StoreAiPaymentModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        isAr={isAr}
        storeId={storeId}
        module={payModule}
        packages={suite?.payment_packages || []}
        bankDetails={suite?.bank_transfer_details}
        onlinePayment={suite?.online_payment ?? null}
        trial={suite?.trial ?? null}
        onPaymentSuccess={() => {
          toast(
            isAr ? 'تم إرسال الإيصال للمراجعة' : 'Receipt submitted for review',
            'success',
          );
          void loadAll();
        }}
      />
    </div>
  );
};

export default StoreAiPaymentReceiptsPanel;
