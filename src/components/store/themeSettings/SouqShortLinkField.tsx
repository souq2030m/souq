import React, { useEffect, useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import { fetchThemePagesApi, fetchBlogDataApi } from '../../../api/tenantApi';
import { isApiEnabled } from '../../../api/client';
import { getStorePages } from '../../../services/storePagesService';
import {
  SOUQ_SYSTEM_SHORT_LINKS,
  pathFromSlug,
  shortLinkGroupLabel,
  toSouqShortPath,
  type SouqShortLinkOption,
} from '../../../themes/souqCommon/souqShortLinks';

type Props = {
  storeId: string;
  value: string;
  onChange: (next: string) => void;
  isAr: boolean;
  label?: string;
  hint?: string;
  compact?: boolean;
};

/**
 * Short + customizable link field: pick Home/Shop/Cart/…, store pages,
 * blog posts, or type any short path (`/about`, `/blog/my-post`).
 */
export const SouqShortLinkField: React.FC<Props> = ({
  storeId,
  value,
  onChange,
  isAr,
  label,
  hint,
  compact = false,
}) => {
  const [dynamicOpts, setDynamicOpts] = useState<SouqShortLinkOption[]>([]);
  const short = toSouqShortPath(value);

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;
    const localPages = getStorePages(storeId).map((p) => ({
      path: pathFromSlug(p.slug, 'page'),
      labelEn: p.titleEn || p.slug,
      labelAr: p.titleAr || p.titleEn || p.slug,
      group: 'page' as const,
    }));

    void (async () => {
      const next: SouqShortLinkOption[] = [...localPages];
      if (isApiEnabled()) {
        try {
          const themePages = await fetchThemePagesApi(storeId);
          for (const row of themePages || []) {
            const slug = String(row.slug || '').trim();
            if (!slug || slug === 'home') continue;
            const path = pathFromSlug(slug, 'page');
            if (next.some((o) => o.path === path)) continue;
            next.push({
              path,
              labelEn: String(row.title_en || slug),
              labelAr: String(row.title_ar || row.title_en || slug),
              group: 'page',
            });
          }
        } catch {
          /* keep local */
        }
        try {
          const blog = await fetchBlogDataApi(storeId, { status: 'published' });
          const articles = Array.isArray(blog?.data) ? blog.data : [];
          for (const a of articles) {
            const slug = String(a?.slug || '').trim();
            if (!slug) continue;
            next.push({
              path: pathFromSlug(slug, 'post'),
              labelEn: String((a as any)?.title_en || (a as any)?.titleEn || (a as any)?.title || slug),
              labelAr: String(
                (a as any)?.title_ar ||
                  (a as any)?.titleAr ||
                  (a as any)?.title_en ||
                  (a as any)?.title ||
                  slug,
              ),
              group: 'post',
            });
          }
        } catch {
          /* blog optional — empty OK */
        }
      }
      if (!cancelled) setDynamicOpts(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const allOptions = useMemo(() => {
    const map = new Map<string, SouqShortLinkOption>();
    for (const o of [...SOUQ_SYSTEM_SHORT_LINKS, ...dynamicOpts]) {
      if (!map.has(o.path)) map.set(o.path, o);
    }
    return Array.from(map.values());
  }, [dynamicOpts]);

  const grouped = useMemo(() => {
    const order: Array<SouqShortLinkOption['group']> = ['system', 'page', 'post', 'product'];
    return order
      .map((g) => ({
        group: g,
        items: allOptions.filter((o) => o.group === g),
      }))
      .filter((g) => g.items.length > 0);
  }, [allOptions]);

  const fieldCls =
    'w-full min-w-0 px-3 py-2.5 rounded-xl border text-xs outline-none box-border';
  const labelCls = 'text-[11px] font-bold block mb-1.5 min-w-0';

  const matched = allOptions.find((o) => o.path === short);

  return (
    <div className={`space-y-1.5 min-w-0 ${compact ? '' : ''}`} data-souq-short-link-field>
      {label ? <label className={labelCls}>{label}</label> : null}
      <div className="flex items-center gap-1.5 min-w-0">
        <Link2 className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden />
        <select
          className={fieldCls}
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          value={matched ? short : '__custom__'}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '__custom__') {
              onChange(short && !matched ? short : '/');
              return;
            }
            onChange(v);
          }}
          aria-label={isAr ? 'اختيار رابط قصير' : 'Pick short link'}
        >
          {grouped.map((g) => (
            <optgroup key={g.group} label={shortLinkGroupLabel(g.group, isAr)}>
              {g.items.map((o) => (
                <option key={o.path} value={o.path}>
                  {(isAr ? o.labelAr : o.labelEn) + `  ·  ${o.path}`}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="__custom__">{isAr ? 'مسار مخصص…' : 'Custom short path…'}</option>
        </select>
      </div>
      <input
        type="text"
        dir="ltr"
        value={short}
        onChange={(e) => onChange(toSouqShortPath(e.target.value))}
        onBlur={() => onChange(toSouqShortPath(short))}
        placeholder={isAr ? '/shop أو /blog/مقال' : '/shop or /blog/my-post'}
        className={fieldCls}
        style={{ background: 'var(--hover-bg)', borderColor: 'var(--border)' }}
        aria-label={isAr ? 'المسار القصير' : 'Short path'}
      />
      {hint ? (
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {hint}
        </p>
      ) : (
        <p className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isAr
            ? 'روابط قصيرة لكل الصفحات والمقالات والصفحات الداخلية — قابلة للتخصيص'
            : 'Short links for all pages, posts, and inner pages — fully customizable'}
        </p>
      )}
    </div>
  );
};
