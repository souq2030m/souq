import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Link2,
  Package,
  QrCode,
  Search,
  Share2,
  Sparkles,
  Store,
  Tag,
  UserCheck,
} from 'lucide-react';
import type { Product } from '../../../../types';
import {
  buildOfficialWhatsAppLink,
  detectSensitiveInfo,
  interpolateWhatsAppTemplate,
} from '../../../../utils/whatsappLink';
import type { WaCenterCustomer } from '../../../../services/whatsappCenterService';
import { WaCenterDialog } from './WaCenterDialog';

interface Props {
  isAr: boolean;
  storeName: string;
  storeLink: string;
  products: Product[];
  customers: WaCenterCustomer[];
  onOpenShareWhatsApp: (payload: {
    phone?: string;
    allowRecipientless: boolean;
    message: string;
    customerName?: string;
    customerId?: string | null;
    isMarketing: boolean;
    marketingConsentConfirmed: boolean;
  }) => Promise<void>;
  onGenerateShareQr: (payload: {
    phone?: string;
    allowRecipientless: boolean;
    message: string;
    isMarketing: boolean;
    marketingConsentConfirmed: boolean;
  }) => Promise<void>;
}

const MODES = [
  { id: 'product', en: 'Share Product', ar: 'مشاركة منتج', icon: Package },
  { id: 'collection', en: 'Share Collection', ar: 'مشاركة تشكيلة', icon: Tag },
  { id: 'offer', en: 'Share Offer', ar: 'مشاركة عرض', icon: Sparkles },
  { id: 'new_arrivals', en: 'Share New Arrivals', ar: 'وصل حديثًا', icon: Store },
  { id: 'custom', en: 'Custom Share', ar: 'مشاركة مخصصة', icon: Share2 },
] as const;

