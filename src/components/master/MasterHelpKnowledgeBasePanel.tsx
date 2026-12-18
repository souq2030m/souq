import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Loader2, Plus, RefreshCw } from 'lucide-react';
import { usePrefs } from '../../i18n/PrefsContext';
import { useToast } from '../common/ToastProvider';
import { useTenant } from '../../context/TenantContext';
import { getStoreDisplayName } from '../../utils/storeLocalization';
import {
  createMasterHelpKb,
  fetchMasterHelpKb,
  patchMasterHelpKb,
  type HelpKbArticle,
} from '../../api/tenantApi';
import { MasterLuxePanel, masterGhostBtnClass } from './MasterUiKit';

type ScopeFilter = 'all' | 'platform' | string;

/**
 * Master Help Knowledge Base — platform defaults (`store_id` null) + per-store isolated articles.
 * Feeds merchant Help chat FAQs + Gemini AI context.
 */
export const MasterHelpKnowledgeBasePanel: React.FC = () => {
  const { locale } = usePrefs();
  const isAr = locale === 'ar';
  const { toast } = useToast();
  const { stores } = useTenant();

  const [rows, setRows] = useState<HelpKbArticle[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState<ScopeFilter>('all');

  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [category, setCategory] = useState('general');
  const [suggested, setSuggested] = useState(true);
  /** Empty = platform default (all stores). Set = isolated to that store_id. */
  const [addStoreId, setAddStoreId] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const filterStore = scope !== 'all' && scope !== 'platform' ? scope : undefined;
      const res = await fetchMasterHelpKb(filterStore);
      let list = Array.isArray(res?.data) ? res.data : [];
      if (scope === 'platform') {
        list = list.filter((a) => !a.store_id);
      }
      setRows(list);
    } catch {
      setRows([]);
      toast(isAr ? 'تعذر تحميل قاعدة المعرفة' : 'Failed to load knowledge base', 'error');
    } finally {
      setBusy(false);
    }
  }, [scope, isAr, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const storeLabel = useCallback(
    (storeId: string | null | undefined) => {
      const sid = String(storeId || '').trim();
      if (!sid) return isAr ? 'افتراضي للمنصة' : 'Platform default';
      const hit = stores.find((s) => s.id === sid);
      return hit ? getStoreDisplayName(hit, locale) : sid;
    },
    [stores, locale, isAr],
  );

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const sa = Number(a.sort_order ?? 100);
        const sb = Number(b.sort_order ?? 100);
        if (sa !== sb) return sa - sb;
        return String(a.id).localeCompare(String(b.id));
      }),
    [rows],
  );

  const createArticle = async () => {
    if (!titleEn.trim() && !titleAr.trim()) {
      toast(isAr ? 'العنوان مطلوب' : 'Title required', 'error');
      return;
    }
    setSaving(true);
    try {
      await createMasterHelpKb({
        title_en: titleEn.trim() || titleAr.trim(),
        title_ar: titleAr.trim() || titleEn.trim(),
        body_en: bodyEn,
        body_ar: bodyAr,
        category: category.trim() || 'general',
        suggested,
        status: 'published',
        store_id: addStoreId.trim() || null,
      });
      setTitleEn('');
      setTitleAr('');
      setBodyEn('');
      setBodyAr('');
      setCategory('general');
      setSuggested(true);
      toast(isAr ? 'تمت إضافة المقال' : 'Article added', 'success');
      await load();
    } catch {
      toast(isAr ? 'فشل الإنشاء' : 'Create failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleSuggested = async (article: HelpKbArticle) => {
    if (!article.id) return;
    try {
      await patchMasterHelpKb(article.id, {
        suggested: !Boolean(article.suggested),
      });
      await load();
    } catch {
      toast(isAr ? 'فشل التحديث' : 'Update failed', 'error');
    }
  };

  const togglePublished = async (article: HelpKbArticle) => {
    if (!article.id) return;
    const next = String(article.status || '') === 'published' ? 'draft' : 'published';
    try {
      await patchMasterHelpKb(article.id, { status: next });
      await load();
    } catch {
      toast(isAr ? 'فشل التحديث' : 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <MasterLuxePanel className="space-y-4" padding="lg">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <h3 className="font-extrabold text-sm" style={{ color: 'var(--text)' }}>
                {isAr ? 'قاعدة معرفة المساعدة' : 'Help Knowledge Base'}
              </h3>
            </div>
            <p className="text-xs mt-1 leading-snug" style={{ color: 'var(--muted)' }}>
              {isAr
                ? 'المقالات الافتراضية للمنصة تظهر لكل المتاجر. مقالات المتجر معزولة بـ store_id فقط. تغذي الأسئلة الشائعة وردود الذكاء الاصطناعي.'
                : 'Platform defaults show for every store. Store articles are isolated by store_id only. Feeds FAQ chips and AI replies.'}
            </p>
          </div>
          <button
            type="button"
            className={masterGhostBtnClass}
            onClick={() => void load()}
            disabled={busy}
            aria-label={isAr ? 'تحديث' : 'Refresh'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث' : 'Refresh'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <label className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
            {isAr ? 'النطاق' : 'Scope'}
          </label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="rounded-xl border px-3 py-1.5 text-xs min-w-[12rem]"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          >
            <option value="all">{isAr ? 'الكل (افتراضي + المتاجر)' : 'All (default + stores)'}</option>
            <option value="platform">{isAr ? 'افتراضي المنصة فقط' : 'Platform default only'}</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {getStoreDisplayName(s, locale)}
              </option>
            ))}
          </select>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
            {sorted.length} {isAr ? 'مقال' : 'articles'}
          </span>
        </div>
      </MasterLuxePanel>

      <MasterLuxePanel className="space-y-3" padding="lg">
        <div className="text-xs font-bold" style={{ color: 'var(--text)' }}>
          {isAr ? 'إضافة مقال' : 'Add article'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder={isAr ? 'العنوان (إنجليزي)' : 'Title (EN)'}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <input
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder={isAr ? 'العنوان (عربي)' : 'Title (AR)'}
            dir="rtl"
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <textarea
            value={bodyEn}
            onChange={(e) => setBodyEn(e.target.value)}
            rows={3}
            placeholder={isAr ? 'المحتوى (إنجليزي)' : 'Body (EN)'}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <textarea
            value={bodyAr}
            onChange={(e) => setBodyAr(e.target.value)}
            rows={3}
            dir="rtl"
            placeholder={isAr ? 'المحتوى (عربي)' : 'Body (AR)'}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder={isAr ? 'التصنيف' : 'Category'}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
          />
          <select
            value={addStoreId}
            onChange={(e) => setAddStoreId(e.target.value)}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
            title={isAr ? 'عزل المتجر' : 'Store isolation'}
          >
            <option value="">{isAr ? 'افتراضي المنصة (كل المتاجر)' : 'Platform default (all stores)'}</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {isAr ? `متجر فقط: ${getStoreDisplayName(s, locale)}` : `Store only: ${getStoreDisplayName(s, locale)}`}
              </option>
            ))}
          </select>
        </div>
        <label className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
          <input type="checkbox" checked={suggested} onChange={(e) => setSuggested(e.target.checked)} />
          {isAr ? 'إظهار كسؤال مقترح في الدردشة' : 'Show as suggested FAQ in chat'}
        </label>
        <button
          type="button"
          className="unity-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold"
          onClick={() => void createArticle()}
          disabled={saving}
          aria-busy={saving}
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {isAr ? 'إضافة مقال' : 'Add article'}
        </button>
      </MasterLuxePanel>

      <MasterLuxePanel className="space-y-2" padding="lg">
        <div className="text-xs font-bold mb-1" style={{ color: 'var(--text)' }}>
          {isAr ? 'المقالات الحالية' : 'Existing articles'}
        </div>
        {busy && sorted.length === 0 ? (
          <div className="flex items-center gap-2 py-8 justify-center text-sm" style={{ color: 'var(--muted)' }}>
            <Loader2 className="w-4 h-4 animate-spin" />
            {isAr ? 'جاري التحميل…' : 'Loading…'}
          </div>
        ) : sorted.length === 0 ? (
          <p className="text-sm py-6 text-center" style={{ color: 'var(--muted)' }}>
            {isAr ? 'لا توجد سجلات' : 'No records found'}
          </p>
        ) : (
          <div className="space-y-2 max-h-[min(28rem,55vh)] overflow-y-auto">
            {sorted.map((a) => {
              const title = isAr ? a.title_ar || a.title_en : a.title_en || a.title_ar;
              const body = isAr ? a.body_ar || a.body_en : a.body_en || a.body_ar;
              const published = String(a.status || '') === 'published';
              return (
                <div
                  key={a.id}
                  className="rounded-xl border p-3 text-sm"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold leading-snug" style={{ color: 'var(--text)' }}>
                        {title || a.id}
                      </div>
                      <div className="text-[11px] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5" style={{ color: 'var(--muted)' }}>
                        <span>{a.category || 'general'}</span>
                        <span>·</span>
                        <span
                          className="font-semibold"
                          style={{
                            color: a.store_id ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {storeLabel(a.store_id)}
                        </span>
                        <span>·</span>
                        <span>{published ? (isAr ? 'منشور' : 'published') : a.status || 'draft'}</span>
                        {a.suggested ? <span>· {isAr ? 'مقترح' : 'suggested'}</span> : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1 shrink-0">
                      <button
                        type="button"
                        className={masterGhostBtnClass}
                        onClick={() => void toggleSuggested(a)}
                      >
                        {a.suggested
                          ? isAr
                            ? 'إخفاء المقترح'
                            : 'Unsuggest'
                          : isAr
                            ? 'جعله مقترحاً'
                            : 'Suggest'}
                      </button>
                      <button
                        type="button"
                        className={masterGhostBtnClass}
                        onClick={() => void togglePublished(a)}
                      >
                        {published
                          ? isAr
                            ? 'مسودة'
                            : 'Draft'
                          : isAr
                            ? 'نشر'
                            : 'Publish'}
                      </button>
                    </div>
                  </div>
                  {body ? (
                    <p className="text-xs mt-2 leading-snug line-clamp-4 whitespace-pre-wrap" style={{ color: 'var(--muted)' }}>
                      {body}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </MasterLuxePanel>
    </div>
  );
};

export default MasterHelpKnowledgeBasePanel;
