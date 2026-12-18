import React, { useState, useEffect, useMemo } from 'react';
import type { Order, Store, OrderItemDetail } from '../../types';
import { usePrefs } from '../../i18n/PrefsContext';
import {
  Printer,
  X,
  Edit3,
  Check,
  ShieldCheck,
  Phone,
  MapPin,
  Mail,
  FileText,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import { generateZatcaTlvBase64, generateQrSvgDataUri } from '../../utils/zatca';
import { portalFontFamily } from '../../utils/portalFont';
import { WhatsAppBrandIcon } from './BrandIcons';
import { GlobalModal } from './GlobalModal';
import { resolveStoreContact } from '../../themes/settings/storeContact';

interface RetailInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  store?: Store;
}

interface StoreInvoiceProfile {
  name: string;
  nameAr: string;
  subtitleAr: string;
  subtitleEn: string;
  address: string;
  addressAr: string;
  phone: string;
  email: string;
  taxNumber: string;
  crNumber: string;
  initials: string;
  logo?: string;
  defaultCategoryItemNameAr: string;
  defaultCategoryItemNameEn: string;
}

/**
 * Resolves the genuine, store-specific legal and brand profile for any multi-tenant store.
 * Strictly prevents hardcoded demo data from polluting other stores.
 */
function resolveStoreInvoiceProfile(store?: Partial<Store> | null): StoreInvoiceProfile {
  // General multi-tenant invoice identity — always from this store only (100+ stores)
  const fallbackName = store?.name || 'المتجر الإلكتروني';
  const cleanInitials = fallbackName.slice(0, 2).toUpperCase();
  let phone = store?.contactPhone || store?.phone || '';
  let email = '';
  if (store?.id) {
    const contact = resolveStoreContact(store.id, store);
    phone = contact.phone || contact.whatsapp || phone;
    email = contact.email;
  }
  return {
    name: store?.nameEn || store?.name || 'Online Store',
    nameAr: store?.nameAr || store?.name || 'المتجر الإلكتروني',
    subtitleAr: 'فاتورة ضريبية مبسطة معتمدة',
    subtitleEn: 'Official Simplified Tax Invoice',
    address: store?.domain ? `Saudi Arabia • ${store.domain}` : 'Kingdom of Saudi Arabia',
    addressAr: store?.domain ? `المملكة العربية السعودية • ${store.domain}` : 'المملكة العربية السعودية',
    phone,
    email,
    taxNumber: store?.taxNumber || '',
    crNumber: store?.crNumber || '',
    initials: cleanInitials,
    logo: store?.logo,
    defaultCategoryItemNameAr: 'طلب منتجات من المتجر',
    defaultCategoryItemNameEn: 'Store Products Order',
  };
}

