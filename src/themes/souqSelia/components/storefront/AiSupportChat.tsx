import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Bot, Loader2, Send, Sparkles, X } from 'lucide-react';
import { CurrencyCode, CustomerOrder, Locale, ThemeConfig } from '../../types/theme';
import { localeText } from '../../utils/formatters';
import { apiUrl } from '../../services/apiClient';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedActions?: string[];
  timestamp: string;
}

interface AiSupportChatProps {
  config: ThemeConfig;
  locale: Locale;
  currency: CurrencyCode;
  orders: CustomerOrder[];
  storeId?: string;
}

export const AiSupportChat: React.FC<AiSupportChatProps> = memo(function AiSupportChat({
  config,
  locale,
  currency,
  orders,
  storeId = '',
}) {
  const chatCfg = config.aiSupportChat || {
    enabled: true,
    name: { en: 'Store AI Assistant', ar: 'مساعد المتجر الذكي' },
    subtitle: {
      en: 'Ask about products, orders & delivery',
      ar: 'اسأل عن المنتجات والطلبات والتوصيل',
    },
    primaryColor: '#593342',
    headerTextColor: '#FFFFFF',
    position: 'end' as const,
  };

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<'ai' | 'merchant'>('ai');
  const [merchantSessionId, setMerchantSessionId] = useState<string | null>(null);

  const storeName = localeText(config.identity.storeName, locale, 'Store');
  const botName = localeText(chatCfg.name, locale, locale === 'ar' ? 'مساعد المتجر' : 'Store Assistant');
  const botSubtitle = localeText(
    chatCfg.subtitle,
    locale,
    locale === 'ar' ? 'اسأل عن المنتجات والطلبات' : 'Ask about products & orders',
  );

  const welcome = useMemo(
    () =>
      locale === 'ar'
        ? `أهلاً بك في ${storeName}. أساعدك بخصوص منتجات هذا المتجر، الطلبات، الشحن والدفع — بلغة الواجهة فقط.`
        : `Welcome to ${storeName}. I help with this store’s products, orders, shipping and payment — in this language only.`,
    [locale, storeName],
  );

  const suggestions = useMemo(
    () =>
      locale === 'ar'
        ? ['كيف أتتبع طلبي؟', 'ما طرق الشحن؟', 'هل يوجد خصم؟']
        : ['How do I track my order?', 'What shipping options?', 'Any current offers?'],
    [locale],
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: welcome,
      suggestedActions: suggestions,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const motionEnabled = config.general.enableAnimations && !prefersReducedMotion;

  useEffect(() => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: welcome,
        suggestedActions: suggestions,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setErrorMsg(null);
    setMode('ai');
    setMerchantSessionId(null);
  }, [welcome, suggestions, locale]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const resolvedStoreId = storeId || config.identity.tenantId || '';

  // Poll merchant replies while handoff is active
  useEffect(() => {
    if (!open || mode !== 'merchant' || !merchantSessionId || !resolvedStoreId) return;
    const poll = async () => {
      try {
        const res = await fetch(
          apiUrl(
            `/support-chat/session/${encodeURIComponent(merchantSessionId)}?store_id=${encodeURIComponent(resolvedStoreId)}`,
          ),
        );
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data?.data?.messages) ? data.data.messages : [];
        if (!list.length) return;
        setMessages(
          list.map((m: { id?: string; role?: string; body?: string; created_at?: string }) => ({
            id: String(m.id || `m_${Math.random()}`),
            role: m.role === 'human' || m.role === 'assistant' || m.role === 'system' ? 'assistant' : 'user',
            text: String(m.body || ''),
            timestamp: m.created_at
              ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          })),
        );
      } catch {
        /* keep previous messages */
      }
    };
    const t = window.setInterval(() => void poll(), 7000);
    return () => window.clearInterval(t);
  }, [open, mode, merchantSessionId, resolvedStoreId]);

  if (!chatCfg.enabled) return null;

  const posClass = (chatCfg.position || config.whatsapp.position) === 'start' ? 'start-3 sm:start-5' : 'end-3 sm:end-5';
  const bottomOffsetClass = config.whatsapp.enabled ? 'bottom-[70px] sm:bottom-[78px]' : 'bottom-4 sm:bottom-5';
  const primary = chatCfg.primaryColor || 'var(--theme-primary)';
  const headerText = chatCfg.headerTextColor || '#FFFFFF';

  const handoffToMerchant = async (seedMessage?: string) => {
    if (loading) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));
      const res = await fetch(apiUrl('/support-chat/handoff'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          store_id: resolvedStoreId,
          locale,
          session_id: merchantSessionId || undefined,
          message: seedMessage || undefined,
          history: historyPayload,
        }),
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        throw new Error(
          (locale === 'ar' ? data?.message_ar || data?.message : data?.message || data?.error) ||
            (locale === 'ar' ? 'تعذر ربطك بالتاجر' : 'Could not connect you to the merchant'),
        );
      }
      const sid = String(data?.data?.session?.id || '');
      if (!sid) throw new Error(locale === 'ar' ? 'جلسة التاجر غير متاحة' : 'Merchant session missing');
      setMerchantSessionId(sid);
      setMode('merchant');
      const list = Array.isArray(data?.data?.messages) ? data.data.messages : [];
      if (list.length) {
        setMessages(
          list.map((m: { id?: string; role?: string; body?: string; created_at?: string }) => ({
            id: String(m.id || `m_${Date.now()}`),
            role:
              m.role === 'human' || m.role === 'assistant' || m.role === 'system' ? 'assistant' : 'user',
            text: String(m.body || ''),
            timestamp: m.created_at
              ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          })),
        );
      } else {
        setMessages((prev) =>
          prev.concat({
            id: `a_handoff_${Date.now()}`,
            role: 'assistant',
            text:
              locale === 'ar'
                ? 'تم ربطك بتاجر المتجر. اكتب سؤالك وسيظهر في لوحة المحادثة المباشرة.'
                : 'Connected to the store merchant. Write your question — it appears on their Live Chat page.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }),
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === 'ar'
            ? 'تعذر ربطك بالتاجر الآن.'
            : 'Unable to reach the merchant right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setErrorMsg(null);

    // First merchant message opens the Live Chat thread (no duplicate local bubble)
    if (mode === 'merchant' && !merchantSessionId) {
      if (!textOverride) setInput('');
      await handoffToMerchant(text);
      return;
    }

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsgId = `u_${Date.now()}`;

    const nextUserMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text,
      timestamp: nowTime,
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, nextUserMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    const controller = new AbortController();
    const abortTimer = window.setTimeout(() => controller.abort(), 28000);

    try {
      if (mode === 'merchant' && merchantSessionId) {
        const res = await fetch(
          apiUrl(`/support-chat/session/${encodeURIComponent(merchantSessionId)}/messages`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({ store_id: resolvedStoreId, body: text }),
          },
        );
        let data: any = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }
        if (!res.ok) {
          throw new Error(
            (locale === 'ar' ? data?.message_ar || data?.message : data?.message || data?.error) ||
              (locale === 'ar' ? 'تعذر إرسال الرسالة للتاجر' : 'Could not send message to merchant'),
          );
        }
        setMessages((prev) =>
          prev.concat({
            id: `a_wait_${Date.now()}`,
            role: 'assistant',
            text:
              locale === 'ar'
                ? 'وصلت رسالتك للتاجر. انتظر الرد هنا.'
                : 'Your message reached the merchant. Wait for their reply here.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }),
        );
        return;
      }

      const catalogSummary = config.catalog
        .slice(0, 40)
        .map((p) => {
          const title = locale === 'ar' ? p.title.ar || p.title.en : p.title.en || p.title.ar;
          return `- ${title} (SKU: ${p.sku}, ${p.priceSar} SAR, ${
            p.inStock ? (locale === 'ar' ? 'متوفر' : 'In Stock') : locale === 'ar' ? 'غير متوفر' : 'Sold Out'
          })`;
        })
        .join('\n');

      const ordersSummary = orders
        .slice(0, 12)
        .map(
          (o) =>
            `- ${o.orderId}: ${o.totalSar} SAR · ${o.paymentStatus} · ${o.courierName || '—'} · ${
              o.trackingCode || '—'
            }`,
        )
        .join('\n');

      const endpoint = apiUrl('/support-chat');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          store_id: resolvedStoreId,
          message: text,
          history: historyPayload,
          storeContext: {
            storeNameEn: config.identity.storeName.en,
            storeNameAr: config.identity.storeName.ar,
            taglineEn: config.identity.tagline?.en || '',
            taglineAr: config.identity.tagline?.ar || '',
            locale,
            currency,
            whatsappNumber: config.whatsapp.phoneNumber,
            catalogSummary,
            ordersSummary,
          },
        }),
      });

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        throw new Error(
          (locale === 'ar'
            ? data?.message_ar || data?.error || data?.message
            : data?.message || data?.error) ||
            (locale === 'ar'
              ? `تعذر الوصول لخدمة الدعم (${res.status})`
              : `Support service returned status ${res.status}`),
        );
      }

      const reply = String(data?.reply || data?.data?.reply || '').trim();
      if (!reply) {
        throw new Error(
          locale === 'ar' ? 'الرد فارغ من خدمة الدعم.' : 'Empty reply from support service.',
        );
      }

      const talkMerchant = locale === 'ar' ? 'تحدث مع التاجر' : 'Talk to merchant';
      const suggested = Array.isArray(data?.suggestedActions) ? [...data.suggestedActions] : [];
      if (!suggested.includes(talkMerchant)) suggested.push(talkMerchant);

      setMessages((prev) =>
        prev.concat({
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: reply,
          suggestedActions: suggested,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }),
      );
    } catch (err) {
      const aborted =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      const msg = aborted
        ? locale === 'ar'
          ? 'انتهت مهلة المساعد الذكي. حاول مرة أخرى بعد لحظات.'
          : 'Store AI timed out. Please try again in a moment.'
        : err instanceof Error
          ? err.message
          : locale === 'ar'
            ? 'تعذر الاتصال بمساعد المتجر الآن.'
            : 'Unable to reach store AI support right now.';
      setErrorMsg(msg);
    } finally {
      window.clearTimeout(abortTimer);
      setLoading(false);
    }
  };

  const onSuggestionClick = (act: string) => {
    const talkAr = 'تحدث مع التاجر';
    const talkEn = 'Talk to merchant';
    if (act === talkAr || act === talkEn) {
      void handoffToMerchant();
      return;
    }
    void sendMessage(act);
  };

  return (
    <div className={`fixed ${bottomOffsetClass} ${posClass} z-40 flex flex-col items-end`}>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={motionEnabled ? { opacity: 1, y: 10, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 1, y: 8, scale: 0.98 } : undefined}
            transition={{ duration: 0.2 }}
            className="mb-3 flex h-[490px] max-h-[75vh] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] shadow-2xl"
          >
            <div
              className="flex items-center justify-between gap-2 px-4 py-3"
              style={{ backgroundColor: primary, color: headerText }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/18 shrink-0">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{botName}</p>
                  <p className="text-[10px] opacity-80 truncate">
                    {mode === 'merchant'
                      ? locale === 'ar'
                        ? 'محادثة مباشرة مع تاجر المتجر'
                        : 'Live chat with store merchant'
                      : botSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={locale === 'ar' ? 'إغلاق المحادثة' : 'Close chat'}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[var(--theme-bg)]">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        isUser
                          ? 'rounded-ee-sm text-white'
                          : 'border border-[var(--theme-border)] bg-[var(--theme-header-bg)] text-[var(--theme-text)] rounded-es-sm'
                      }`}
                      style={isUser ? { backgroundColor: primary } : undefined}
                    >
                      <p dir={locale === 'ar' ? 'rtl' : 'ltr'} className="whitespace-pre-wrap">
                        {msg.text}
                      </p>
                    </div>

                    {!isUser && msg.suggestedActions && msg.suggestedActions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                        {msg.suggestedActions.map((act) => (
                          <button
                            key={act}
                            type="button"
                            disabled={loading}
                            onClick={() => onSuggestionClick(act)}
                            className="rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: `${primary}55`,
                              color: primary,
                              backgroundColor: 'var(--theme-header-bg)',
                            }}
                          >
                            {act}
                          </button>
                        ))}
                      </div>
                    )}

                    <span className="mt-1 px-1 font-theme-mono text-[10px] text-[var(--theme-text-muted)]">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)] px-1">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    style={{ color: primary }}
                    aria-hidden="true"
                  />
                  <span>
                    {locale === 'ar' ? 'جارٍ إعداد الرد…' : 'Preparing reply…'}
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="border-t border-[var(--theme-border)] bg-[var(--theme-header-bg)] p-2.5 space-y-2">
              {mode === 'ai' ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handoffToMerchant()}
                  className="w-full rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  style={{ borderColor: `${primary}55`, color: primary }}
                >
                  {locale === 'ar' ? 'تحدث مع تاجر المتجر' : 'Talk to store merchant'}
                </button>
              ) : null}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
              >
                <div className="flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-1.5 focus-within:border-[var(--theme-primary)]">
                  <input
                    type="text"
                    dir={locale === 'ar' ? 'rtl' : 'ltr'}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={loading}
                    placeholder={
                      locale === 'ar' ? 'اكتب سؤالك هنا…' : 'Type your question here…'
                    }
                    className="flex-1 bg-transparent text-xs text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] focus:outline-none py-1.5"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    aria-label={locale === 'ar' ? 'إرسال' : 'Send message'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:brightness-110 disabled:opacity-40 cursor-pointer shrink-0"
                    style={{ backgroundColor: primary, color: headerText }}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={locale === 'ar' ? 'فتح مساعد المتجر' : 'Open store AI assistant'}
        className="inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full text-white shadow-lg ring-2 ring-white/80 dark:ring-black/50 transition-transform duration-150 hover:scale-105 cursor-pointer"
        style={{ backgroundColor: primary, color: headerText }}
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Bot className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
});

export default AiSupportChat;
