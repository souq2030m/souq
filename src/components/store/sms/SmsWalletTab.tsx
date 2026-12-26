import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  ShoppingCart,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  purchaseSmsPackage,
  type SmsPackage,
  type SmsWalletSummary,
  type SmsWalletTransaction,
} from '../../../services/smsCenterService';

interface Props {
  storeId: string;
  wallet: SmsWalletSummary;
  packages: SmsPackage[];
  transactions: SmsWalletTransaction[];
  lowBalanceThreshold: number;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isAr: boolean;
}

export const SmsWalletTab: React.FC<Props> = ({
  storeId,
  wallet,
  packages,
  transactions,
  lowBalanceThreshold,
  onRefresh,
  onToast,
  isAr,
}) => {
  const [selectedPkg, setSelectedPkg] = useState<SmsPackage | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [paymentRef, setPaymentRef] = useState('');
  const [confirmCredit, setConfirmCredit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setSubmitting(true);
    try {
      const res = await purchaseSmsPackage(storeId, {
        package_code: selectedPkg.code,
        payment_method: paymentMethod,
        payment_reference: paymentRef.trim() || undefined,
        confirm_balance_credit: confirmCredit && Boolean(paymentRef.trim()),
      });
      await onRefresh();
      setSelectedPkg(null);
      setPaymentRef('');
      setConfirmCredit(false);
      onToast(isAr ? res.message_ar : res.message, 'success');
    } catch (err: any) {
      onToast(err?.message || (isAr ? 'فشل معالجة طلب الباقة.' : 'Failed to process package order.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Wallet Hero + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="smsc-balance-hero p-5 lg:col-span-2 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-white/85">
                {isAr ? 'الرصيد المتبقي في محفظة SMS' : 'Remaining SMS Wallet Balance'}
              </p>
              <p className="text-4xl font-black mt-1">
                {wallet.balance_sms.toLocaleString(isAr ? 'ar-SA' : 'en-US')}{' '}
                <span className="text-base font-bold">{isAr ? 'رسالة' : 'SMS'}</span>
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
          <p className="text-xs text-white/80">
            {wallet.balance_sms <= lowBalanceThreshold
              ? isAr
                ? `تنبيه: الرصيد أقل من الحد الأدنى (${lowBalanceThreshold} رسالة).`
                : `Alert: Balance is at or below your low-balance threshold (${lowBalanceThreshold} SMS).`
              : isAr
                ? 'رصيدك مستقل بالكامل لهذا المتجر ويُخصم فقط عند قبول المزود للرسالة.'
                : 'Balance is strictly isolated to this store and deducted only when a provider accepts an SMS.'}
          </p>
        </div>

        <div className="smsc-card p-4 flex flex-col justify-between">
          <span className="text-xs font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الرصيد المشترى' : 'Total Purchased'}
          </span>
          <p className="text-2xl font-black mt-2 text-emerald-500">
            {wallet.total_purchased_sms.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
          </p>
          <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الرسائل المضافة' : 'Total SMS credits added'}
          </span>
        </div>

        <div className="smsc-card p-4 flex flex-col justify-between">
          <span className="text-xs font-bold" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الرصيد المستهلك' : 'Total Used'}
          </span>
          <p className="text-2xl font-black mt-2 text-sky-500">
            {wallet.total_used_sms.toLocaleString(isAr ? 'ar-SA' : 'en-US')}
          </p>
          <span className="text-[11px]" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'إجمالي الرسائل المرسلة فعلياً' : 'Total real SMS parts consumed'}
          </span>
        </div>
      </div>

      {/* SMS Packages Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-black">{isAr ? 'باقات الرسائل النصية' : 'SMS Packages'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {packages.map((pkg) => (
            <div
              key={pkg.code}
              className={`smsc-card p-4 flex flex-col justify-between gap-3 relative ${
                pkg.popular ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              {pkg.popular ? (
                <span className="absolute -top-2.5 end-3 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {isAr ? 'الأكثر طلباً' : 'Popular'}
                </span>
              ) : null}
              <div>
                <p className="text-xs font-bold" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr ? pkg.name_ar : pkg.name_en}
                </p>
                <p className="text-2xl font-black mt-1">
                  {pkg.sms_count.toLocaleString(isAr ? 'ar-SA' : 'en-US')}{' '}
                  <span className="text-xs font-bold">{isAr ? 'رسالة' : 'SMS'}</span>
                </p>
                <p className="text-lg font-black mt-2" style={{ color: 'var(--smsc-brand)' }}>
                  {isAr ? `${pkg.price_sar.toFixed(0)} ر.س` : `SAR ${pkg.price_sar.toFixed(0)}`}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--smsc-muted)' }}>
                  {isAr
                    ? `${pkg.unit_price_sar.toFixed(3)} ر.س / رسالة`
                    : `SAR ${pkg.unit_price_sar.toFixed(3)} / SMS`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(pkg)}
                className={
                  pkg.popular
                    ? 'smsc-btn-gold w-full py-2 rounded-xl text-xs inline-flex items-center justify-center gap-1.5'
                    : 'smsc-btn-primary w-full py-2 rounded-xl text-xs inline-flex items-center justify-center gap-1.5'
                }
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>{isAr ? 'شراء الباقة' : 'Buy Package'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Purchase Checkout Panel */}
      {selectedPkg ? (
        <form onSubmit={handlePurchase} className="smsc-card p-5 space-y-4 border-amber-500/40">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black inline-flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-amber-500" />
              <span>
                {isAr
                  ? `طلب شراء: ${selectedPkg.name_ar} (${selectedPkg.sms_count} رسالة — ${selectedPkg.price_sar} ر.س)`
                  : `Order Package: ${selectedPkg.name_en} (${selectedPkg.sms_count} SMS — SAR ${selectedPkg.price_sar})`}
              </span>
            </h4>
            <button
              type="button"
              onClick={() => setSelectedPkg(null)}
              className="p-1.5 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold block mb-1">{isAr ? 'طريقة الدفع' : 'Payment Method'}</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="smsc-input text-xs font-bold"
              >
                <option value="bank_transfer">{isAr ? 'تحويل بنكي' : 'Bank Transfer'}</option>
                <option value="mada_card">{isAr ? 'بطاقة مدى / ائتمان' : 'Mada / Credit Card'}</option>
                <option value="provider_voucher">{isAr ? 'مرجع فاتورة المزود' : 'Provider Invoice Reference'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                {isAr ? 'رقم مرجع الدفع / التحويل' : 'Payment / Transfer Reference'}
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder={isAr ? 'مثال: INV-2026-0912' : 'e.g., INV-2026-0912'}
                className="smsc-input text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={confirmCredit}
              onChange={(e) => setConfirmCredit(e.target.checked)}
              className="accent-teal-600"
            />
            <span>
              {isAr
                ? 'تم سداد الفاتورة برقم المرجع أعلاه — إضافة الرصيد مباشرة لمحفظة المتجر'
                : 'Payment reference above is verified — credit SMS balance immediately'}
            </span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedPkg(null)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--smsc-border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" disabled={submitting} className="smsc-btn-gold px-5 py-2 rounded-xl text-xs">
              {submitting
                ? isAr
                  ? 'جاري التنفيذ...'
                  : 'Processing...'
                : isAr
                  ? 'تأكيد طلب الباقة'
                  : 'Confirm Package Order'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Wallet Ledger Table */}
      <div className="smsc-card p-5 space-y-3">
        <h3 className="text-sm font-black">
          {isAr ? 'سجل معاملات المحفظة' : 'Wallet Transaction History'}
        </h3>
        {transactions.length === 0 ? (
          <p className="text-xs py-6 text-center" style={{ color: 'var(--smsc-muted)' }}>
            {isAr ? 'لا توجد معاملات في محفظة SMS حتى الآن.' : 'No SMS wallet transactions recorded yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--smsc-border)', color: 'var(--smsc-muted)' }}>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'العملية' : 'Transaction'}</th>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'التغيير (SMS)' : 'SMS Delta'}</th>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'المبلغ (ر.س)' : 'Amount (SAR)'}</th>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'الرصيد بعد' : 'Balance After'}</th>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-2 px-2 text-start font-bold">{isAr ? 'التاريخ' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--smsc-border)' }}>
                {transactions.map((tx) => {
                  const isCredit = tx.sms_delta > 0;
                  return (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-2">
                        <p className="font-bold">{tx.package_name || tx.notes || tx.type}</p>
                        {tx.reference_id ? (
                          <p className="text-[11px] font-mono" style={{ color: 'var(--smsc-muted)' }}>
                            {tx.reference_id}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-2 font-black">
                        <span className={isCredit ? 'text-emerald-500 inline-flex items-center gap-0.5' : 'text-rose-500 inline-flex items-center gap-0.5'}>
                          {isCredit ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                          {isCredit ? `+${tx.sms_delta}` : tx.sms_delta}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 font-bold">{Number(tx.amount_sar || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-2 font-bold">{tx.balance_after}</td>
                      <td className="py-2.5 px-2">
                        {tx.payment_status === 'completed' ? (
                          <span className="smsc-status-pill bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> {isAr ? 'مكتمل' : 'Completed'}
                          </span>
                        ) : (
                          <span className="smsc-status-pill bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            <Clock className="w-3 h-3" /> {isAr ? 'بانتظار الدفع' : 'Pending Payment'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap" style={{ color: 'var(--smsc-muted)' }}>
                        {tx.created_at?.slice(0, 16).replace('T', ' ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