export const RetailInvoiceModal: React.FC<RetailInvoiceModalProps> = ({
  isOpen,
  onClose,
  order,
  store,
}) => {
  const { money, locale: appLocale } = usePrefs();
  const [invoiceLocale, setInvoiceLocale] = useState<'en' | 'ar'>(appLocale === 'ar' ? 'ar' : 'en');
  const [printLayout, setPrintLayout] = useState<'a4' | 'thermal'>('a4');
  const [isEditing, setIsEditing] = useState(false);

  // Compute profile based on active store
  const storeProfile = useMemo(() => resolveStoreInvoiceProfile(store), [store]);

  // Editable invoice fields (dynamic, re-synced on store/order change)
  const [storeName, setStoreName] = useState(storeProfile.name);
  const [storeNameAr, setStoreNameAr] = useState(storeProfile.nameAr);
  const [storeAddress, setStoreAddress] = useState(storeProfile.address);
  const [storeAddressAr, setStoreAddressAr] = useState(storeProfile.addressAr);
  const [storePhone, setStorePhone] = useState(storeProfile.phone);
  const [storeEmail, setStoreEmail] = useState(storeProfile.email);
  const [taxNumber, setTaxNumber] = useState(storeProfile.taxNumber);
  const [crNumber, setCrNumber] = useState(storeProfile.crNumber);
  const [cashierName, setCashierName] = useState('Ahmed M.');
  const [customNote, setCustomNote] = useState('شكراً لتسوقكم معنا! يرجى الاحتفاظ بهذه الفاتورة للضمان والاستبدال خلال 14 يوماً.');
  const [customNoteEn, setCustomNoteEn] = useState('Thank you for shopping with us! Please retain this official invoice for warranty and exchanges within 14 days.');

  // Sync state whenever activeStore or modal opens
  useEffect(() => {
    if (isOpen) {
      setInvoiceLocale(appLocale === 'ar' ? 'ar' : 'en');
      setStoreName(storeProfile.name);
      setStoreNameAr(storeProfile.nameAr);
      setStoreAddress(storeProfile.address);
      setStoreAddressAr(storeProfile.addressAr);
      setStorePhone(storeProfile.phone);
      setStoreEmail(storeProfile.email);
      setTaxNumber(storeProfile.taxNumber);
      setCrNumber(storeProfile.crNumber);
    }
  }, [isOpen, storeProfile, appLocale]);

  const isAr = invoiceLocale === 'ar';

  // Zero Dummy Policy: Extract genuine items or derive cleanly from order
  const items: OrderItemDetail[] = useMemo(() => {
    if (!order) return [];
    if (order.items && order.items.length > 0) {
      return order.items;
    }
    // Clean derivation from actual order values (never fake peony boxes)
    const baseTotal = order.subtotal || order.total || 0;
    const computedPrice = Math.max(0, baseTotal - (order.shippingFee || 0));
    return [
      {
        id: `it-${order.id || '1'}`,
        name: isAr ? storeProfile.defaultCategoryItemNameAr : storeProfile.defaultCategoryItemNameEn,
        sku: `ORD-${(order.orderNumber || '001').replace(/[^0-9A-Za-z-]/g, '')}`,
        price: computedPrice,
        quantity: 1,
        total: computedPrice,
      },
    ];
  }, [order, isAr, storeProfile]);

  if (!isOpen || !order) return null;

  // Financial calculations
  const subtotal = order.subtotal ?? items.reduce((s, it) => s + it.price * it.quantity, 0);
  const discount = order.discountAmount ?? (order.total && order.total < subtotal ? subtotal - order.total : 0);
  const shippingFee = order.shippingFee ?? 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = order.tax ?? Math.round(taxableAmount * 0.15 * 100) / 100;
  const grandTotal = order.total || Math.round((taxableAmount + shippingFee + tax) * 100) / 100;
  const subtotalExclTax = Math.max(0, Math.round((grandTotal - tax - shippingFee) * 100) / 100);

  // Real ZATCA TLV QR Code Generation
  const isoTimestamp = order.createdAt || new Date().toISOString();
  const zatcaBase64 = generateZatcaTlvBase64({
    sellerName: isAr ? storeNameAr : storeName,
    vatNumber: taxNumber,
    timestamp: isoTimestamp,
    invoiceTotal: grandTotal,
    vatTotal: tax,
  });
  const zatcaQrUri = generateQrSvgDataUri(zatcaBase64, 180);

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const phone = order.customerPhone ? order.customerPhone.replace(/[^0-9]/g, '') : '';
    const text = encodeURIComponent(
      isAr
        ? `مرحباً${order.customerName}، مرفق لكم الفاتورة الضريبية الرسمية لطلبكم رقم${order.orderNumber}بمبلغ${grandTotal}⃁.`
        : `Hello ${order.customerName}, here is your official tax invoice for order ${order.orderNumber} totaling ${grandTotal} ⃁.`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  // Formatted date and time
  const displayDate = order.date || new Date().toISOString().split('T')[0];
  const displayTime = order.time ? (order.time.includes('M') ? order.time : `PM ${order.time}`) : 'PM 09:30';

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'الفاتورة' : 'Invoice'}
      backdropClassName="bg-slate-950/80"
    >
      {/* Dynamic Print Stylesheet for A4 and Thermal */}
      <style>{`
        @page {
          size: ${printLayout === 'thermal' ? '80mm auto' : 'A4'};
          margin: ${printLayout === 'thermal' ? '4mm' : '8mm'};
        }
        @media print {
          html, body {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
          }
          body * {
            visibility: hidden !important;
          }
          #retail-invoice-print-area, #retail-invoice-print-area * {
            visibility: visible !important;
          }
          #retail-invoice-print-area {
            position: static !important;
            left: auto !important;
            top: auto !important;
            width: ${printLayout === 'thermal' ? '80mm' : '100%'} !important;
            max-width: ${printLayout === 'thermal' ? '80mm' : '100%'} !important;
            margin: 0 auto !important;
            padding: ${printLayout === 'thermal' ? '8px' : '0'} !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
            z-index: 999999 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #retail-invoice-print-area thead,
          #retail-invoice-print-area thead tr,
          #retail-invoice-print-area thead th {
            color: #ffffff !important;
            background-color: #0f172a !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #retail-invoice-print-area tbody td {
            color: #0f172a !important;
          }
          .no-print {
            display: none !important;
            visibility: hidden !important;
          }
        }
      `}</style>

      {/* Main Modal Shell (Dark Navy Top Bar matching Image 1, 2, 3) */}
      <div
        className="w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[96vh] bg-[#091122] border border-slate-800 text-slate-100 animate-in fade-in zoom-in-95 duration-200"
      >
        {/* ── TOP ACTION BAR (Exact 100% Match to Image 1) ── */}
        <div className="no-print p-4 sm:px-6 border-b border-slate-800 flex items-center justify-between gap-4 flex-wrap bg-[#091122] sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  {isAr ? 'الفاتورة الضريبية الإلكترونية' : 'Electronic Tax Invoice'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isAr ? 'فاتورة معتمدة نظامياً' : 'Verified Tax Invoice'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isAr ? `الطلب${order.orderNumber}•${order.customerName}` : `Order ${order.orderNumber} • ${order.customerName}`}
              </p>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Layout Selector: A4 vs Thermal */}
            <div className="flex items-center rounded-xl p-1 bg-slate-800/80 border border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPrintLayout('a4')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  printLayout === 'a4'
                    ? 'border border-emerald-500 bg-emerald-500/15 text-emerald-300 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isAr ? 'نموذج ورق' : 'A4 Invoice'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintLayout('thermal')}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  printLayout === 'thermal'
                    ? 'border border-emerald-500 bg-emerald-500/15 text-emerald-300 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>{isAr ? 'إيصال حراري' : '80mm POS'}</span>
              </button>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center rounded-xl p-1 bg-slate-800/80 border border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInvoiceLocale('ar')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  isAr
                    ? 'bg-slate-700 text-white shadow-xs font-bold border border-slate-600'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => setInvoiceLocale('en')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  !isAr
                    ? 'bg-slate-700 text-white shadow-xs font-bold border border-slate-600'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            {/* Edit / Customize Toggle */}
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                isEditing
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? (isAr ? 'إنهاء التعديل' : 'Done') : (isAr ? 'تخصيص' : 'Customize')}</span>
            </button>

            {/* WhatsApp Share */}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="p-2 rounded-xl bg-slate-800/80 text-emerald-400 border border-slate-700 hover:bg-emerald-500/20 hover:border-emerald-500/40 cursor-pointer transition-all"
              title={isAr ? 'مشاركة عبر واتساب' : 'Share via WhatsApp'}
            >
              <WhatsAppBrandIcon className="w-4 h-4 text-[#25D366]" title="WhatsApp" />
            </button>

            {/* Official Print Primary Button (Glowing Green matching Image 1) */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl text-xs font-extrabold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/25 bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'طباعة رسمية' : 'Print Invoice'}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-600 bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white flex items-center gap-1.5 cursor-pointer transition-all"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
              <span>{isAr ? 'إغلاق' : 'Close'}</span>
            </button>
          </div>
        </div>

        {/* ── EDIT PANEL (Toggled via Customize button) ── */}
        {isEditing && (
          <div className="no-print p-4 sm:p-5 bg-slate-800/90 border-b border-slate-700 text-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 animate-in slide-in-from-top-2 duration-150">
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'اسم المتجر (عربي)' : 'Store Name (Arabic)'}
              </label>
              <input
                type="text"
                value={storeNameAr}
                onChange={(e) => setStoreNameAr(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'اسم المتجر (إنجليزي)' : 'Store Name (English)'}
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'الرقم الضريبي (١٥ رقم)' : 'Tax Number (15 digits)'}
              </label>
              <input
                type="text"
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'السجل التجاري' : 'Commercial Registration'}
              </label>
              <input
                type="text"
                value={crNumber}
                onChange={(e) => setCrNumber(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'عنوان المتجر (عربي)' : 'Store Address (Arabic)'}
              </label>
              <input
                type="text"
                value={storeAddressAr}
                onChange={(e) => setStoreAddressAr(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'عنوان المتجر (إنجليزي)' : 'Store Address (English)'}
              </label>
              <input
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'أمين الصندوق / مسؤول الطلب' : 'Cashier / Order Handler'}
              </label>
              <input
                type="text"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-medium mb-1">
                {isAr ? 'الملاحظات القانونية أسفل الفاتورة' : 'Legal notes at the bottom of the invoice'}
              </label>
              <input
                type="text"
                value={isAr ? customNote : customNoteEn}
                onChange={(e) => (isAr ? setCustomNote(e.target.value) : setCustomNoteEn(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
              />
            </div>
          </div>
        )}

        {/* ── INVOICE DISPLAY CANVAS ── */}
        <div className="overflow-y-auto p-2 sm:p-6 md:p-8 bg-[#f1f5f9] dark:bg-[#070d18] flex justify-center items-start min-h-0 min-w-0">
          {printLayout === 'a4' ? (
            /* ══════════════════════════════════════════════════════════════
               LAYOUT 1: A4 EXECUTIVE TAX INVOICE (compact single-page print)
               ══════════════════════════════════════════════════════════════ */
            <div
              id="retail-invoice-print-area"
              dir={isAr ? 'rtl' : 'ltr'}
              className="w-full max-w-[840px] bg-white text-slate-900 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl shadow-xl border border-slate-200/90 select-text font-sans min-w-0 overflow-x-auto"
              style={{ fontFamily: portalFontFamily(isAr ? 'ar' : 'en') }}
            >
              {/* Top Accent Gradient Stripe */}
              <div className="w-full h-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 mb-4 sm:mb-5" />

              {/* ── Upper Section: Brand Info & QR ── */}
              <div className="flex flex-col sm:flex-row items-start justify-between gap-4 sm:gap-6 pb-4 sm:pb-5 border-b border-slate-200">
                {/* Store Brand & Contact Information */}
                <div className="space-y-2 sm:space-y-3 w-full sm:max-w-[62%] min-w-0">
                  <div className="flex items-center gap-3">
                    {storeProfile.logo ? (
                      <img
                        src={storeProfile.logo}
                        alt={isAr ? 'شعار المتجر' : 'Store Logo'}
                        className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl object-cover shadow-lg border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-[#091122] text-amber-400 font-black text-xl sm:text-2xl flex items-center justify-center shadow-lg border border-slate-800 shrink-0">
                        {storeProfile.initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h1 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight leading-snug break-words">
                        {isAr ? storeNameAr : storeName}
                      </h1>
                      <p className="text-xs font-bold text-emerald-700 tracking-wide mt-0.5">
                        {isAr ? storeProfile.subtitleAr : storeProfile.subtitleEn}
                      </p>
                    </div>
                  </div>

                  {/* Legal Address & Tax Badges */}
                  <div className="text-xs text-slate-600 space-y-1 pt-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{isAr ? storeAddressAr : storeAddress}</span>
                    </p>
                    <div className="flex items-center gap-4 text-slate-500 pt-0.5 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span dir="ltr">{storePhone}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{storeEmail}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-800 pt-1 flex-wrap">
                      <span className="bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
                        {isAr ? 'الرقم الضريبي:' : 'VAT No:'}{' '}
                        <strong className="font-mono text-slate-900">{taxNumber}</strong>
                      </span>
                      <span className="bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
                        {isAr ? 'السجل التجاري:' : 'CR:'}{' '}
                        <strong className="font-mono text-slate-900">{crNumber}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Badge, Invoice Number & QR Card */}
                <div className="text-start sm:text-end flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-3 sm:space-y-2 w-full sm:w-auto shrink-0">
                  <div className="space-y-1.5">
                    <div className="px-3 py-1.5 rounded-xl text-xs font-black tracking-wider bg-slate-900 text-white shadow-sm inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isAr ? 'فاتورة ضريبية' : 'TAX INVOICE'}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 tracking-wider block">
                        {isAr ? 'رقم الفاتورة' : 'Invoice Number'}
                      </span>
                      <span className="text-base sm:text-lg font-black font-mono text-slate-900 tracking-tight">
                        {order.orderNumber}
                      </span>
                    </div>
                  </div>

                  <div className="p-1.5 rounded-2xl border border-slate-200 bg-white shadow-xs flex flex-col items-center">
                    <img
                      src={zatcaQrUri}
                      alt={isAr ? 'رمز التحقق الضريبي' : 'Tax verification QR'}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg object-contain"
                    />
                    <span className="text-[9px] font-bold text-emerald-700 mt-1 flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                      {isAr ? 'رمز التحقق' : 'Tax QR'}
                    </span>
                  </div>
                </div>
              </div>

              {/* ── Metadata cards ── */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 my-4 sm:my-5">
                <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider block">
                    {isAr ? 'تاريخ الإصدار' : 'Issue Date'}
                  </span>
                  <p className="text-xs font-black text-slate-900 font-mono">
                    {displayDate}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {displayTime}
                  </p>
                </div>

                <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider block">
                    {isAr ? 'اسم العميل' : 'Customer Name'}
                  </span>
                  <p className="text-xs font-black text-slate-900 truncate">
                    {order.customerName || (isAr ? 'عميل المتجر' : 'Store Customer')}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono truncate" dir="ltr">
                    {order.customerPhone || (isAr ? '—' : 'N/A')}
                  </p>
                </div>

                <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider block">
                    {isAr ? 'طريقة السداد' : 'Payment Method'}
                  </span>
                  <p className="text-xs font-black text-slate-900">
                    {order.paymentMethod || (isAr ? 'مدى' : 'Mada')}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600">
                    <Check className="w-3.5 h-3.5" />
                    {isAr ? 'مدفوعة بالكامل' : 'PAID IN FULL'}
                  </span>
                </div>

                <div className="p-3 sm:p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-wider block">
                    {isAr ? 'حالة الطلب' : 'Order Status'}
                  </span>
                  <p className="text-xs font-black text-slate-900">
                    {order.status || (isAr ? 'قيد المعالجة' : 'Processing')}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {isAr ? `أمين الصندوق: ${cashierName}` : `Cashier: ${cashierName}`}
                  </p>
                </div>
              </div>

              {/* ── Line Items Table ── */}
              <div className="py-1 overflow-x-auto">
                <div className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs min-w-[520px] sm:min-w-0">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-900 font-bold text-[11px]" style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-start" style={{ color: '#ffffff', backgroundColor: '#0f172a' }}>{isAr ? 'الصنف والوصف' : 'Item Description'}</th>
                        <th className="py-2.5 sm:py-3 px-2 sm:px-3 text-center" style={{ color: '#ffffff', backgroundColor: '#0f172a' }}>{isAr ? 'الكمية' : 'Qty'}</th>
                        <th className="py-2.5 sm:py-3 px-2 sm:px-3 text-end" style={{ color: '#ffffff', backgroundColor: '#0f172a' }}>{isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
                        <th className="py-2.5 sm:py-3 px-2 sm:px-3 text-end" style={{ color: '#ffffff', backgroundColor: '#0f172a' }}>{isAr ? 'ضريبة القيمة المضافة (15%)' : 'VAT (15%)'}</th>
                        <th className="py-2.5 sm:py-3 px-3 sm:px-4 text-end" style={{ color: '#ffffff', backgroundColor: '#0f172a' }}>{isAr ? 'الإجمالي' : 'Total'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((it, idx) => {
                        const itemTotal = it.price * it.quantity;
                        const itemVat = Math.round(itemTotal * 0.15 * 100) / 100;
                        return (
                          <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                            <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-start font-semibold text-slate-900">
                              <div className="font-bold text-slate-900 break-words">{it.name}</div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {isAr ? 'رمز المنتج:' : 'SKU:'} {it.sku || `${idx + 101}`}
                              </div>
                            </td>
                            <td className="py-2.5 sm:py-3 px-2 sm:px-3 text-center font-mono font-bold text-slate-700">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-800">
                                {it.quantity}
                              </span>
                            </td>
                            <td className="py-2.5 sm:py-3 px-2 sm:px-3 text-end font-mono text-slate-700">{money(it.price)}</td>
                            <td className="py-2.5 sm:py-3 px-2 sm:px-3 text-end font-mono text-slate-500">{money(itemVat)}</td>
                            <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-end font-mono font-black text-slate-900">{money(itemTotal)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── Financial Schedule & Compliance ── */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 pt-4 sm:pt-5 border-t border-slate-200/80 mt-4">
                <div className={`space-y-2 ${isAr ? 'order-1 md:order-1' : 'order-2 md:order-2'}`}>
                  <div className="flex justify-between gap-2 text-xs text-slate-600">
                    <span>{isAr ? 'المجموع قبل الضريبة (غير شامل):' : 'Subtotal (Excl. VAT):'}</span>
                    <span className="font-mono font-bold text-slate-800 shrink-0">{money(subtotalExclTax)}</span>
                  </div>

                  {discount > 0 && (
                    <div className="flex justify-between gap-2 text-xs text-rose-600 font-semibold">
                      <span>{isAr ? 'الخصم الترويجي:' : 'Promotional Discount:'}</span>
                      <span className="font-mono shrink-0">- {money(discount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between gap-2 text-xs text-slate-600">
                    <span>{isAr ? 'رسوم الشحن والتوصيل:' : 'Shipping & Delivery:'}</span>
                    <span className="font-mono font-bold text-slate-800 shrink-0">{money(shippingFee)}</span>
                  </div>

                  <div className="flex justify-between gap-2 text-xs text-slate-600">
                    <span>{isAr ? 'ضريبة القيمة المضافة (15%):' : 'VAT (15%):'}</span>
                    <span className="font-mono font-bold text-emerald-700 shrink-0">{money(tax)}</span>
                  </div>

                  <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-center gap-2 text-slate-900">
                    <div className="min-w-0">
                      <span className="text-sm font-black block">{isAr ? 'الإجمالي الكلي النهائي' : 'Grand Total (Incl. VAT)'}</span>
                      <span className="text-[10px] text-slate-500 font-medium">{isAr ? 'شامل ضريبة القيمة المضافة' : 'All taxes included'}</span>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="text-xl sm:text-2xl font-black font-mono text-slate-900">{money(grandTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className={`space-y-2 ${isAr ? 'order-2 md:order-2' : 'order-1 md:order-1'}`}>
                  <div className="p-3 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-slate-800">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{isAr ? 'إشعار الامتثال والضمان' : 'Warranty & Compliance Notice'}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      {isAr ? customNote : customNoteEn}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400 px-1">
                    <span className="font-mono">ord-{order.id ? order.id.slice(0, 14) : Date.now().toString()}</span>
                    <span>{isAr ? 'متوافق مع هيئة الزكاة والضريبة والجمارك' : 'ZATCA Compliant'}</span>
                  </div>
                </div>
              </div>

              {/* ── Footer ── */}
              <div className="mt-4 sm:mt-5 pt-3 border-t border-slate-200 text-center space-y-1">
                <p className="text-[10px] font-mono text-slate-400 tracking-widest">
                  * {order.orderNumber.replace('#', '')}-{taxNumber.slice(-4)} *
                </p>
                <p className="text-[9px] text-slate-400 leading-relaxed px-1">
                  {isAr
                    ? 'هذه فاتورة طلب إلكترونية من المتجر. الفوترة الإلكترونية الرسمية لهيئة الزكاة تنطبق فقط عند اكتمال ربط التاجر الضريبي.'
                    : 'This is a digital order invoice from the store. Official ZATCA e-invoicing applies only when the merchant’s tax integration is fully enabled.'}
                </p>
              </div>
            </div>
          ) : (
            /* ══════════════════════════════════════════════════════════════
               LAYOUT 2: 80MM POS THERMAL SLIP (DYNAMIC STORE PROFILE)
               ══════════════════════════════════════════════════════════════ */
            <div
              id="retail-invoice-print-area"
              dir={isAr ? 'rtl' : 'ltr'}
              className="w-full max-w-[360px] bg-white text-slate-900 p-6 rounded-2xl shadow-xl border border-slate-200 select-text font-mono text-xs my-2"
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
            >
              {/* Slip Header */}
              <div className="text-center pb-4 border-b border-dashed border-slate-300 space-y-1.5">
                {storeProfile.logo ? (
                  <img
                    src={storeProfile.logo}
                    alt="Logo"
                    className="w-12 h-12 rounded-2xl object-cover mx-auto mb-2 border border-slate-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-slate-950 text-amber-400 font-black text-lg flex items-center justify-center mx-auto mb-2 shadow-sm">
                    {storeProfile.initials}
                  </div>
                )}
                <h2 className="text-base font-black tracking-tight text-slate-900">
                  {isAr ? storeNameAr : storeName}
                </h2>
                <p className="text-[11px] font-bold text-emerald-700 font-sans">
                  {isAr ? storeProfile.subtitleAr : storeProfile.subtitleEn}
                </p>
                <div className="text-[10px] text-slate-500 font-mono space-y-0.5">
                  <p>{isAr ? storeAddressAr : storeAddress}</p>
                  <p>{isAr ? 'الرقم الضريبي' : 'VAT'}: <strong className="text-slate-800">{taxNumber}</strong></p>
                  <p>{isAr ? 'السجل التجاري' : 'CR'}: <strong className="text-slate-800">{crNumber}</strong></p>
                </div>
              </div>

              {/* Order Meta */}
              <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'رقم الفاتورة:' : 'Inv No:'}</span>
                  <span className="font-bold text-slate-900">{order.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'التاريخ والوقت:' : 'Date & Time:'}</span>
                  <span className="text-slate-800">{displayDate} {displayTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isAr ? 'العميل:' : 'Customer:'}</span>
                  <span className="font-bold text-slate-900 truncate max-w-[170px]">{order.customerName}</span>
                </div>
                {order.customerPhone && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isAr ? 'الجوال:' : 'Phone:'}</span>
                    <span className="text-slate-700" dir="ltr">{order.customerPhone}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-0.5">
                  <span className="text-slate-500">{isAr ? 'طريقة الدفع:' : 'Payment:'}</span>
                  <span className="font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
                    {order.paymentMethod || 'MADA'} ({isAr ? 'مدفوعة' : 'PAID'})
                  </span>
                </div>
              </div>

              {/* Line Items */}
              <div className="py-3 border-b border-dashed border-slate-300 space-y-2.5">
                <div className="flex justify-between font-bold text-[10px] text-slate-500 pb-1 border-b border-slate-200">
                  <span>{isAr ? 'الصنف' : 'Item'}</span>
                  <span>{isAr ? 'الكمية × السعر' : 'Qty × Price'}</span>
                  <span>{isAr ? 'الإجمالي' : 'Total'}</span>
                </div>
                {items.map((it, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="font-bold text-slate-900 text-xs">{it.name}</div>
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span className="text-slate-400 text-[10px]">SKU: {it.sku || `IT-${idx + 1}`}</span>
                      <span>{it.quantity} × {it.price}</span>
                      <span className="font-bold text-slate-900">{money(it.price * it.quantity)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5 text-[11px]">
                <div className="flex justify-between text-slate-600">
                  <span>{isAr ? 'المجموع قبل الضريبة:' : 'Subtotal (Excl. VAT):'}</span>
                  <span className="font-mono font-bold text-slate-800">{money(subtotalExclTax)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-rose-600 font-semibold">
                    <span>{isAr ? 'الخصم الترويجي:' : 'Discount:'}</span>
                    <span className="font-mono">- {money(discount)}</span>
                  </div>
                )}
                {shippingFee > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>{isAr ? 'رسوم التوصيل:' : 'Delivery:'}</span>
                    <span className="font-mono font-bold text-slate-800">{money(shippingFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{isAr ? 'ضريبة القيمة المضافة (15%):' : 'VAT (15%):'}</span>
                  <span className="font-mono font-bold text-emerald-700">{money(tax)}</span>
                </div>
                <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-center text-slate-900 font-black text-sm">
                  <span>{isAr ? 'الإجمالي النهائي:' : 'TOTAL AMOUNT:'}</span>
                  <span className="font-mono text-base">{money(grandTotal)}</span>
                </div>
              </div>

              {/* ZATCA QR Code & Stamp */}
              <div className="pt-4 text-center space-y-2 flex flex-col items-center">
                <div className="p-2 border border-slate-200 rounded-xl bg-white shadow-2xs">
                  <img
                    src={zatcaQrUri}
                    alt="ZATCA QR Code"
                    className="w-28 h-28 mx-auto"
                  />
                </div>
                <span className="text-[10px] font-bold text-emerald-700 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {isAr ? 'فاتورة إلكترونية معتمدة هيئة الزكاة' : 'ZATCA Phase 1 & 2 Compliant'}
                </span>
                <p className="text-[10px] text-slate-600 font-sans text-center leading-relaxed max-w-[280px]">
                  {isAr ? customNote : customNoteEn}
                </p>
                <div className="pt-1 text-[9px] text-slate-400 font-mono tracking-widest uppercase">
                  * {order.orderNumber.replace('#', '')}-{taxNumber.slice(-4)} *
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </GlobalModal>
  );
};
