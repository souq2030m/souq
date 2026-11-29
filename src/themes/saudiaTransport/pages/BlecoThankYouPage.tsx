import React, { useMemo, useRef, useState } from 'react';
import { Download, Package, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import {
  StorefrontTaxInvoice,
  type StorefrontInvoiceData,
} from '../../../components/storefront/invoice/StorefrontTaxInvoice';
import { buildInvoicePdfFromElement, downloadBlob } from '../../../utils/invoicePdf';
import { resolveStoreContact } from '../../settings/storeContact';
import { useTenant } from '../../../context/TenantContext';
import { readBlecoLastOrder, type BlecoLastOrder } from './types';

type Props = {
  isAr: boolean;
  storeId: string;
  order: BlecoLastOrder | null;
  onTrack: () => void;
  onHome: () => void;
  onProfile: () => void;
};

export const BlecoThankYouPage: React.FC<Props> = ({
  isAr,
  storeId,
  order: orderProp,
  onTrack,
  onHome,
  onProfile,
}) => {
  const { activeStore } = useTenant();
  const persisted = readBlecoLastOrder(storeId);
  const order = orderProp || persisted;
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const contact = resolveStoreContact(storeId, activeStore || undefined);

  const invoiceData: StorefrontInvoiceData | null = useMemo(() => {
    if (!order?.orderNumber) return null;
    const items = (order.items || []).map((it, i) => ({
      id: it.id || `line-${i}`,
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      image: it.image,
    }));
    const subtotal = order.subtotal ?? items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    const shipping = order.shippingFee ?? 0;
    const discount = order.discount ?? 0;
    const grand = order.total ?? Math.max(0, subtotal - discount + shipping);
    const vatAmount = Math.round((grand / 1.15) * 0.15 * 100) / 100;
    return {
      storeName: activeStore?.nameEn || activeStore?.name || 'Al-Saeedi',
      storeNameAr: activeStore?.nameAr || activeStore?.name,
      storePhone: contact.phone || contact.whatsapp,
      storeEmail: contact.email,
      vatNumber: (activeStore as { taxNumber?: string } | null)?.taxNumber || '',
      crNumber: (activeStore as { crNumber?: string } | null)?.crNumber || '',
      logoUrl: activeStore?.logo,
      invoiceNumber: order.orderNumber,
      orderNumber: order.orderNumber,
      invoiceDate: order.createdAt || new Date().toISOString(),
      orderDate: order.createdAt,
      customerName: order.customerName || '—',
      customerPhone: order.customerPhone,
      city: order.city,
      street: order.address,
      paymentMethodLabel: String(order.paymentMethod || (isAr ? 'الدفع عند الاستلام' : 'Cash on Delivery')),
      shippingLabel:
        shipping <= 0
          ? isAr
            ? 'شحن حسب المنطقة'
            : 'Zone shipping'
          : `${shipping} ⃁`,
      items: items.length
        ? items
        : [
            {
              id: 'order',
              name: isAr ? 'طلب متجر السيارات' : 'Car store order',
              quantity: 1,
              unitPrice: grand,
            },
          ],
      subtotal,
      shippingFee: shipping,
      vatAmount,
      grandTotal: grand,
    };
  }, [order, activeStore, contact, isAr]);

  const handlePdf = async () => {
    if (!invoiceRef.current || !order?.orderNumber) return;
    setBusy(true);
    try {
      const pdfRes = await buildInvoicePdfFromElement(
        invoiceRef.current,
        `invoice-${order.orderNumber}`,
      );
      downloadBlob(pdfRes.blob, pdfRes.fileName);
    } catch {
      /* handled silently */
    } finally {
      setBusy(false);
    }
  };

  if (!order?.orderNumber) {
    return (
      <section className="alsaeedi-page-shell py-16 text-center" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="mx-auto max-w-md rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-8 space-y-4">
          <h1 className="text-xl font-black text-[var(--alsaeedi-text)]">
            {isAr ? 'لا يوجد طلب حديث' : 'No recent order'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--alsaeedi-muted)]">
            {isAr ? 'أكمل الشراء أولاً أو تتبع طلباً برقم الطلب.' : 'Complete checkout first or track by order number.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onTrack}
              className="alsaeedi-btn-secondary cursor-pointer px-5 py-2.5 text-xs font-black"
            >
              {isAr ? 'تتبع الطلب' : 'Track Order'}
            </button>
            <button
              type="button"
              onClick={onHome}
              className="alsaeedi-btn-primary cursor-pointer px-5 py-2.5 text-xs font-black"
            >
              {isAr ? 'الرئيسية' : 'Home'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="w-full bg-[var(--alsaeedi-surface)] border-b border-[var(--alsaeedi-border)] py-8 sm:py-12"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="alsaeedi-page-shell space-y-6">
        {/* Animated Luxury Order Confirmation Card */}
        <div className="alsaeedi-success-pop rounded-3xl border border-[var(--alsaeedi-border)] bg-white p-6 sm:p-9 text-center">
          <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center">
            <span className="alsaeedi-ring-ripple absolute inset-0 rounded-full border-2 border-emerald-500/45" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 border-2 border-emerald-500 text-emerald-600">
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path className="alsaeedi-check-path" d="M20 6L9 17l-5-5" />
              </svg>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold text-emerald-700 mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isAr ? 'تم تأكيد الطلب بنجاح' : 'Order Confirmed Successfully'}</span>
          </span>

          <h1 className="text-xl font-black text-[var(--alsaeedi-text)] sm:text-3xl">
            {isAr ? 'شكراً لثقتك — تم استلام طلبك بنجاح' : 'Thank You — Your Order Has Been Received'}
          </h1>

          <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-[var(--alsaeedi-surface)] border border-[var(--alsaeedi-border)] px-5 py-2.5 text-xs sm:text-sm">
            <span className="font-semibold text-[var(--alsaeedi-muted)]">
              {isAr ? 'رقم الطلب:' : 'Order Number:'}{' '}
              <strong className="font-mono font-black text-[var(--alsaeedi-text)]">{order.orderNumber}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-black text-[var(--alsaeedi-accent)]">{order.total} ⃁</span>
          </div>

          <p className="mt-3 text-xs sm:text-sm text-[var(--alsaeedi-muted)] max-w-lg mx-auto">
            {isAr
              ? 'سيتواصل معك فريق خدمة العملاء لتأكيد تفاصيل مقاس سيارتك وموعد الشحن والتسليم.'
              : 'Our specialist team will contact you shortly to confirm your vehicle fitment and dispatch schedule.'}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onTrack}
              className="alsaeedi-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-5 py-2.5 text-xs font-black"
            >
              <Package className="h-4 w-4 text-[var(--alsaeedi-accent)]" />
              <span>{isAr ? 'تتبع حالة الطلب' : 'Track Order'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePdf()}
              disabled={busy || !invoiceData}
              aria-busy={busy}
              className="alsaeedi-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-5 py-2.5 text-xs font-black disabled:opacity-60"
            >
              <Download className="h-4 w-4 text-white" />
              <span>{isAr ? 'تحميل الفاتورة الضريبية' : 'Download Tax Invoice'}</span>
            </button>
            <button
              type="button"
              onClick={onProfile}
              className="alsaeedi-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-5 py-2.5 text-xs font-black"
            >
              <span>{isAr ? 'حسابي وطلباتي' : 'My Account'}</span>
              {isAr ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {invoiceData ? (
          <div className="overflow-hidden rounded-3xl border border-[var(--alsaeedi-border)] bg-white">
            <StorefrontTaxInvoice ref={invoiceRef} data={invoiceData} isAr={isAr} mode="screen" />
          </div>
        ) : null}

        <div className="text-center">
          <button
            type="button"
            onClick={onHome}
            className="cursor-pointer text-xs font-bold text-[var(--alsaeedi-muted)] underline hover:text-[var(--alsaeedi-accent)]"
          >
            {isAr ? 'العودة إلى الصفحة الرئيسية للمتجر' : 'Return to Storefront Home'}
          </button>
        </div>
      </div>
    </section>
  );
};
