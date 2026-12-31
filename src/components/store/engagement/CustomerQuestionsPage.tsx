import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, Download, Filter, MessageCircle, Plus, Search } from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { WindowedPagination } from '../../common/WindowedPagination';
import { downloadCsv } from '../../../utils/exportSpreadsheet';
import {
  createEngagementQuestion,
  fetchEngagementQuestions,
  replyEngagementQuestion,
  type EngagementQuestion,
  type QuestionKpis,
} from '../../../api/customerEngagementApi';
import { EngagementReplyModal } from './EngagementReplyModal';
import {
  EngagementKpi,
  EngagementStatus,
  EngagementTabs,
  EngagementTitle,
  ProductThumb,
  engagementWhen,
} from './engagementUi';

const emptyKpis: QuestionKpis = { total: 0, answered: 0, pending: 0, response_rate: 0, avg_response_hours: 0 };

export function CustomerQuestionsPage({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const { activeStoreId } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStoreId || '';
  const [rows, setRows] = useState<EngagementQuestion[]>([]);
  const [kpis, setKpis] = useState<QuestionKpis>(emptyKpis);
  const [count, setCount] = useState(0);
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyFor, setReplyFor] = useState<EngagementQuestion | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ customer_name: '', customer_phone: '', product_name: '', question: '' });

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchEngagementQuestions(storeId, { q, status, page, per_page: pageSize });
      setRows(res.rows);
      setKpis(res.kpis);
      setCount(res.count);
    } catch (err) {
      setRows([]);
      setKpis(emptyKpis);
      setCount(0);
      setError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل الأسئلة' : 'Could not load questions');
    } finally {
      setLoading(false);
    }
  }, [storeId, q, status, page, pageSize, isAr]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setPage(1);
      setQ(qInput.trim());
    }, 300);
    return () => window.clearTimeout(t);
  }, [qInput]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(count / pageSize));
  const nameOf = (row: EngagementQuestion) => (isAr ? row.customer_name : row.customer_name_en || row.customer_name);
  const productOf = (row: EngagementQuestion) => (isAr ? row.product_name_ar || row.product_name : row.product_name || row.product_name_ar);

  const exportRows = () => {
    downloadCsv(`questions-${storeId}.csv`, [
      ['no', 'customer', 'phone', 'product', 'question', 'status', 'date', 'answer'],
      ...rows.map((r) => [r.question_no, nameOf(r), r.customer_phone, productOf(r), r.question, r.status, r.created_at, r.answer]),
    ]);
  };

  const saveReply = async (text: string) => {
    if (!replyFor || !storeId) return;
    setBusy(true);
    try {
      await replyEngagementQuestion(storeId, replyFor.id, text);
      toast(isAr ? 'تم حفظ الرد' : 'Reply saved', 'success');
      setReplyFor(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر حفظ الرد' : 'Could not save reply', 'error');
    } finally {
      setBusy(false);
    }
  };

  const pendingHint = useMemo(
    () => (isAr ? 'يلزم الرد' : 'Requires a reply'),
    [isAr],
  );

  return (
    <div className="u-page w-full p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0 space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <EngagementTitle
          isAr={isAr}
          title={isAr ? 'التقييمات والأسئلة' : 'Reviews & Questions'}
          subtitle={isAr ? 'أدِر أسئلة العملاء وتقييمات المنتجات.' : 'Manage customer reviews and product questions and respond to them'}
        />
        <div className="flex flex-wrap items-center gap-2">
          <EngagementTabs active="questions" isAr={isAr} onChange={(tab) => onNavigateTab?.(tab === 'reviews' ? 'customer-reviews' : 'customer-questions')} />
          <button type="button" onClick={() => setAdding(true)} className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold">
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة سؤال' : 'Add Question'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <EngagementKpi label={isAr ? 'معدل الاستجابة' : 'Response Rate'} value={`${kpis.response_rate}%`} hint={kpis.avg_response_hours ? (isAr ? `متوسط ${kpis.avg_response_hours} ساعة` : `Based on an average of ${kpis.avg_response_hours} hours`) : undefined} icon={<MessageCircle className="w-5 h-5" />} />
        <EngagementKpi label={isAr ? 'الأسئلة المُجاب عليها' : 'Answered Questions'} value={String(kpis.answered)} hint={isAr ? `معدل الرد ${kpis.response_rate}٪` : `${kpis.response_rate}% response rate`} icon={<CheckCircle2 className="w-5 h-5" />} />
        <EngagementKpi label={isAr ? 'بانتظار الرد' : 'Pending Response'} value={String(kpis.pending)} hint={pendingHint} tone="warn" icon={<Clock3 className="w-5 h-5" />} />
        <EngagementKpi label={isAr ? 'إجمالي الأسئلة' : 'Total Questions'} value={String(kpis.total)} icon={<MessageCircle className="w-5 h-5" />} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={exportRows} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold" style={{ borderColor: 'var(--border)', color: 'var(--text)' }}>
          <Download className="w-4 h-4" /> {isAr ? 'تصدير' : 'Export'}
        </button>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold" style={{ borderColor: 'var(--border)' }}>
          <Filter className="w-4 h-4" />
          <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="bg-transparent outline-none">
            <option value="">{isAr ? 'كل الحالات' : 'All statuses'}</option>
            <option value="pending">{isAr ? 'بانتظار الرد' : 'Pending Reply'}</option>
            <option value="answered">{isAr ? 'تم الرد' : 'Answered'}</option>
          </select>
        </label>
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--muted)' }} />
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder={isAr ? 'ابحث بالمنتج أو رقم السؤال أو اسم العميل' : 'Search in questions by product name, question number, or customer name...'}
            className="w-full rounded-xl border ps-9 pe-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
        </div>
      </div>

      {error ? <div className="text-sm font-semibold" style={{ color: '#be123c' }}>{error}</div> : null}
      {loading ? <div className="text-sm" style={{ color: 'var(--muted)' }}>{isAr ? 'جاري التحميل…' : 'Loading…'}</div> : null}

      <div className="hidden md:block overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ color: 'var(--muted)' }}>
              {[isAr ? 'رقم السؤال' : 'Question No.', isAr ? 'العميل' : 'Customer', isAr ? 'المنتج' : 'Product', isAr ? 'السؤال' : 'Question', isAr ? 'الحالة' : 'Status', isAr ? 'التاريخ' : 'Question Date', isAr ? 'الإجراءات' : 'Actions'].map((h) => (
                <th key={h} className="text-start font-bold px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center" style={{ color: 'var(--muted)' }}>{isAr ? 'لا توجد سجلات' : 'No records found'}</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                <td className="px-3 py-3 font-bold">{row.question_no}</td>
                <td className="px-3 py-3"><div className="font-bold">{nameOf(row)}</div><div className="text-xs" style={{ color: 'var(--muted)' }}>{row.customer_phone || '—'}</div></td>
                <td className="px-3 py-3"><div className="flex items-center gap-2"><ProductThumb src={row.product_image} alt={productOf(row)} /><div><div className="font-semibold">{productOf(row) || '—'}</div><div className="text-xs" style={{ color: 'var(--muted)' }}>{isAr ? `الكمية: ${row.quantity}` : `Quantity: ${row.quantity}`}</div></div></div></td>
                <td className="px-3 py-3 max-w-[240px]">{row.question}</td>
                <td className="px-3 py-3"><EngagementStatus kind={row.status} isAr={isAr} /></td>
                <td className="px-3 py-3 whitespace-nowrap">{engagementWhen(row.created_at, isAr)}</td>
                <td className="px-3 py-3">
                  {row.status === 'pending' ? (
                    <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => { setViewOnly(false); setReplyFor(row); }}>{isAr ? 'رد' : 'Reply'}</button>
                  ) : (
                    <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }} onClick={() => { setViewOnly(true); setReplyFor(row); }}>{isAr ? 'عرض الرد' : 'View Reply'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-3">
        {!loading && rows.length === 0 ? <div className="text-sm text-center py-6" style={{ color: 'var(--muted)' }}>{isAr ? 'لا توجد سجلات' : 'No records found'}</div> : null}
        {rows.map((row) => (
          <div key={row.id} className="rounded-2xl border p-4 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <div className="flex justify-between gap-2"><span className="font-bold">{row.question_no}</span><EngagementStatus kind={row.status} isAr={isAr} /></div>
            <div className="font-semibold">{nameOf(row)}</div>
            <div className="text-sm">{row.question}</div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>{productOf(row)} · {engagementWhen(row.created_at, isAr)}</div>
            <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => { setViewOnly(row.status !== 'pending'); setReplyFor(row); }}>
              {row.status === 'pending' ? (isAr ? 'رد' : 'Reply') : (isAr ? 'عرض الرد' : 'View Reply')}
            </button>
          </div>
        ))}
      </div>

      <WindowedPagination currentPage={page} totalPages={pages} totalCount={count} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPage(1); setPageSize(n); }} isAr={isAr} />

      <EngagementReplyModal
        open={Boolean(replyFor)}
        isAr={isAr}
        title={viewOnly ? (isAr ? 'عرض الرد' : 'View Reply') : (isAr ? 'الرد على العميل' : 'Reply to Customer')}
        preview={replyFor?.question || ''}
        initial={replyFor?.answer || ''}
        readOnly={viewOnly}
        busy={busy}
        onClose={() => setReplyFor(null)}
        onSave={saveReply}
      />

      {adding ? (
        <GlobalModal isOpen={adding} onClose={() => setAdding(false)} aria-label={isAr ? 'إضافة سؤال' : 'Add Question'}>
          <div className="w-[min(520px,94vw)] rounded-2xl overflow-hidden" style={{ background: 'var(--surface)' }}>
            <div className="px-5 py-3 font-bold text-white" style={{ background: 'var(--portal-cta)' }}>{isAr ? 'إضافة سؤال' : 'Add Question'}</div>
            <div className="p-5 space-y-3">
              <input value={draft.customer_name} onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })} placeholder={isAr ? 'اسم العميل' : 'Customer name'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <input value={draft.customer_phone} onChange={(e) => setDraft({ ...draft, customer_phone: e.target.value })} placeholder={isAr ? 'الجوال' : 'Phone'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <input value={draft.product_name} onChange={(e) => setDraft({ ...draft, product_name: e.target.value })} placeholder={isAr ? 'اسم المنتج' : 'Product name'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <textarea value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} placeholder={isAr ? 'السؤال' : 'Question'} rows={4} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="px-4 py-2 rounded-xl text-sm font-bold border" style={{ borderColor: 'var(--border)' }}>{isAr ? 'إلغاء' : 'Cancel'}</button>
                <button
                  type="button"
                  disabled={busy || !draft.customer_name.trim() || !draft.question.trim()}
                  className="unity-btn-primary px-4 py-2 rounded-xl text-sm font-bold"
                  onClick={() => {
                    if (!storeId) return;
                    setBusy(true);
                    void createEngagementQuestion(storeId, draft)
                      .then(async () => {
                        toast(isAr ? 'تم حفظ السؤال' : 'Question saved', 'success');
                        setAdding(false);
                        setDraft({ customer_name: '', customer_phone: '', product_name: '', question: '' });
                        await load();
                      })
                      .catch((err) => toast(err instanceof Error ? err.message : isAr ? 'تعذر حفظ السؤال' : 'Could not save question', 'error'))
                      .finally(() => setBusy(false));
                  }}
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </GlobalModal>
      ) : null}
    </div>
  );
}
