import React, { useCallback, useEffect, useState } from 'react';
import { Clock3, Download, Filter, Plus, Search, Star } from 'lucide-react';
import { useTenant } from '../../../context/TenantContext';
import { usePrefs } from '../../../i18n/PrefsContext';
import { useToast } from '../../common/ToastProvider';
import { GlobalModal } from '../../common/GlobalModal';
import { WindowedPagination } from '../../common/WindowedPagination';
import { downloadCsv } from '../../../utils/exportSpreadsheet';
import {
  createEngagementReview,
  fetchEngagementReviews,
  patchEngagementReview,
  type EngagementReview,
  type ReviewKpis,
} from '../../../api/customerEngagementApi';
import { EngagementReplyModal } from './EngagementReplyModal';
import {
  EngagementKpi,
  EngagementStatus,
  EngagementTabs,
  EngagementTitle,
  ProductThumb,
  Stars,
  engagementWhen,
} from './engagementUi';

const emptyKpis: ReviewKpis = { avg_rating: 0, total: 0, pending: 0, new_reviews: 0 };

export function CustomerReviewsPage({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const { activeStoreId } = useTenant();
  const { locale } = usePrefs();
  const { toast } = useToast();
  const isAr = locale === 'ar';
  const storeId = activeStoreId || '';
  const [rows, setRows] = useState<EngagementReview[]>([]);
  const [kpis, setKpis] = useState<ReviewKpis>(emptyKpis);
  const [count, setCount] = useState(0);
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyFor, setReplyFor] = useState<EngagementReview | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ customer_name: '', customer_phone: '', product_name: '', comment: '', rating: 5 });

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchEngagementReviews(storeId, { q, status, rating, page, per_page: pageSize });
      setRows(res.rows);
      setKpis(res.kpis);
      setCount(res.count);
    } catch (err) {
      setRows([]);
      setKpis(emptyKpis);
      setCount(0);
      setError(err instanceof Error ? err.message : isAr ? 'تعذر تحميل التقييمات' : 'Could not load reviews');
    } finally {
      setLoading(false);
    }
  }, [storeId, q, status, rating, page, pageSize, isAr]);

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

  const nameOf = (row: EngagementReview) => (isAr ? row.customer_name : row.customer_name_en || row.customer_name);
  const productOf = (row: EngagementReview) => (isAr ? row.product_name_ar || row.product_name : row.product_name || row.product_name_ar);
  const commentOf = (row: EngagementReview) => (isAr ? row.comment || row.comment_en : row.comment_en || row.comment);
  const pages = Math.max(1, Math.ceil(count / pageSize));

  const exportRows = () => {
    downloadCsv(`reviews-${storeId}.csv`, [
      ['no', 'customer', 'phone', 'product', 'rating', 'comment', 'status', 'date', 'reply'],
      ...rows.map((r) => [r.review_no, nameOf(r), r.customer_phone, productOf(r), String(r.rating), commentOf(r), r.status, r.created_at || r.date, r.reply]),
    ]);
  };

  const saveReply = async (text: string) => {
    if (!replyFor || !storeId) return;
    setBusy(true);
    try {
      await patchEngagementReview(storeId, replyFor.id, { reply: text });
      toast(isAr ? 'تم حفظ الرد' : 'Reply saved', 'success');
      setReplyFor(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر حفظ الرد' : 'Could not save reply', 'error');
    } finally {
      setBusy(false);
    }
  };

  const setReviewStatus = async (row: EngagementReview, next: EngagementReview['status']) => {
    if (!storeId) return;
    setBusy(true);
    try {
      await patchEngagementReview(storeId, row.id, { status: next });
      toast(isAr ? 'تم تحديث الحالة' : 'Status updated', 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : isAr ? 'تعذر تحديث الحالة' : 'Could not update status', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="u-page w-full p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0 space-y-5" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <EngagementTitle
          isAr={isAr}
          title={isAr ? 'التقييمات والأسئلة' : 'Reviews & Questions'}
          subtitle={isAr ? 'أدِر أسئلة العملاء وتقييمات المنتجات.' : 'Manage customer reviews and product questions and respond to them'}
        />
        <div className="flex flex-wrap items-center gap-2">
          <EngagementTabs active="reviews" isAr={isAr} onChange={(tab) => onNavigateTab?.(tab === 'reviews' ? 'customer-reviews' : 'customer-questions')} />
          <button type="button" onClick={() => setAdding(true)} className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold">
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة تقييم' : 'Add Review'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <EngagementKpi label={isAr ? 'متوسط التقييم' : 'Average Rating'} value={`${kpis.avg_rating.toFixed(1)} / 5`} hint={isAr ? `بناءً على ${kpis.total} تقييم` : `Based on ${kpis.total} reviews`} icon={<Star className="w-5 h-5" fill="#f5b942" color="#f5b942" />} />
        <EngagementKpi label={isAr ? 'إجمالي التقييمات' : 'Total Reviews'} value={kpis.total.toLocaleString(isAr ? 'ar-SA' : 'en-US')} icon={<Star className="w-5 h-5" fill="#f5b942" color="#f5b942" />} />
        <EngagementKpi label={isAr ? 'تقييمات بانتظار الموافقة' : 'Reviews Pending Approval'} value={String(kpis.pending)} hint={isAr ? 'يلزم المراجعة' : 'Require a review'} tone="warn" icon={<Clock3 className="w-5 h-5" />} />
        <EngagementKpi label={isAr ? 'تقييمات جديدة' : 'New Reviews'} value={String(kpis.new_reviews)} hint={isAr ? 'آخر 30 يوماً' : 'Last 30 days'} icon={<Star className="w-5 h-5" fill="#f5b942" color="#f5b942" />} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={exportRows} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold" style={{ borderColor: 'var(--border)' }}>
          <Download className="w-4 h-4" /> {isAr ? 'تصدير' : 'Export'}
        </button>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold" style={{ borderColor: 'var(--border)' }}>
          <Filter className="w-4 h-4" />
          <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }} className="bg-transparent outline-none">
            <option value="">{isAr ? 'الكل' : 'All'}</option>
            <option value="published">{isAr ? 'منشور' : 'Published'}</option>
            <option value="pending">{isAr ? 'بانتظار الموافقة' : 'Pending Approval'}</option>
            <option value="hidden">{isAr ? 'مخفي' : 'Hidden'}</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-bold" style={{ borderColor: 'var(--border)' }}>
          <select value={rating} onChange={(e) => { setPage(1); setRating(e.target.value); }} className="bg-transparent outline-none">
            <option value="">{isAr ? 'كل التقييمات' : 'All ratings'}</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={String(n)}>{isAr ? (n === 1 ? 'نجمة واحدة' : n === 2 ? 'نجمتان' : `${n} نجوم`) : n === 1 ? '1 star' : `${n} stars`}</option>)}
          </select>
        </label>
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3" style={{ color: 'var(--muted)' }} />
          <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder={isAr ? 'ابحث بالمنتج أو اسم العميل أو رقم التقييم' : 'Search in reviews by product name, customer name, or review number...'} className="w-full rounded-xl border ps-9 pe-3 py-2 text-sm" style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }} />
        </div>
      </div>

      {error ? <div className="text-sm font-semibold" style={{ color: '#be123c' }}>{error}</div> : null}
      {loading ? <div className="text-sm" style={{ color: 'var(--muted)' }}>{isAr ? 'جاري التحميل…' : 'Loading…'}</div> : null}

      <div className="hidden md:block overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ color: 'var(--muted)' }}>
              {[isAr ? 'الإجراءات' : 'Actions', isAr ? 'التاريخ' : 'Date', isAr ? 'الحالة' : 'Status', isAr ? 'التعليق' : 'Comment', isAr ? 'التقييم' : 'Rating', isAr ? 'المنتج' : 'Product', isAr ? 'العميل' : 'Customer', isAr ? 'رقم التقييم' : 'Review No.'].map((h) => (
                <th key={h} className="text-start font-bold px-3 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 ? (
              <tr><td colSpan={8} className="px-3 py-8 text-center" style={{ color: 'var(--muted)' }}>{isAr ? 'لا توجد سجلات' : 'No records found'}</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                <td className="px-3 py-3 space-y-1">
                  {row.reply ? (
                    <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-bold border" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }} onClick={() => { setViewOnly(true); setReplyFor(row); }}>{isAr ? 'عرض الرد' : 'View Reply'}</button>
                  ) : (
                    <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => { setViewOnly(false); setReplyFor(row); }}>{isAr ? 'رد' : 'Reply'}</button>
                  )}
                  <div className="flex gap-1">
                    {row.status !== 'published' ? <button type="button" disabled={busy} className="text-[11px] font-bold" style={{ color: 'var(--accent)' }} onClick={() => void setReviewStatus(row, 'published')}>{isAr ? 'نشر' : 'Publish'}</button> : null}
                    {row.status !== 'hidden' ? <button type="button" disabled={busy} className="text-[11px] font-bold" style={{ color: 'var(--muted)' }} onClick={() => void setReviewStatus(row, 'hidden')}>{isAr ? 'إخفاء' : 'Hide'}</button> : null}
                  </div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">{engagementWhen(row.created_at || row.date, isAr)}</td>
                <td className="px-3 py-3"><EngagementStatus kind={row.status === 'published' ? 'published' : row.status === 'hidden' ? 'hidden' : 'pending'} isAr={isAr} pendingLabel={isAr ? 'بانتظار الموافقة' : 'Pending Approval'} /></td>
                <td className="px-3 py-3 max-w-[240px]">{commentOf(row)}</td>
                <td className="px-3 py-3"><Stars rating={row.rating} /></td>
                <td className="px-3 py-3"><div className="flex items-center gap-2"><ProductThumb src={row.product_image} alt={productOf(row)} /><span className="font-semibold">{productOf(row) || '—'}</span></div></td>
                <td className="px-3 py-3"><div className="font-bold">{nameOf(row)}</div><div className="text-xs" style={{ color: 'var(--muted)' }}>{row.customer_phone || '—'}</div></td>
                <td className="px-3 py-3 font-bold">{row.review_no}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-3">
        {!loading && rows.length === 0 ? <div className="text-sm text-center py-6" style={{ color: 'var(--muted)' }}>{isAr ? 'لا توجد سجلات' : 'No records found'}</div> : null}
        {rows.map((row) => (
          <div key={row.id} className="rounded-2xl border p-4 space-y-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <div className="flex justify-between gap-2"><span className="font-bold">{row.review_no}</span><Stars rating={row.rating} /></div>
            <div className="font-semibold">{nameOf(row)}</div>
            <div className="text-sm">{commentOf(row)}</div>
            <EngagementStatus kind={row.status === 'published' ? 'published' : row.status === 'hidden' ? 'hidden' : 'pending'} isAr={isAr} pendingLabel={isAr ? 'بانتظار الموافقة' : 'Pending Approval'} />
            <div className="flex gap-2">
              <button type="button" className="unity-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold" onClick={() => { setViewOnly(Boolean(row.reply)); setReplyFor(row); }}>{row.reply ? (isAr ? 'عرض الرد' : 'View Reply') : (isAr ? 'رد' : 'Reply')}</button>
              {row.status !== 'published' ? <button type="button" className="text-xs font-bold" style={{ color: 'var(--accent)' }} onClick={() => void setReviewStatus(row, 'published')}>{isAr ? 'نشر' : 'Publish'}</button> : null}
            </div>
          </div>
        ))}
      </div>

      <WindowedPagination currentPage={page} totalPages={pages} totalCount={count} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPage(1); setPageSize(n); }} isAr={isAr} />

      <EngagementReplyModal open={Boolean(replyFor)} isAr={isAr} title={viewOnly ? (isAr ? 'عرض الرد' : 'View Reply') : (isAr ? 'الرد على التقييم' : 'Reply to Review')} preview={replyFor ? commentOf(replyFor) : ''} initial={replyFor?.reply || ''} readOnly={viewOnly} busy={busy} onClose={() => setReplyFor(null)} onSave={saveReply} />

      {adding ? (
        <GlobalModal isOpen={adding} onClose={() => setAdding(false)} aria-label={isAr ? 'إضافة تقييم' : 'Add Review'}>
          <div className="w-[min(520px,94vw)] rounded-2xl overflow-hidden" style={{ background: 'var(--surface)' }}>
            <div className="px-5 py-3 font-bold text-white" style={{ background: 'var(--portal-cta)' }}>{isAr ? 'إضافة تقييم' : 'Add Review'}</div>
            <div className="p-5 space-y-3">
              <input value={draft.customer_name} onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })} placeholder={isAr ? 'اسم العميل' : 'Customer name'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <input value={draft.customer_phone} onChange={(e) => setDraft({ ...draft, customer_phone: e.target.value })} placeholder={isAr ? 'الجوال' : 'Phone'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <input value={draft.product_name} onChange={(e) => setDraft({ ...draft, product_name: e.target.value })} placeholder={isAr ? 'اسم المنتج' : 'Product name'} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <select value={draft.rating} onChange={(e) => setDraft({ ...draft, rating: Number(e.target.value) })} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <textarea value={draft.comment} onChange={(e) => setDraft({ ...draft, comment: e.target.value })} placeholder={isAr ? 'التعليق' : 'Comment'} rows={4} className="w-full rounded-xl border px-3 py-2 text-sm" style={{ borderColor: 'var(--border)' }} />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="px-4 py-2 rounded-xl text-sm font-bold border" style={{ borderColor: 'var(--border)' }}>{isAr ? 'إلغاء' : 'Cancel'}</button>
                <button type="button" disabled={busy || !draft.customer_name.trim() || !draft.comment.trim()} className="unity-btn-primary px-4 py-2 rounded-xl text-sm font-bold" onClick={() => {
                  if (!storeId) return;
                  setBusy(true);
                  void createEngagementReview(storeId, draft).then(async () => {
                    toast(isAr ? 'تم حفظ التقييم' : 'Review saved', 'success');
                    setAdding(false);
                    setDraft({ customer_name: '', customer_phone: '', product_name: '', comment: '', rating: 5 });
                    await load();
                  }).catch((err) => toast(err instanceof Error ? err.message : isAr ? 'تعذر حفظ التقييم' : 'Could not save review', 'error')).finally(() => setBusy(false));
                }}>{isAr ? 'حفظ' : 'Save'}</button>
              </div>
            </div>
          </div>
        </GlobalModal>
      ) : null}
    </div>
  );
}
