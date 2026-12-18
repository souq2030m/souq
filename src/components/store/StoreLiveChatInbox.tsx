import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, RefreshCw, Send } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useTenant } from '../../context/TenantContext';
import { useToast } from '../common/ToastProvider';
import {
  fetchStoreCustomerChatInbox,
  fetchStoreCustomerChatSession,
  patchStoreCustomerChatSession,
  replyStoreCustomerChat,
  type HelpChatMessage,
  type HelpChatSession,
} from '../../api/tenantApi';

function statusLabel(isAr: boolean, status?: string | null): string {
  const s = String(status || '');
  if (s === 'waiting_human') return isAr ? 'بانتظار الرد' : 'Waiting';
  if (s === 'human_active') return isAr ? 'نشط مع التاجر' : 'Active';
  if (s === 'resolved') return isAr ? 'تم الحل' : 'Resolved';
  if (s === 'ai_active') return isAr ? 'مساعد ذكي' : 'AI';
  return s || '—';
}

export const StoreLiveChatInbox: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { activeStore } = useTenant();
  const { toast } = useToast();
  const storeId = activeStore?.id || '';

  const [rows, setRows] = useState<HelpChatSession[]>([]);
  const [meta, setMeta] = useState<{ total?: number; waiting?: number; page?: number; page_count?: number }>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<HelpChatSession | null>(null);
  const [messages, setMessages] = useState<HelpChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadSessions = useCallback(async () => {
    if (!storeId) {
      setRows([]);
      return;
    }
    setBusy(true);
    try {
      const res = await fetchStoreCustomerChatInbox(storeId, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        q: search || undefined,
        page,
        per_page: 25,
      });
      setRows(Array.isArray(res?.data) ? res.data : []);
      setMeta(res?.meta || {});
    } catch {
      toast(isAr ? 'تعذر تحميل محادثات العملاء' : 'Failed to load customer chats', 'error');
      setRows([]);
    } finally {
      setBusy(false);
    }
  }, [storeId, statusFilter, search, page, isAr, toast]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const openSession = useCallback(
    async (id: string) => {
      if (!storeId) return;
      setSelectedId(id);
      setBusy(true);
      try {
        const res = await fetchStoreCustomerChatSession(storeId, id);
        setSelectedSession(res?.data?.session || null);
        setMessages(Array.isArray(res?.data?.messages) ? res.data.messages : []);
        setReply('');
      } catch {
        toast(isAr ? 'تعذر فتح المحادثة' : 'Failed to open chat', 'error');
      } finally {
        setBusy(false);
      }
    },
    [storeId, isAr, toast],
  );

  useEffect(() => {
    if (!selectedId || !storeId) return;
    const t = window.setInterval(() => {
      void fetchStoreCustomerChatSession(storeId, selectedId)
        .then((res) => {
          setSelectedSession(res?.data?.session || null);
          setMessages(Array.isArray(res?.data?.messages) ? res.data.messages : []);
        })
        .catch(() => undefined);
    }, 8000);
    return () => window.clearInterval(t);
  }, [selectedId, storeId]);

  const sendReply = async () => {
    const body = reply.trim();
    if (!storeId || !selectedId || !body || sending) return;
    setSending(true);
    try {
      const res = await replyStoreCustomerChat(storeId, selectedId, { body });
      if (res?.data?.message) {
        setMessages((prev) => [...prev, res.data.message]);
      }
      if (res?.data?.session) setSelectedSession(res.data.session);
      setReply('');
      void loadSessions();
      toast(isAr ? 'تم إرسال الرد' : 'Reply sent', 'success');
    } catch {
      toast(isAr ? 'تعذر إرسال الرد' : 'Failed to send reply', 'error');
    } finally {
      setSending(false);
    }
  };

  const resolveSession = async () => {
    if (!storeId || !selectedId) return;
    try {
      const res = await patchStoreCustomerChatSession(storeId, selectedId, { status: 'resolved' });
      setSelectedSession(res?.data || null);
      void loadSessions();
      toast(isAr ? 'تم إغلاق المحادثة' : 'Chat resolved', 'success');
    } catch {
      toast(isAr ? 'تعذر إغلاق المحادثة' : 'Failed to resolve chat', 'error');
    }
  };

  const pageCount = Math.max(1, meta.page_count || 1);

  return (
    <div
      className="u-page w-full p-4 sm:p-6 lg:p-8 space-y-5 max-w-[1600px] mx-auto min-w-0"
      style={{ fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onNavigateTab ? (
          <button
            type="button"
            onClick={() => onNavigateTab('whatsapp')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer shadow-xs"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} aria-hidden />
            {isAr ? 'كل أقسام التواصل' : 'All communication sections'}
          </button>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-bold border"
            style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            {isAr ? `بانتظار: ${meta.waiting ?? 0}` : `Waiting: ${meta.waiting ?? 0}`}
          </span>
          <button
            type="button"
            onClick={() => void loadSessions()}
            className="unity-btn-primary inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_0.95fr] gap-4 min-w-0">
        <div
          className="rounded-2xl border overflow-hidden min-w-0 flex flex-col"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="p-3 flex flex-wrap gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
            <input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder={isAr ? 'بحث…' : 'Search…'}
              className="flex-1 min-w-[140px] rounded-xl border px-3 py-2 text-xs bg-transparent"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border px-3 py-2 text-xs bg-transparent"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <option value="all">{isAr ? 'كل الحالات' : 'All statuses'}</option>
              <option value="waiting_human">{isAr ? 'بانتظار الرد' : 'Waiting'}</option>
              <option value="human_active">{isAr ? 'نشط' : 'Active'}</option>
              <option value="resolved">{isAr ? 'تم الحل' : 'Resolved'}</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[62vh] divide-y" style={{ borderColor: 'var(--border)' }}>
            {busy && rows.length === 0 ? (
              <div className="p-8 flex justify-center" style={{ color: 'var(--muted)' }}>
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : rows.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
                {isAr
                  ? 'لا توجد محادثات. عندما يطلب العميل التحدث مع التاجر ستظهر هنا.'
                  : 'No chats yet. When a customer taps Talk to merchant, threads appear here.'}
              </div>
            ) : (
              rows.map((r) => {
                const active = selectedId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => void openSession(r.id)}
                    className="w-full text-start px-3.5 py-3 transition-colors hover:brightness-[0.98]"
                    style={{
                      background: active
                        ? 'color-mix(in srgb, var(--accent) 12%, transparent)'
                        : 'transparent',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">
                          {r.requester_name || r.requester_email || (isAr ? 'زائر' : 'Guest')}
                        </p>
                        <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                          {r.subject || r.id}
                        </p>
                      </div>
                      <span className="text-[10px] font-semibold shrink-0" style={{ color: 'var(--accent)' }}>
                        {statusLabel(isAr, r.status)}
                      </span>
                    </div>
                    <p className="text-[10px] mt-1" style={{ color: 'var(--muted)' }}>
                      {String(r.updated_at || r.last_message_at || '').replace('T', ' ').slice(0, 16) || '—'}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {pageCount > 1 ? (
            <div className="p-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-bold disabled:opacity-40"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'السابق' : 'Prev'}
              </button>
              <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {page} / {pageCount}
              </span>
              <button
                type="button"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-bold disabled:opacity-40"
                style={{ borderColor: 'var(--border)' }}
              >
                {isAr ? 'التالي' : 'Next'}
              </button>
            </div>
          ) : null}
        </div>

        <div
          className="rounded-2xl border flex flex-col min-h-[420px] max-h-[70vh] overflow-hidden"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {!selectedId ? (
            <div
              className="flex-1 flex items-center justify-center p-6 text-center text-sm"
              style={{ color: 'var(--muted)' }}
            >
              {isAr ? 'اختر محادثة للرد على العميل' : 'Select a chat to reply to the customer'}
            </div>
          ) : (
            <>
              <div
                className="px-4 py-3 border-b flex items-center justify-between gap-2"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">
                    {selectedSession?.requester_name ||
                      selectedSession?.requester_email ||
                      (isAr ? 'عميل المتجر' : 'Store customer')}
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                    {statusLabel(isAr, selectedSession?.status)}
                  </p>
                </div>
                {selectedSession?.status !== 'resolved' ? (
                  <button
                    type="button"
                    onClick={() => void resolveSession()}
                    className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold"
                    style={{ borderColor: 'var(--border)', color: 'var(--accent)' }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isAr ? 'إنهاء' : 'Resolve'}
                  </button>
                ) : null}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {messages.map((m) => {
                  const isMerchant = m.role === 'human';
                  const isUser = m.role === 'user';
                  return (
                    <div key={m.id} className={`flex ${isMerchant ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed border ${
                          isMerchant ? 'rounded-ee-sm text-white border-transparent' : 'rounded-es-sm'
                        }`}
                        style={
                          isMerchant
                            ? { background: 'var(--portal-cta)' }
                            : {
                                background: 'color-mix(in srgb, var(--border) 35%, transparent)',
                                borderColor: 'var(--border)',
                                color: 'var(--text)',
                              }
                        }
                      >
                        <p className="whitespace-pre-wrap">{m.body}</p>
                        {!isUser && !isMerchant ? (
                          <p className="mt-1 text-[9px] opacity-70">
                            {isAr ? 'نظام / مساعد' : 'System / AI'}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                className="border-t p-3 flex items-center gap-2"
                style={{ borderColor: 'var(--border)' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendReply();
                }}
              >
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  disabled={sending || selectedSession?.status === 'resolved'}
                  placeholder={isAr ? 'اكتب ردك للعميل…' : 'Type your reply to the customer…'}
                  className="flex-1 rounded-xl border px-3 py-2 text-xs bg-transparent disabled:opacity-50"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                />
                <button
                  type="submit"
                  disabled={!reply.trim() || sending || selectedSession?.status === 'resolved'}
                  className="unity-btn-primary inline-flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-40"
                  aria-label={isAr ? 'إرسال' : 'Send'}
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default StoreLiveChatInbox;
