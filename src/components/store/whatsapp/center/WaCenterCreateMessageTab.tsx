import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bold,
  Bookmark,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  Italic,
  Layers,
  Link2,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Package,
  Phone,
  QrCode,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smile,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import {
  SUPPORTED_WHATSAPP_VARIABLES,
  buildOfficialWhatsAppLink,
  detectSensitiveInfo,
  interpolateWhatsAppTemplate,
  normalizeAndValidateWhatsAppPhone,
} from '../../../../utils/whatsappLink';
import type {
  WaCenterCustomer,
  WaCenterOrder,
  WaCenterSettings,
  WaCenterTemplate,
} from '../../../../services/whatsappCenterService';
import { WaCenterDialog } from './WaCenterDialog';

export interface CreateMessageSeed {
  mode?: 'customer' | 'order' | 'manual';
  customerId?: string | null;
  customerName?: string;
  phone?: string;
  orderId?: string | null;
  orderNumber?: string;
  orderTotal?: string | number;
  trackingUrl?: string;
  productName?: string;
  productUrl?: string;
  messageType?: 'orders' | 'follow_ups' | 'products' | 'payment' | 'marketing' | 'others';
  content?: string;
  templateId?: string | null;
}

interface Props {
  isAr: boolean;
  storeName: string;
  storeLink: string;
  settings: WaCenterSettings | null;
  customers: WaCenterCustomer[];
  orders: WaCenterOrder[];
  templates: WaCenterTemplate[];
  seed: CreateMessageSeed | null;
  onConsumeSeed: () => void;
  onOpenWhatsApp: (payload: {
    phone: string;
    message: string;
    messageType: 'orders' | 'follow_ups' | 'products' | 'payment' | 'marketing' | 'others';
    isMarketing: boolean;
    customerName: string;
    customerId?: string | null;
    orderId?: string | null;
    orderNumber?: string | null;
    templateId?: string | null;
    marketingConsentConfirmed: boolean;
    saveTemplate?: { title: string; category: string } | null;
    createReminder?: { dueAt: string; details: string; notes: string } | null;
  }) => Promise<void>;
  onGenerateQr: (payload: {
    phone: string;
    message: string;
    messageType: 'orders' | 'follow_ups' | 'products' | 'payment' | 'marketing' | 'others';
    isMarketing: boolean;
    customerName: string;
    marketingConsentConfirmed: boolean;
  }) => Promise<void>;
  onSaveTemplateOnly: (payload: {
    title: string;
    category: string;
    content: string;
    isMarketing: boolean;
  }) => Promise<void>;
}

const QUICK_EMOJIS = ['👋', '💚', '📦', '🚚', '✅', '🎉', '🛍️', '⭐', '🙏', '✨', '📞', '💳'];

/**
 * Safely renders WhatsApp *bold* and _italic_ inline markers into React nodes (XSS-safe).
 */
function renderWhatsAppFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*[^*\n]+\*|_[^_\n]+_)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(1, -1)}
        </strong>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const WaCenterCreateMessageTab: React.FC<Props> = ({
  isAr,
  storeName,
  storeLink,
  settings,
  customers,
  orders,
  templates,
  seed,
  onConsumeSeed,
  onOpenWhatsApp,
  onGenerateQr,
  onSaveTemplateOnly,
}) => {
  const defaultCc = settings?.default_country_code || '966';
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [recipientMode, setRecipientMode] = useState<'customer' | 'order' | 'manual'>('customer');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualName, setManualName] = useState('');

  const [messageType, setMessageType] = useState<
    'orders' | 'follow_ups' | 'products' | 'payment' | 'marketing' | 'others'
  >('orders');
  const [internalTitle, setInternalTitle] = useState('');
  const [content, setContent] = useState('');
  const [previousContent, setPreviousContent] = useState<string | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [marketingConsentConfirmed, setMarketingConsentConfirmed] = useState(false);

  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [setReminder, setSetReminder] = useState(false);
  const [reminderDue, setReminderDue] = useState('');
  const [reminderNote, setReminderNote] = useState('');

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [showAllVariables, setShowAllVariables] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedTplFlash, setSavedTplFlash] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!seed) return;
    if (seed.mode) setRecipientMode(seed.mode);
    if (seed.customerId) setSelectedCustomerId(seed.customerId);
    if (seed.orderId) setSelectedOrderId(seed.orderId);
    if (seed.phone) setManualPhone(seed.phone);
    if (seed.customerName) setManualName(seed.customerName);
    if (seed.messageType) setMessageType(seed.messageType);
    if (seed.content) setContent(seed.content);
    if (seed.templateId !== undefined) setActiveTemplateId(seed.templateId || null);
    onConsumeSeed();
  }, [seed, onConsumeSeed]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );
  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId],
  );

  const effectivePhone =
    recipientMode === 'customer'
      ? selectedCustomer?.phone || manualPhone
      : recipientMode === 'order'
        ? selectedOrder?.customer_phone || manualPhone
        : manualPhone;

  const effectiveName =
    recipientMode === 'customer'
      ? selectedCustomer?.name || manualName
      : recipientMode === 'order'
        ? selectedOrder?.customer_name || manualName
        : manualName;

  const phoneCheck = useMemo(
    () => normalizeAndValidateWhatsAppPhone(effectivePhone, defaultCc),
    [effectivePhone, defaultCc],
  );

  const matchedCustomerByPhone = useMemo(() => {
    if (!phoneCheck.valid) return selectedCustomer;
    return customers.find((c) => c.phone_normalized === phoneCheck.digits) || selectedCustomer;
  }, [customers, phoneCheck, selectedCustomer]);

  const isSuppressed = Boolean(
    matchedCustomerByPhone?.is_suppressed ||
      (recipientMode === 'order' && selectedOrder?.is_suppressed),
  );
  const hasStoredConsent = Boolean(matchedCustomerByPhone?.marketing_consent);
  const isMarketing = messageType === 'marketing';

  const resolvedMessage = useMemo(() => {
    const orderTotalStr = selectedOrder
      ? `${selectedOrder.currency} ${selectedOrder.total_amount.toFixed(2)}`
      : '';
    const trackingUrl = selectedOrder?.tracking_number
      ? `${storeLink}/track/${encodeURIComponent(selectedOrder.tracking_number)}`
      : '';
    return interpolateWhatsAppTemplate(content, {
      customer_name: effectiveName || (isAr ? 'عميلنا العزيز' : 'Valued Customer'),
      order_number: selectedOrder ? `#${selectedOrder.order_number}` : '',
      order_total: orderTotalStr,
      tracking_url: trackingUrl,
      store_name: storeName,
      store_link: storeLink,
    });
  }, [content, effectiveName, selectedOrder, storeName, storeLink, isAr]);

  const sensitiveCheck = useMemo(() => detectSensitiveInfo(resolvedMessage), [resolvedMessage]);

  const previewLink = useMemo(
    () =>
      buildOfficialWhatsAppLink({
        phone: effectivePhone,
        message: resolvedMessage,
        defaultCountryCode: defaultCc,
      }),
    [effectivePhone, resolvedMessage, defaultCc],
  );

  const previewTimeLabel = useMemo(() => {
    try {
      return new Date().toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return '10:24 AM';
    }
  }, [isAr]);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const before = content.slice(0, start);
    const after = content.slice(end);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before) && !/^[.,!?]/.test(snippet);
    const inserted = `${needsLeadingSpace ? ' ' : ''}${snippet}`;
    const next = `${before}${inserted}${after}`.slice(0, 1000);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = Math.min(start + inserted.length, next.length);
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelectionFormat = (marker: '*' | '_') => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prev ? ' ' : ''}${marker}${isAr ? 'نص' : 'text'}${marker}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || (isAr ? 'نص' : 'text');
    const before = content.slice(0, start);
    const after = content.slice(end);
    const wrapped = `${marker}${selected}${marker}`;
    const next = `${before}${wrapped}${after}`.slice(0, 1000);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + 1, start + 1 + selected.length);
    });
  };

  const appendOptOutFooter = () => {
    const footer = isAr
      ? settings?.opt_out_footer_ar || 'للإلغاء من رسائل العروض، يرجى الرد بكلمة: إيقاف.'
      : settings?.opt_out_footer_en || 'Reply STOP to opt out of promotional messages.';
    setContent((prev) => (prev.includes(footer) ? prev : `${prev.trim()}\n\n${footer}`.slice(0, 1000)));
  };

  const handleSmartImprove = () => {
    setPreviousContent(content);
    const trimmed = content.trim();

    if (!trimmed) {
      const starterMap: Record<typeof messageType, { en: string; ar: string }> = {
        orders: {
          en: `Hello {{customer_name}} 👋\n\nYour order ({{order_number}}) is now being prepared and will be shipped soon.\n\nThank you for shopping with *${storeName}*! 💚`,
          ar: `مرحباً {{customer_name}} 👋\n\nطلبك رقم ({{order_number}}) قيد التجهيز الآن وسيتم شحنه قريباً.\n\nشكراً لتسوقك من *${storeName}*! 💚`,
        },
        payment: {
          en: `Hello {{customer_name}} 👋\n\nWe're following up regarding payment for your order ({{order_number}}) totaling {{order_total}}.\n\nPlease let us know if you need any assistance. Thank you! 💚`,
          ar: `مرحباً {{customer_name}} 👋\n\nنتابع معك بخصوص إتمام الدفع لطلبك رقم ({{order_number}}) بإجمالي {{order_total}}.\n\nيسعدنا مساعدتك في أي وقت! 💚`,
        },
        follow_ups: {
          en: `Hello {{customer_name}} 👋\n\nWe hope you're enjoying your recent experience with *${storeName}*. Let us know if we can help with anything else!\n\nThank you! 💚`,
          ar: `مرحباً {{customer_name}} 👋\n\nنتمنى أن تكون تجربتك مع *${storeName}* رائعة. يسعدنا خدمتك في أي وقت!\n\nشكراً لك! 💚`,
        },
        products: {
          en: `Hello {{customer_name}} 👋\n\nCheck out *{{product_name}}* now available at *${storeName}*:\n{{product_url}}\n\nLet us know if you'd like to reserve yours! 🛍️`,
          ar: `مرحباً {{customer_name}} 👋\n\nتعرّف على *{{product_name}}* المتوفر الآن في *${storeName}*:\n{{product_url}}\n\nيسعدنا خدمتك في أي وقت! 🛍️`,
        },
        marketing: {
          en: `Hello {{customer_name}} ✨\n\nSpecial offers are live now at *${storeName}*! Explore the latest collection here:\n{{store_link}}\n\n${settings?.opt_out_footer_en || 'Reply STOP to opt out of promotional messages.'}`,
          ar: `مرحباً {{customer_name}} ✨\n\nعروض مميزة متوفرة الآن في *${storeName}*! تصفح أحدث المنتجات هنا:\n{{store_link}}\n\n${settings?.opt_out_footer_ar || 'للإلغاء من رسائل العروض، يرجى الرد بكلمة: إيقاف.'}`,
        },
        others: {
          en: `Hello {{customer_name}} 👋\n\nThank you for reaching out to *${storeName}*. How can we assist you today? 💚`,
          ar: `مرحباً {{customer_name}} 👋\n\nشكراً لتواصلك مع *${storeName}*. كيف يمكننا مساعدتك اليوم؟ 💚`,
        },
      };
      setContent(isAr ? starterMap[messageType].ar : starterMap[messageType].en);
      return;
    }

    // Polish existing draft cleanly without altering variables
    let polished = trimmed.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n');
    const hasGreeting = /^(hello|hi|hey|dear|مرحبا|مرحباً|أهلا|أهلاً|السلام)/i.test(polished);
    if (!hasGreeting) {
      polished = isAr
        ? `مرحباً {{customer_name}} 👋\n\n${polished}`
        : `Hello {{customer_name}} 👋\n\n${polished}`;
    }
    const hasClosing = /(thank|thanks|regards|شكر|تحيات|يسعدنا)/i.test(polished);
    if (!hasClosing) {
      polished = isAr
        ? `${polished}\n\nشكراً لتسوقك معنا! 💚`
        : `${polished}\n\nThank you for shopping with us! 💚`;
    }
    setContent(polished.slice(0, 1000));
  };

  const canLaunch =
    phoneCheck.valid &&
    resolvedMessage.trim().length > 0 &&
    !sensitiveCheck.hasSensitiveData &&
    !isSuppressed &&
    (!isMarketing || hasStoredConsent || marketingConsentConfirmed);

  const handleClear = () => {
    setInternalTitle('');
    setContent('');
    setPreviousContent(null);
    setActiveTemplateId(null);
    setSaveAsTemplate(false);
    setSetReminder(false);
    setReminderDue('');
    setReminderNote('');
  };

  const handleCopyMessage = async () => {
    if (!resolvedMessage.trim()) return;
    try {
      await navigator.clipboard.writeText(resolvedMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleCopyLink = async () => {
    if (!previewLink.ok || !previewLink.url) return;
    try {
      await navigator.clipboard.writeText(previewLink.url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const handleSubmitOpen = async () => {
    if (!canLaunch || submitting) return;
    setSubmitting(true);
    try {
      await onOpenWhatsApp({
        phone: phoneCheck.digits,
        message: resolvedMessage,
        messageType,
        isMarketing,
        customerName: effectiveName,
        customerId: matchedCustomerByPhone?.id || selectedOrder?.customer_id || null,
        orderId: selectedOrder?.id || null,
        orderNumber: selectedOrder?.order_number || null,
        templateId: activeTemplateId,
        marketingConsentConfirmed: hasStoredConsent || marketingConsentConfirmed,
        saveTemplate: saveAsTemplate
          ? {
              title: internalTitle.trim() || (isAr ? 'قالب رسالة جديد' : 'New Message Template'),
              category: messageType,
            }
          : null,
        createReminder: setReminder
          ? {
              dueAt: reminderDue,
              details: internalTitle.trim() || (isAr ? 'متابعة رسالة واتساب' : 'WhatsApp follow-up'),
              notes: reminderNote.trim(),
            }
          : null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSaveTemplate = async () => {
    if (!content.trim()) return;
    await onSaveTemplateOnly({
      title: internalTitle.trim() || (isAr ? 'قالب بدون عنوان' : 'Untitled Template'),
      category: messageType,
      content: content.trim(),
      isMarketing,
    });
    setSavedTplFlash(true);
    setTimeout(() => setSavedTplFlash(false), 1800);
  };

  const MessageTypeIcon =
    messageType === 'orders'
      ? Package
      : messageType === 'payment'
        ? CreditCard
        : messageType === 'follow_ups'
          ? CalendarClock
          : messageType === 'products'
            ? Tag
            : messageType === 'marketing'
              ? Megaphone
              : MessageCircle;

  const visibleVariables = showAllVariables
    ? SUPPORTED_WHATSAPP_VARIABLES
    : SUPPORTED_WHATSAPP_VARIABLES.slice(0, 3);

  const chevronClass = `w-4 h-4 opacity-45 shrink-0 ${isAr ? 'rotate-180' : ''}`;

  return (
    <div className="space-y-4">
      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Unified Form Card (Steps 1, 2, 3) */}
        <div className="lg:col-span-8 wac-card p-5 sm:p-6 space-y-6">
          {/* Step 1: Select Recipient */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="wac-step-badge">1</span>
              <h3 className="text-[15px] font-extrabold tracking-tight">
                {isAr ? 'اختيار المستلم' : 'Select Recipient'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'customer' as const, icon: User, label: isAr ? 'عميل' : 'Customer' },
                { id: 'order' as const, icon: ShoppingBag, label: isAr ? 'طلب' : 'Order' },
                { id: 'manual' as const, icon: Phone, label: isAr ? 'رقم مباشر' : 'Direct Phone' },
              ].map((m) => {
                const active = recipientMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-active={active ? 'true' : 'false'}
                    onClick={() => setRecipientMode(m.id)}
                    className="wac-radio-card"
                  >
                    <span className="wac-radio-dot" aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {recipientMode === 'customer' ? (
              <div className="wac-input-icon-wrap">
                <span className="wac-input-icon-lead">
                  <User className="w-4 h-4" />
                </span>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="wac-input wac-input-with-icon"
                >
                  <option value="">
                    {isAr ? '-- اختر عميلاً من المتجر --' : '-- Select a store customer --'}
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}  —  {c.phone_formatted || c.phone}
                      {c.is_suppressed ? (isAr ? ' (قائمة عدم التواصل)' : ' (Do Not Contact)') : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : recipientMode === 'order' ? (
              <div className="wac-input-icon-wrap">
                <span className="wac-input-icon-lead">
                  <ShoppingBag className="w-4 h-4" />
                </span>
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="wac-input wac-input-with-icon"
                >
                  <option value="">
                    {isAr ? '-- اختر طلبًا من المتجر --' : '-- Select a store order --'}
                  </option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.order_number} · {o.customer_name} ({o.phone_formatted || o.customer_phone}) · {o.currency}{' '}
                      {o.total_amount.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="wac-input-icon-wrap">
                  <span className="wac-input-icon-lead">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder={isAr ? 'اسم العميل (اختياري)' : 'Customer name (optional)'}
                    className="wac-input wac-input-with-icon"
                  />
                </div>
                <div className="wac-input-icon-wrap">
                  <span className="wac-input-icon-lead">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    type="tel"
                    dir="ltr"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="+966 5X XXX XXXX"
                    className="wac-input wac-input-with-icon"
                  />
                </div>
              </div>
            )}

            {/* Live Validation & Compliance Status */}
            {effectivePhone ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {phoneCheck.valid ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {effectiveName ? <span className="font-extrabold">{effectiveName} ·</span> : null}
                    <span dir="ltr">{phoneCheck.formatted}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? 'رقم الهاتف غير صالح — يرجى التحقق من الرقم ورمز الدولة'
                        : 'Invalid phone number — check digits and country code'}
                    </span>
                  </span>
                )}

                {matchedCustomerByPhone && matchedCustomerByPhone.whatsapp_opens_count > 0 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? `تم فتح واتساب سابقًا: ${matchedCustomerByPhone.whatsapp_opens_count} مرة`
                        : `Previous WhatsApp opens: ${matchedCustomerByPhone.whatsapp_opens_count}`}
                    </span>
                  </span>
                ) : null}
              </div>
            ) : null}

            {/* Rule 3 & 4: Do Not Contact Blocker */}
            {isSuppressed ? (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {isAr
                    ? 'تم حظر التواصل: هذا الرقم مدرج في قائمة عدم التواصل (Do Not Contact) الخاصة بالمتجر.'
                    : 'Blocked: This phone number is on the store Do Not Contact (Suppression) List.'}
                </span>
              </div>
            ) : null}
          </section>

          <div className="wac-divider" />

          {/* Step 2: Message Details */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="wac-step-badge">2</span>
              <h3 className="text-[15px] font-extrabold tracking-tight">
                {isAr ? 'تفاصيل الرسالة' : 'Message Details'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold opacity-75">
                  {isAr ? 'نوع الرسالة' : 'Message Type'}
                </label>
                <div className="wac-input-icon-wrap">
                  <span className="wac-input-icon-lead">
                    <MessageTypeIcon className="w-4 h-4" />
                  </span>
                  <select
                    value={messageType}
                    onChange={(e) => setMessageType(e.target.value as any)}
                    className="wac-input wac-input-with-icon"
                  >
                    <option value="orders">{isAr ? 'تحديث طلب' : 'Order Update'}</option>
                    <option value="payment">{isAr ? 'متابعة دفع' : 'Payment Update'}</option>
                    <option value="follow_ups">{isAr ? 'متابعة عميل' : 'Customer Follow-up'}</option>
                    <option value="products">{isAr ? 'مشاركة منتج' : 'Product Sharing'}</option>
                    <option value="marketing">{isAr ? 'رسالة تسويقية (تتطلب موافقة)' : 'Marketing (Consent Required)'}</option>
                    <option value="others">{isAr ? 'أخرى' : 'Other'}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold opacity-75">
                  {isAr ? 'عنوان داخلي (اختياري)' : 'Internal Title (Optional)'}
                </label>
                <input
                  type="text"
                  value={internalTitle}
                  onChange={(e) => setInternalTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: إشعار تجهيز الطلب' : 'e.g. Order Preparation Notice'}
                  className="wac-input"
                />
              </div>
            </div>

            {/* Rule 3: Marketing Consent Gate */}
            {isMarketing ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2">
                <div className="flex items-start gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'الرسائل التسويقية تتطلب موافقة مسبقة من العميل مع توفير خيار إلغاء الاشتراك.'
                      : 'Marketing messages require prior customer consent and an opt-out option.'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasStoredConsent || marketingConsentConfirmed}
                      disabled={hasStoredConsent}
                      onChange={(e) => setMarketingConsentConfirmed(e.target.checked)}
                    />
                    <span>
                      {hasStoredConsent
                        ? isAr
                          ? 'موافقة العميل التسويقية مسجلة في المتجر'
                          : 'Customer marketing consent is recorded on file'
                        : isAr
                          ? 'أؤكد أن هذا العميل وافق مسبقًا على استلام رسائل تسويقية'
                          : 'I confirm this customer gave prior consent to marketing messages'}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={appendOptOutFooter}
                    className="text-xs font-bold text-teal-700 dark:text-teal-300 underline cursor-pointer"
                  >
                    {isAr ? '+ إضافة نص إلغاء الاشتراك' : '+ Append Opt-Out Text'}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Message Content Label + Use Template Button */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold opacity-80">
                  {isAr ? 'محتوى الرسالة' : 'Message Content'}
                </label>
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500/60 hover:bg-teal-500/5 transition"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Layers className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-teal-700 dark:text-teal-300">
                    {isAr ? 'استخدام قالب' : 'Use Template'}
                  </span>
                </button>
              </div>

              {/* Unified Rich Message Composer Box */}
              <div className="wac-composer-box">
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    rows={5}
                    maxLength={1000}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مرحبًا {{customer_name}}، طلبك رقم {{order_number}} قيد التجهيز الآن...'
                        : 'Hello {{customer_name}}, your order ({{order_number}}) is now being prepared...'
                    }
                    className="w-full px-4 pt-3.5 pb-7 bg-transparent text-sm leading-relaxed outline-none resize-y min-h-[132px]"
                  />
                  <span className="absolute bottom-2 end-3 text-[11px] font-semibold opacity-55 tabular-nums pointer-events-none">
                    {content.length} / 1000
                  </span>
                </div>

                {/* Attached Formatting & Variable Toolbar */}
                <div className="wac-composer-toolbar">
                  <button
                    type="button"
                    onClick={() => wrapSelectionFormat('*')}
                    className="wac-fmt-btn"
                    title={isAr ? 'عريض (*نص*)' : 'Bold (*text*)'}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelectionFormat('_')}
                    className="wac-fmt-btn"
                    title={isAr ? 'مائل (_نص_)' : 'Italic (_text_)'}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertAtCursor('{{store_link}}')}
                    className="wac-fmt-btn"
                    title={isAr ? 'إدراج رابط المتجر' : 'Insert Store Link'}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Quick Emoji Picker */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setEmojiOpen((o) => !o)}
                      className="wac-fmt-btn"
                      title={isAr ? 'إدراج رمز تعبيري' : 'Insert Emoji'}
                    >
                      <Smile className="w-3.5 h-3.5" />
                    </button>
                    {emojiOpen ? (
                      <div
                        className="absolute bottom-9 start-0 z-30 wac-card p-2 grid grid-cols-6 gap-1 shadow-lg min-w-[192px]"
                        onMouseLeave={() => setEmojiOpen(false)}
                      >
                        {QUICK_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              insertAtCursor(em);
                              setEmojiOpen(false);
                            }}
                            className="w-7 h-7 rounded-lg hover:bg-teal-500/12 flex items-center justify-center text-base cursor-pointer transition"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <span className="w-px h-4 bg-current opacity-15 mx-1" />

                  {visibleVariables.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertAtCursor(v.token)}
                      className="wac-pill-chip"
                      title={isAr ? v.labelAr : v.labelEn}
                    >
                      {v.token}
                    </button>
                  ))}

                  {SUPPORTED_WHATSAPP_VARIABLES.length > 3 ? (
                    <button
                      type="button"
                      onClick={() => setShowAllVariables((s) => !s)}
                      className="wac-fmt-btn"
                      title={
                        showAllVariables
                          ? isAr ? 'إخفاء المتغيرات الإضافية' : 'Show fewer variables'
                          : isAr ? 'عرض جميع المتغيرات' : 'Show all variables'
                      }
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Rule 6: Sensitive Information Blocker */}
              {sensitiveCheck.hasSensitiveData ? (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'تم اكتشاف معلومات حساسة (كلمة مرور، رمز تحقق، رقم بطاقة أو رمز سري). يرجى إزالتها قبل إنشاء رابط واتساب.'
                      : 'Sensitive information detected (password, OTP, card number, or secret token). Remove it before generating a WhatsApp link.'}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          <div className="wac-divider" />

          {/* Step 3: Options */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span className="wac-step-badge">3</span>
              <h3 className="text-[15px] font-extrabold tracking-tight">
                {isAr ? 'خيارات إضافية' : 'Options'}
              </h3>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={saveAsTemplate}
                  data-checked={saveAsTemplate ? 'true' : 'false'}
                  onClick={() => setSaveAsTemplate((v) => !v)}
                  className="wac-switch"
                >
                  <span className="wac-switch-thumb" />
                </button>
                <span
                  onClick={() => setSaveAsTemplate((v) => !v)}
                  className="text-xs font-bold cursor-pointer select-none"
                >
                  {isAr ? 'حفظ هذه الرسالة كقالب' : 'Save this message as a template'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={setReminder}
                  data-checked={setReminder ? 'true' : 'false'}
                  onClick={() => setSetReminder((v) => !v)}
                  className="wac-switch"
                >
                  <span className="wac-switch-thumb" />
                </button>
                <span
                  onClick={() => setSetReminder((v) => !v)}
                  className="text-xs font-bold cursor-pointer select-none"
                >
                  {isAr ? 'إنشاء تذكير متابعة للتاجر' : 'Set a follow-up reminder'}
                </span>
              </div>
            </div>

            {setReminder ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="datetime-local"
                  value={reminderDue}
                  onChange={(e) => setReminderDue(e.target.value)}
                  className="wac-input"
                />
                <input
                  type="text"
                  value={reminderNote}
                  onChange={(e) => setReminderNote(e.target.value)}
                  placeholder={isAr ? 'ملاحظة التذكير...' : 'Reminder note...'}
                  className="wac-input"
                />
              </div>
            ) : null}
          </section>
        </div>

        {/* Right Unified Sticky Card (Message Preview + Message Tools) */}
        <div className="lg:col-span-4 wac-card p-5 space-y-5 lg:sticky lg:top-4">
          {/* Message Preview */}
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-teal-600" />
                <h3 className="text-[15px] font-extrabold tracking-tight">
                  {isAr ? 'معاينة الرسالة' : 'Message Preview'}
                </h3>
              </div>
              <p className="text-xs opacity-65">
                {isAr
                  ? 'شاهد كيف ستظهر الرسالة داخل واتساب قبل الإرسال اليدوي.'
                  : 'See how your message will look on WhatsApp.'}
              </p>
            </div>

            <div className="wac-chat-canvas-wa">
              <div className="wac-chat-bubble-wa">
                {resolvedMessage.trim() ? (
                  <div>{renderWhatsAppFormattedText(resolvedMessage)}</div>
                ) : (
                  <span className="opacity-55 italic text-xs">
                    {isAr
                      ? 'اكتب محتوى الرسالة لعرض المعاينة...'
                      : 'Type your message to preview it here...'}
                  </span>
                )}
                <div className="flex items-center justify-end gap-1.5 mt-1.5 text-[10px] opacity-60 font-semibold">
                  <span>{previewTimeLabel}</span>
                  <span>·</span>
                  <span>{isAr ? 'مسودة' : 'Draft'}</span>
                </div>
              </div>
              <p className="text-[10px] opacity-60 mt-2.5 text-center font-semibold">
                {isAr
                  ? 'معاينة مسبقة · الإرسال يتم يدويًا داخل واتساب'
                  : 'Draft preview · Send manually inside WhatsApp'}
              </p>
            </div>
          </div>

          <div className="wac-divider" />

          {/* Message Tools */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <h3 className="text-[15px] font-extrabold tracking-tight">
                  {isAr ? 'أدوات الرسالة' : 'Message Tools'}
                </h3>
              </div>
              {previousContent !== null ? (
                <button
                  type="button"
                  onClick={() => {
                    setContent(previousContent);
                    setPreviousContent(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-600 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isAr ? 'تراجع' : 'Undo'}</span>
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleSmartImprove}
              className="wac-tool-row wac-tool-row-ai"
            >
              <span className="inline-flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-300" />
                <span>
                  {content.trim()
                    ? isAr ? 'تحسين صياغة الرسالة' : 'Improve Message with AI'
                    : isAr ? 'إنشاء صياغة جاهزة' : 'Draft Message with AI'}
                </span>
              </span>
              <ChevronRight className={chevronClass} />
            </button>

            <button
              type="button"
              disabled={!content.trim()}
              onClick={handleQuickSaveTemplate}
              className="wac-tool-row"
            >
              <span className="inline-flex items-center gap-2.5">
                {savedTplFlash ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Bookmark className="w-4 h-4 text-teal-600" />
                )}
                <span>
                  {savedTplFlash
                    ? isAr ? 'تم الحفظ كقالب' : 'Saved as Template'
                    : isAr ? 'حفظ كقالب' : 'Save as Template'}
                </span>
              </span>
              <ChevronRight className={chevronClass} />
            </button>

            <button
              type="button"
              disabled={!resolvedMessage.trim()}
              onClick={handleCopyMessage}
              className="wac-tool-row"
            >
              <span className="inline-flex items-center gap-2.5">
                {copiedMsg ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4 text-teal-600" />
                )}
                <span>
                  {copiedMsg
                    ? isAr ? 'تم النسخ' : 'Copied!'
                    : isAr ? 'نسخ الرسالة' : 'Copy Message'}
                </span>
              </span>
              <ChevronRight className={chevronClass} />
            </button>

            <button
              type="button"
              disabled={!canLaunch}
              onClick={() =>
                onGenerateQr({
                  phone: phoneCheck.digits,
                  message: resolvedMessage,
                  messageType,
                  isMarketing,
                  customerName: effectiveName,
                  marketingConsentConfirmed: hasStoredConsent || marketingConsentConfirmed,
                })
              }
              className="wac-tool-row"
            >
              <span className="inline-flex items-center gap-2.5">
                <QrCode className="w-4 h-4 text-teal-600" />
                <span>{isAr ? 'إنشاء رمز QR للرابط' : 'Generate QR Code'}</span>
              </span>
              <ChevronRight className={chevronClass} />
            </button>

            {previewLink.ok && previewLink.url ? (
              <button
                type="button"
                onClick={handleCopyLink}
                className="wac-tool-row"
              >
                <span className="inline-flex items-center gap-2.5">
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Link2 className="w-4 h-4 text-teal-600" />
                  )}
                  <span>
                    {copiedLink
                      ? isAr ? 'تم نسخ الرابط' : 'Link Copied!'
                      : isAr ? 'نسخ رابط wa.me الرسمي' : 'Copy Official wa.me Link'}
                  </span>
                </span>
                <ChevronRight className={chevronClass} />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="wac-card px-5 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={handleClear}
          className="px-4 py-2.5 rounded-xl border text-xs font-bold cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition"
          style={{ borderColor: 'var(--border)' }}
        >
          {isAr ? 'مسح' : 'Clear'}
        </button>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            disabled={!resolvedMessage.trim()}
            onClick={() => setPreviewModalOpen(true)}
            className="px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500/50 disabled:opacity-45 transition"
            style={{ borderColor: 'var(--border)' }}
          >
            <Eye className="w-4 h-4 text-teal-600" />
            <span>{isAr ? 'معاينة' : 'Preview'}</span>
          </button>

          <button
            type="button"
            disabled={!canLaunch || submitting}
            onClick={handleSubmitOpen}
            className="wac-cta-wa px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>
              {submitting
                ? isAr ? 'جاري التجهيز...' : 'Preparing...'
                : isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-85" />
          </button>
        </div>
      </div>

      {/* Full Preview Modal */}
      <WaCenterDialog
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={isAr ? 'معاينة رسالة واتساب' : 'WhatsApp Message Preview'}
        isAr={isAr}
        size="md"
      >
        <div className="space-y-4" dir={isAr ? 'rtl' : 'ltr'}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold opacity-75">
              {isAr ? 'المستلم:' : 'Recipient:'}{' '}
              <strong className="opacity-100">
                {effectiveName || (isAr ? 'غير محدد' : 'Not selected')}
              </strong>
            </span>
            {phoneCheck.valid ? (
              <span
                dir="ltr"
                className="px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold"
              >
                {phoneCheck.formatted}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 font-bold">
                {isAr ? 'لم يتم اختيار رقم صالح بعد' : 'Valid phone required to open'}
              </span>
            )}
          </div>

          <div className="wac-chat-canvas-wa">
            <div className="wac-chat-bubble-wa">
              {renderWhatsAppFormattedText(resolvedMessage)}
              <div className="flex items-center justify-end gap-1.5 mt-1.5 text-[10px] opacity-60 font-semibold">
                <span>{previewTimeLabel}</span>
                <span>·</span>
                <span>{isAr ? 'مسودة' : 'Draft'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPreviewModalOpen(false)}
              className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--border)' }}
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="button"
              disabled={!canLaunch || submitting}
              onClick={async () => {
                setPreviewModalOpen(false);
                await handleSubmitOpen();
              }}
              className="wac-cta-wa px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </WaCenterDialog>

      {/* Use Template Picker Modal */}
      <WaCenterDialog
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title={isAr ? 'اختيار قالب رسالة' : 'Choose a Message Template'}
        isAr={isAr}
        size="md"
      >
        <div className="space-y-3" dir={isAr ? 'rtl' : 'ltr'}>
          {templates.length === 0 ? (
            <p className="text-xs opacity-70 py-6 text-center">
              {isAr ? 'لا توجد قوالب محفوظة في هذا المتجر بعد.' : 'No saved templates in this store yet.'}
            </p>
          ) : (
            templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setContent(tpl.content);
                  setInternalTitle(tpl.title);
                  setActiveTemplateId(tpl.id);
                  if (tpl.is_marketing) setMessageType('marketing');
                  setTemplateModalOpen(false);
                }}
                className="w-full text-start p-3.5 rounded-xl border hover:border-teal-500/50 transition cursor-pointer space-y-1"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">{tpl.title}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/12 text-teal-600">
                    {tpl.category}
                  </span>
                </div>
                <p className="text-xs opacity-75 line-clamp-2 whitespace-pre-wrap">{tpl.content}</p>
              </button>
            ))
          )}
        </div>
      </WaCenterDialog>
    </div>
  );
};
