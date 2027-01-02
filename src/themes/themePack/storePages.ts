import { useCallback, useEffect, useState } from 'react';
import { createThemePageApi, fetchThemePagesApi, type ThemePageRecord } from '../../api/tenantApi';
import { STANDARD_PAGES, pageSlug } from './standardPages';
import type { BiText } from './themePackSchema';

/** A content page shared with Dashboard → Pages. */
export type InfoPage = { slug: string; title: BiText; body: BiText; category: string; live: boolean; saved: boolean; key?: string };
const SYSTEM = new Set(['home', 'shop', 'product', 'cart', 'checkout', 'thankyou', '404']);
const starter = (slug: string) => STANDARD_PAGES.find((p) => p.slug === slug);

export const starterPage = (slug: string): InfoPage | undefined => {
  const s = starter(slug);
  return s && { slug, title: { en: s.en, ar: s.ar }, body: { en: s.bodyEn, ar: s.bodyAr }, category: s.category, live: true, saved: false };
};

function fromRow(r: ThemePageRecord & { content_en?: string; content_ar?: string; category?: string }): InfoPage | null {
  const lay = (r.published_layout || r.draft_layout || {}) as Record<string, string>;
  const body = { en: lay.contentEn || r.content_en || '', ar: lay.contentAr || r.content_ar || '' };
  const slug = pageSlug(r.slug);
  if (SYSTEM.has(r.type) || r.slug === 'order-tracking' || (!body.en && !body.ar && !starter(slug))) return null;
  const base = starterPage(slug);
  return {
    slug, key: r.slug, title: { en: r.title_en || base?.title.en || '', ar: r.title_ar || base?.title.ar || '' },
    body: body.en || body.ar ? body : base!.body, category: lay.category || r.category || 'custom', live: r.status === 'published', saved: true,
  };
}

async function load(storeId: string): Promise<InfoPage[]> {
  const rows = (await fetchThemePagesApi(storeId)).map(fromRow).filter((p): p is InfoPage => Boolean(p));
  const std = STANDARD_PAGES.map((s) => rows.find((r) => r.slug === s.slug) || starterPage(s.slug)!);
  return [...std, ...rows.filter((r) => !starter(r.slug))];
}

/** POST without an id updates the page with this slug or creates it. */
export async function saveInfoPage(storeId: string, p: InfoPage) {
  const std = Boolean(starter(p.slug));
  const layout = { contentEn: p.body.en, contentAr: p.body.ar, category: p.category, isSystemDefault: std };
  await createThemePageApi(storeId, {
    slug: p.key || p.slug, type: p.slug === 'about-us' ? 'about' : p.slug === 'contact-us' ? 'contact' : 'custom',
    title_en: p.title.en, title_ar: p.title.ar, draft_layout: layout, published_layout: p.live ? layout : null, status: p.live ? 'published' : 'draft',
  });
}

/** Creates the missing standard pages so they also appear in the dashboard. Existing pages are never touched. */
export async function ensureInfoPages(storeId: string): Promise<InfoPage[]> {
  const pages = await load(storeId);
  for (const p of pages) {
    if (p.saved) continue;
    await saveInfoPage(storeId, p);
    p.saved = true;
  }
  return pages;
}

export const STARTER_PAGES = STANDARD_PAGES.map((s) => starterPage(s.slug)!);

export function useInfoPages(storeId: string) {
  const [pages, setPages] = useState(STARTER_PAGES);
  useEffect(() => {
    let live = true;
    load(storeId).then((p) => live && setPages(p), () => undefined);
    return () => { live = false; };
  }, [storeId]);
  const put = useCallback((p: InfoPage) => setPages((all) => all.map((o) => (o.slug === p.slug ? p : o))), []);
  return { pages, setPages, put };
}
