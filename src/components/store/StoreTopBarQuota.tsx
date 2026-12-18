import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MessageCircle, Sparkles } from 'lucide-react';
import { fetchAiMediaQuota } from '../../services/aiMediaGenerationService';
import { fetchWhatsAppOverview } from '../../services/whatsappManagerService';
import { fetchNotificationDeliveriesApi, fetchStoreCustomerChatInbox } from '../../api/tenantApi';

type QuotaRow = {
  key: string;
  label: string;
  allocated: number;
  used: number;
  remaining: number;
};

type QuotaPack = {
  remaining: number;
  total: number;
  used: number;
  rows: QuotaRow[];
};

const emptyPack = (): QuotaPack => ({ remaining: 0, total: 0, used: 0, rows: [] });

function n(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

function makeRow(key: string, label: string, allocated: number, used: number): QuotaRow {
  const safeAllocated = n(allocated);
  const safeUsed = n(used);
  return {
    key,
    label,
    allocated: safeAllocated,
    used: safeUsed,
    remaining: Math.max(0, safeAllocated - safeUsed),
  };
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((part / total) * 100)));
}

function fmt(value: number, isAr: boolean): string {
  return value.toLocaleString(isAr ? 'ar-SA' : 'en-US');
}

export const StoreTopBarQuota: React.FC<{ storeId: string; isAr: boolean }> = ({ storeId, isAr }) => {
  const [comm, setComm] = useState<QuotaPack>(emptyPack);
  const [ai, setAi] = useState<QuotaPack>(emptyPack);
  const [open, setOpen] = useState<'comm' | 'ai' | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!storeId) {
      setComm(emptyPack());
      setAi(emptyPack());
      return;
    }
    let cancelled = false;
    const load = async () => {
      const [quota, overview, deliveries, inbox] = await Promise.all([
        fetchAiMediaQuota(storeId).catch(() => null),
        fetchWhatsAppOverview(storeId).catch(() => null),
        fetchNotificationDeliveriesApi(storeId, { limit: 200 }).catch(() => null),
        fetchStoreCustomerChatInbox(storeId, { page: 1, per_page: 1 }).catch(() => null),
      ]);
      if (cancelled) return;

      const summary = deliveries?.data?.summary || {};
      const items = Array.isArray(deliveries?.data?.items) ? deliveries.data.items : [];
      const channelUsed = (channel: string) => {
        if (summary?.by_channel && summary.by_channel[channel] != null) return n(summary.by_channel[channel]);
        return items.filter((row: { channel?: string; status?: string }) => row?.channel === channel && (!row?.status || row.status === 'sent')).length;
      };

      const waLimit = n(overview?.usage?.monthly_limit);
      const waUsed = n(overview?.usage?.monthly_used);
      const commRows = [
        makeRow('whatsapp', isAr ? 'رسائل واتساب' : 'WhatsApp messaging', waLimit, waUsed),
        makeRow('sms', isAr ? 'الرسائل النصية' : 'SMS messaging', 0, channelUsed('sms')),
        makeRow('email', isAr ? 'رسائل البريد' : 'Email messaging', 0, channelUsed('email')),
        makeRow('support', isAr ? 'دعم العملاء' : 'Customer support', 0, n(inbox?.meta?.total)),
      ];
      setComm({
        rows: commRows,
        total: commRows[0].allocated,
        used: commRows[0].used,
        remaining: commRows[0].remaining,
      });

      const msgLimit = n(quota?.messages_limit);
      const msgUsed = n(quota?.messages_used);
      const imgLimit = n(quota?.images_limit);
      const imgUsed = n(quota?.images_used);
      const vidLimit = n(quota?.videos_limit);
      const vidUsed = n(quota?.videos_used);
      const textRow = (key: string, label: string) => makeRow(key, label, msgLimit, msgUsed);
      setAi({
        total: msgLimit + imgLimit + vidLimit,
        used: msgUsed + imgUsed + vidUsed,
        remaining: Math.max(0, msgLimit - msgUsed) + Math.max(0, imgLimit - imgUsed) + Math.max(0, vidLimit - vidUsed),
        rows: [
          textRow('support', isAr ? 'دعم العملاء' : 'Customer support'),
          textRow('growth', isAr ? 'مستشار نمو المتجر' : 'Store growth advisor'),
          textRow('import', isAr ? 'استيراد المنتجات' : 'Product import'),
          textRow('complete', isAr ? 'إكمال بيانات المنتج' : 'Product data completion'),
          makeRow('images', isAr ? 'توليد الصور' : 'AI image generation', imgLimit, imgUsed),
          makeRow('video', isAr ? 'توليد الفيديو' : 'AI video generation', vidLimit, vidUsed),
          textRow('article', isAr ? 'توليد المقالات' : 'AI article generation'),
          makeRow('other', isAr ? 'أخرى' : 'Other', 0, 0),
        ],
      });
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [storeId, isAr]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pills = useMemo(
    () =>
      [
        { id: 'comm' as const, pack: comm, title: isAr ? 'التواصل' : 'Messaging', Icon: MessageCircle },
        { id: 'ai' as const, pack: ai, title: isAr ? 'الذكاء' : 'AI', Icon: Sparkles },
      ],
    [ai, comm, isAr],
  );

  return (
    <div ref={wrapRef} className="hidden md:flex items-center gap-2 shrink-0" dir="ltr">
      {pills.map(({ id, pack, title, Icon }) => {
        const usedPct = pct(pack.used, pack.total);
        const leftPct = pct(pack.remaining, pack.total);
        return (
          <div key={id} className="relative">
            <button
              type="button"
              onClick={() => setOpen((cur) => (cur === id ? null : id))}
              aria-expanded={open === id}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer shadow-2xs"
              style={{
                background: 'var(--glass-fill-strong, var(--surface))',
                borderColor: 'var(--glass-border, var(--border))',
                color: 'var(--text)',
              }}
              title={title}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="tabular-nums" dir="ltr">
                {fmt(pack.remaining, isAr)} / {fmt(pack.total, isAr)}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>
            {open === id ? (
              <div
                role="dialog"
                className={`absolute top-full mt-2 w-[min(28rem,calc(100vw-1.5rem))] rounded-2xl border p-3 z-[90] shadow-2xl ${id === 'comm' ? 'left-0' : 'right-0'}`}
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                dir={isAr ? 'rtl' : 'ltr'}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <div className="text-sm font-black">{title}</div>
                    <p className="text-[10px] font-semibold mt-0.5" style={{ color: 'var(--muted)' }}>
                      {id === 'ai'
                        ? isAr
                          ? 'خدمات النص تشترك في رصيد رسائل الذكاء نفسه لهذا المتجر.'
                          : 'Text services share this store’s AI message balance.'
                        : isAr
                          ? 'المتبقي من رصيد هذا المتجر فقط.'
                          : 'Remaining balance for this store only.'}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'المتبقي' : 'Remaining'}
                    </div>
                    <div className="text-sm font-black tabular-nums" style={{ color: 'var(--accent)' }} dir="ltr">
                      {fmt(pack.remaining, isAr)}
                    </div>
                    <div className="text-[10px] font-bold" style={{ color: 'var(--muted)' }}>
                      {isAr ? 'الإجمالي' : 'Total'} {fmt(pack.total, isAr)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold mb-2" style={{ color: 'var(--muted)' }}>
                  <span>{isAr ? `مستخدم ${usedPct}%` : `Used ${usedPct}%`}</span>
                  <span className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'color-mix(in srgb, var(--border) 80%, transparent)' }}>
                    <span className="block h-full rounded-full" style={{ width: `${usedPct}%`, background: 'var(--accent)' }} />
                  </span>
                  <span>{isAr ? `متبقي ${leftPct}%` : `Remaining ${leftPct}%`}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr style={{ color: 'var(--muted)' }}>
                        <th className="text-start font-bold py-1">{isAr ? 'الخدمة' : 'Service'}</th>
                        <th className="text-start font-bold py-1">{isAr ? 'المخصص' : 'Allocated'}</th>
                        <th className="text-start font-bold py-1">{isAr ? 'المستخدم' : 'Used'}</th>
                        <th className="text-start font-bold py-1">{isAr ? 'المتبقي' : 'Remaining'}</th>
                        <th className="text-start font-bold py-1">{isAr ? 'الاستخدام' : 'Usage'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pack.rows.map((row) => {
                        const rowPct = pct(row.used, row.allocated);
                        return (
                          <tr key={row.key} className="border-t" style={{ borderColor: 'var(--border)' }}>
                            <td className="py-1.5 font-bold whitespace-nowrap">{row.label}</td>
                            <td className="py-1.5 tabular-nums" dir="ltr">{fmt(row.allocated, isAr)}</td>
                            <td className="py-1.5 tabular-nums" dir="ltr">{fmt(row.used, isAr)}</td>
                            <td className="py-1.5 tabular-nums font-black" style={{ color: 'var(--accent)' }} dir="ltr">{fmt(row.remaining, isAr)}</td>
                            <td className="py-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="tabular-nums" dir="ltr">{rowPct}%</span>
                                <span className="w-12 h-1.5 rounded-full overflow-hidden" style={{ background: 'color-mix(in srgb, var(--border) 80%, transparent)' }}>
                                  <span className="block h-full" style={{ width: `${rowPct}%`, background: 'var(--accent)' }} />
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