export const WaCenterProductSharingTab: React.FC<Props> = ({
  isAr,
  storeName,
  storeLink,
  products,
  customers,
  onOpenShareWhatsApp,
  onGenerateShareQr,
}) => {
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('product');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customIntro, setCustomIntro] = useState(
    isAr
      ? `تصفح هذه المنتجات المختارة من ${storeName}:`
      : `Check out these products from ${storeName}:`,
  );
  const [copiedLink, setCopiedLink] = useState(false);

  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [pickedCustomerId, setPickedCustomerId] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(String(p.category));
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && String(p.category || '') !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.nameAr || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(String(p.id))),
    [products, selectedIds],
  );

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const composedMessage = useMemo(() => {
    const lines: string[] = [];
    if (customIntro.trim()) lines.push(customIntro.trim());
    if (selectedProducts.length > 0) {
      lines.push('');
      for (const p of selectedProducts) {
        const pName = isAr ? p.nameAr || p.name : p.name || p.nameAr;
        const pUrl = `${storeLink}/product/${encodeURIComponent(String(p.id))}`;
        const priceNum = Number(p.price || 0).toFixed(2);
        lines.push(
          isAr
            ? `• ${pName} — ${priceNum} ر.س\n  ${pUrl}`
            : `• ${pName} — SAR ${priceNum}\n  ${pUrl}`,
        );
      }
    }
    lines.push('');
    lines.push(isAr ? `اطلب الآن: {{store_link}}` : `Order now: {{store_link}}`);
    return interpolateWhatsAppTemplate(lines.join('\n'), {
      store_name: storeName,
      store_link: storeLink,
      product_name: selectedProducts[0]
        ? isAr
          ? selectedProducts[0].nameAr || selectedProducts[0].name
          : selectedProducts[0].name
        : '',
      product_url: selectedProducts[0]
        ? `${storeLink}/product/${encodeURIComponent(String(selectedProducts[0].id))}`
        : '',
    });
  }, [customIntro, selectedProducts, storeLink, storeName, isAr]);

  const sensitive = useMemo(() => detectSensitiveInfo(composedMessage), [composedMessage]);
  const shareLinkCheck = useMemo(
    () =>
      buildOfficialWhatsAppLink({
        message: composedMessage,
        allowRecipientlessShare: true,
      }),
    [composedMessage],
  );

  const pickedCustomer = useMemo(
    () => customers.find((c) => c.id === pickedCustomerId) || null,
    [customers, pickedCustomerId],
  );

  const handleCopyShareLink = async () => {
    if (!shareLinkCheck.ok || !shareLinkCheck.url) return;
    try {
      await navigator.clipboard.writeText(shareLinkCheck.url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleShareStoreLink = async () => {
    const msg = isAr
      ? `تفضل بزيارة متجرنا ${storeName}: ${storeLink}`
      : `Visit our store ${storeName}: ${storeLink}`;
    await onOpenShareWhatsApp({
      allowRecipientless: true,
      message: msg,
      isMarketing: false,
      marketingConsentConfirmed: true,
    });
  };

  return (
    <div className="space-y-4">
      {/* Mode Pills matching Design 05 */}
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                if (m.id === 'offer') {
                  setCustomIntro(
                    isAr
                      ? `عرض خاص من ${storeName}! تصفح المنتجات التالية:`
                      : `Special offer from ${storeName}! Check out these picks:`,
                  );
                } else if (m.id === 'new_arrivals') {
                  setCustomIntro(
                    isAr
                      ? `وصل حديثًا في ${storeName}:`
                      : `New arrivals at ${storeName}:`,
                  );
                } else if (m.id === 'product') {
                  setCustomIntro(
                    isAr
                      ? `تصفح هذه المنتجات المختارة من ${storeName}:`
                      : `Check out these products from ${storeName}:`,
                  );
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition ${
                active ? 'bg-teal-600 text-white border-teal-600' : 'opacity-80 hover:opacity-100'
              }`}
              style={!active ? { borderColor: 'var(--border)', background: 'var(--surface)' } : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? m.ar : m.en}</span>
            </button>
          );
        })}
      </div>

      {/* Main 3-column grid matching Design 05 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step 1: Choose Products */}
        <div className="wac-card p-5 lg:col-span-5 space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-extrabold flex items-center justify-center">
                1
              </span>
              <h3 className="text-sm font-extrabold">
                {isAr ? 'اختر المنتجات' : 'Choose Products'}
              </h3>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-teal-500/12 text-teal-700 dark:text-teal-300 text-xs font-extrabold">
              {isAr ? `المحدد: ${selectedIds.length}` : `Selected: ${selectedIds.length}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 opacity-50 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث عن منتج...' : 'Search for a product...'}
                className="wac-input !ps-9"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="wac-input !w-auto text-xs font-bold max-w-[140px]"
            >
              <option value="all">{isAr ? 'كل الأقسام' : 'All Categories'}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pe-1">
            {filteredProducts.length === 0 ? (
              <div className="py-10 text-center text-xs opacity-65">
                {isAr ? 'لا توجد منتجات في هذا المتجر بعد.' : 'No products in this store catalog yet.'}
              </div>
            ) : (
              filteredProducts.map((p) => {
                const pid = String(p.id);
                const checked = selectedIds.includes(pid);
                const title = isAr ? p.nameAr || p.name : p.name || p.nameAr;
                const img = p.image || (Array.isArray(p.images) ? p.images[0] : '');
                const inStock = (p.stock ?? 1) > 0;
                return (
                  <label
                    key={pid}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                      checked ? 'border-teal-500 bg-teal-500/8' : 'hover:border-teal-500/35'
                    }`}
                    style={!checked ? { borderColor: 'var(--border)' } : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(pid)}
                    />
                    {img ? (
                      <img
                        src={img}
                        alt={title}
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                        style={{ borderColor: 'var(--border)' }}
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-slate-500/10 flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5 opacity-45" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold truncate">{title}</p>
                      <p className="text-[11px] opacity-65 truncate">{p.category || storeName}</p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-xs font-extrabold">
                        {isAr ? `${Number(p.price || 0).toFixed(2)} ر.س` : `SAR ${Number(p.price || 0).toFixed(2)}`}
                      </p>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          inStock
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-600'
                        }`}
                      >
                        {inStock ? (isAr ? 'متوفر' : 'In Stock') : isAr ? 'نفد' : 'Out'}
                      </span>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* Step 2 & 3: Compose Message + Message Preview */}
        <div className="lg:col-span-4 space-y-4">
          <div className="wac-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-extrabold flex items-center justify-center">
                2
              </span>
              <h3 className="text-sm font-extrabold">
                {isAr ? 'صياغة رسالة المشاركة' : 'Compose Message'}
              </h3>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={customIntro}
              onChange={(e) => setCustomIntro(e.target.value)}
              className="wac-input"
              placeholder={isAr ? 'مقدمة رسالة المشاركة...' : 'Share message introduction...'}
            />
            <div className="flex items-center justify-between text-[11px] opacity-65">
              <span>{isAr ? 'تُضاف المنتجات المختارة ورابط المتجر تلقائيًا' : 'Selected products & store link auto-appended'}</span>
              <span>{composedMessage.length} / 1000</span>
            </div>
          </div>

          <div className="wac-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-extrabold flex items-center justify-center">
                3
              </span>
              <h3 className="text-sm font-extrabold">
                {isAr ? 'معاينة الرسالة (واتساب)' : 'Message Preview (WhatsApp)'}
              </h3>
            </div>

            <div className="wac-chat-canvas">
              <div className="wac-chat-bubble space-y-2">
                <p>{customIntro}</p>
                {selectedProducts.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedProducts.map((p) => {
                      const title = isAr ? p.nameAr || p.name : p.name || p.nameAr;
                      const img = p.image || (Array.isArray(p.images) ? p.images[0] : '');
                      return (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 p-2 rounded-lg bg-white/70 dark:bg-black/20"
                        >
                          {img ? (
                            <img src={img} alt={title} className="w-9 h-9 rounded object-cover shrink-0" />
                          ) : null}
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{title}</p>
                            <p className="text-[11px] opacity-80">
                              {isAr ? `${Number(p.price || 0).toFixed(2)} ر.س` : `SAR ${Number(p.price || 0).toFixed(2)}`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                <p className="text-xs underline break-all">{storeLink}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Quick Share + Honest Note */}
        <div className="lg:col-span-3 space-y-4">
          <div className="wac-card p-5 space-y-2.5">
            <h3 className="text-sm font-extrabold">{isAr ? 'مشاركة سريعة' : 'Quick Share'}</h3>
            <button
              type="button"
              disabled={sensitive.hasSensitiveData || !composedMessage.trim()}
              onClick={() => setCustomerPickerOpen(true)}
              className="w-full p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
              style={{ borderColor: 'var(--border)' }}
            >
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'مشاركة مع عميل محدد' : 'Share to a Customer'}</span>
            </button>

            <button
              type="button"
              disabled={!shareLinkCheck.ok}
              onClick={handleCopyShareLink}
              className="w-full p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
              style={{ borderColor: 'var(--border)' }}
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Link2 className="w-4 h-4 text-teal-600" />}
              <span>
                {copiedLink
                  ? isAr ? 'تم نسخ الرابط' : 'Link Copied'
                  : isAr ? 'نسخ رابط واتساب' : 'Copy WhatsApp Link'}
              </span>
            </button>

            <button
              type="button"
              disabled={!shareLinkCheck.ok}
              onClick={() =>
                onGenerateShareQr({
                  allowRecipientless: true,
                  message: composedMessage,
                  isMarketing: false,
                  marketingConsentConfirmed: true,
                })
              }
              className="w-full p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45 disabled:opacity-45"
              style={{ borderColor: 'var(--border)' }}
            >
              <QrCode className="w-4 h-4 text-teal-600" />
              <span>{isAr ? 'إنشاء رمز QR' : 'Generate QR Code'}</span>
            </button>

            <button
              type="button"
              onClick={handleShareStoreLink}
              className="w-full p-3 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer hover:border-teal-500/45"
              style={{ borderColor: 'var(--border)' }}
            >
              <Share2 className="w-4 h-4 text-teal-600" />
              <span>{isAr ? 'مشاركة رابط المتجر' : 'Share Store Link'}</span>
            </button>
          </div>

          <div className="wac-note-card p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-xs">
              <Info className="w-4 h-4 shrink-0" />
              <span>{isAr ? 'ملاحظة مهمة' : 'Note'}</span>
            </div>
            <p className="text-xs leading-relaxed opacity-85">
              {isAr
                ? 'سيتم فتح تطبيق واتساب بالرسالة جاهزة للمراجعة. يمكنك تعديلها والضغط على إرسال بنفسك.'
                : "You'll open WhatsApp with the message ready to send. You can review and send it yourself."}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="wac-card p-4 flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => setSelectedIds([])}
          className="px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
          style={{ borderColor: 'var(--border)' }}
        >
          {isAr ? 'إلغاء التحديد' : 'Clear'}
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!shareLinkCheck.ok}
            onClick={() =>
              onGenerateShareQr({
                allowRecipientless: true,
                message: composedMessage,
                isMarketing: false,
                marketingConsentConfirmed: true,
              })
            }
            className="px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--border)' }}
          >
            <QrCode className="w-4 h-4" />
            <span>{isAr ? 'رمز QR' : 'QR Code'}</span>
          </button>

          <button
            type="button"
            disabled={!shareLinkCheck.ok}
            onClick={() =>
              onOpenShareWhatsApp({
                allowRecipientless: true,
                message: composedMessage,
                isMarketing: false,
                marketingConsentConfirmed: true,
              })
            }
            className="wac-cta-wa px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
          </button>
        </div>
      </div>

      {/* Share to Customer Modal (Enforces DNC & Marketing Consent) */}
      <WaCenterDialog
        isOpen={customerPickerOpen}
        onClose={() => setCustomerPickerOpen(false)}
        title={isAr ? 'مشاركة المنتجات مع عميل' : 'Share Products to a Customer'}
        isAr={isAr}
        size="sm"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          <select
            value={pickedCustomerId}
            onChange={(e) => {
              setPickedCustomerId(e.target.value);
              setConsentConfirmed(false);
            }}
            className="wac-input"
          >
            <option value="">{isAr ? '-- اختر عميلاً --' : '-- Choose a customer --'}</option>
            {customers
              .filter((c) => c.phone_valid && !c.is_suppressed)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.phone_formatted}
                  {c.marketing_consent ? (isAr ? ' (موافق)' : ' (Opted In)') : ''}
                </option>
              ))}
          </select>

          {pickedCustomer && !pickedCustomer.marketing_consent ? (
            <label className="flex items-start gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {isAr
                  ? 'أؤكد وجود موافقة مسبقة من العميل على استلام مشاركات المنتجات والعروض.'
                  : 'I confirm this customer gave prior consent to receive product/offer shares.'}
              </span>
            </label>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCustomerPickerOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={
                !pickedCustomer ||
                (!pickedCustomer.marketing_consent && !consentConfirmed)
              }
              onClick={async () => {
                if (!pickedCustomer) return;
                await onOpenShareWhatsApp({
                  phone: pickedCustomer.phone_normalized,
                  allowRecipientless: false,
                  message: composedMessage,
                  customerName: pickedCustomer.name,
                  customerId: pickedCustomer.id,
                  isMarketing: mode === 'offer' || mode === 'new_arrivals',
                  marketingConsentConfirmed: pickedCustomer.marketing_consent || consentConfirmed,
                });
                setCustomerPickerOpen(false);
              }}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
            </button>
          </div>
        </div>
      </WaCenterDialog>
    </div>
  );
};
