import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, CreditCard, Gift, Headset, Quote, RefreshCw, Shield, Star, Truck, X } from 'lucide-react';
import type { ThemePackBlock, ThemePackSection } from './themePackSchema';
import { PayBadges } from './PackTopBar';
import { CategoryGrid, Rail, PackButton, PackImg, Toggle, PackLink, ProductGrid, colorVars, gridStyle, inCategory, pickProducts, plainText as plain, ratioOf, usePack, type PackStore } from './packUi';

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  truck: Truck, shield: Shield, refresh: RefreshCw, headset: Headset, gift: Gift, card: CreditCard, star: Star, clock: Clock,
};
const FLEX: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end' };

function Slide({ s, eager, className = '' }: { s: any; eager?: boolean; className?: string }) {
  const { t, l, pack } = usePack();
  const hasCopy = t(s.title) || t(s.subtitle) || t(s.highlight) || s.button;
  const style = { '--tp-shade': s.shade === undefined ? undefined : s.shade / 100, '--tp-copy': s.textColor, '--tp-fit': Math.max(0.6, Math.min(1, 20 / (t(s.title).length || 1))) } as React.CSSProperties;
  return (
    <div className={`tp-slide ${className}`} data-align={s.align || 'start'} data-v={s.valign} data-shade={s.shade === undefined ? undefined : ''} style={style}>
      <PackImg of={s} alt={t(s.title) || t(s.alt)} eager={eager} />
      {s.link && <PackLink to={s.link} className="tp-cover" label={t(s.title) || t(s.alt) || t(s.button?.label) || l('Open', 'فتح')}>{null}</PackLink>}
      {hasCopy && (
        <div className="tp-slide-copy">
          {t(s.title) && <h2>{t(s.title)}</h2>}
          {t(s.highlight) && <strong className="tp-mark">{t(s.highlight)}</strong>}
          {t(s.subtitle) && <p>{t(s.subtitle)}</p>}
          <PackButton b={s.button} variant={pack.style.bannerButton || (pack.header.layout === 'mega' ? 'outline' : undefined)} />
        </div>
      )}
    </div>
  );
}

function Hero({ s }: { s: ThemePackSection }) {
  const { l } = usePack();
  const [i, setI] = useState(0);
  const n = s.slides.length;
  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => !document.hidden && setI((v) => (v + 1) % n), 6000);
    return () => window.clearInterval(timer);
  }, [n, i]);
  const at = i % n;
  return (
    <div className={`tp-hero tp-hero-${s.layout}`} data-ratio={s.ratio} style={{ '--tp-ratio': ratioOf(s.ratio) } as React.CSSProperties}>
      <Slide key={at} s={s.slides[at]} eager />
      {n > 1 && (
        <div className="tp-hero-nav">
          <button type="button" aria-label={l('Previous', 'السابق')} onClick={() => setI((at + n - 1) % n)}><ChevronLeft size={18} /></button>
          <span>{at + 1} / {n}</span>
          <button type="button" aria-label={l('Next', 'التالي')} onClick={() => setI((at + 1) % n)}><ChevronRight size={18} /></button>
        </div>
      )}
    </div>
  );
}

function Block({ b }: { b: ThemePackBlock }) {
  const { t, asset } = usePack();
  const cls = `tp-b tp-b-${b.kind}${b.hideOn ? ` tp-hide-${b.hideOn}` : ''}`;
  const textAlign = b.align as React.CSSProperties['textAlign'];
  switch (b.kind) {
    case 'row':
    case 'column':
    case 'grid': {
      const style: React.CSSProperties = {
        ...(b.kind === 'grid' ? gridStyle(b.columns, b.mobileColumns || Math.min(2, b.columns)) : {}),
        gap: b.gap ?? 16,
        padding: b.padding ? `min(${b.padding}px, 6cqi)` : undefined,
        alignItems: b.align ? FLEX[b.align] : undefined,
        backgroundColor: b.background,
        ...(b.backgroundImage && { '--tp-bg': `url("${asset(b.backgroundImage)}")`, '--tp-mbg': b.mobileBackgroundImage && `url("${asset(b.mobileBackgroundImage)}")` }),
        borderRadius: b.radius,
        ...(b.grow ? { '--tp-grow': b.grow } : {}),
      } as React.CSSProperties;
      return (
        <div className={`${cls}${b.kind === 'grid' ? ' tp-grid' : ''}${b.stackOnMobile === false ? ' tp-nostack' : ''}`} style={style}>
          {b.children!.map((c, i) => <Block key={i} b={c} />)}
        </div>
      );
    }
    case 'heading':
      return <h3 className={`${cls} tp-h-${b.size || 'md'}`} style={{ color: b.color, textAlign }}>{t(b.text)}</h3>;
    case 'text':
      return <p className={cls} style={{ color: b.color, textAlign }}>{t(b.text)}</p>;
    case 'image': {
      const img = (
        <div className={cls} style={{ aspectRatio: b.ratio?.replace(':', '/'), borderRadius: b.radius }}>
          <PackImg of={b} alt={t(b.alt)} />
        </div>
      );
      return b.link ? <PackLink to={b.link} className="tp-b">{img}</PackLink> : img;
    }
    case 'button':
      return <div className={cls}><PackButton b={{ label: b.label, link: b.link }} variant={b.variant} /></div>;
    case 'products':
      return <div className={cls}><ProductGrid source={b.source} limit={b.limit} columns={b.columns} /></div>;
    default:
      return <div className={cls}><CategoryGrid limit={b.limit} columns={b.columns} /></div>;
  }
}

function Posts({ s }: { s: ThemePackSection }) {
  const { store, t, l } = usePack();
  const [open, setOpen] = useState<PackStore['posts'][number] | null>(null);
  return (
    <>
      <div className={`tp-grid tp-posts-${s.layout}`} style={gridStyle(s.layout === 'list' ? 1 : 3, 1)}>
        {store.posts.slice(0, s.limit).map((p) => (
          <button type="button" key={p.id} className="tp-post" onClick={() => setOpen(p)}>
            {p.image && <img src={p.image} alt="" loading="lazy" />}
            <span><strong>{t(p.title)}</strong><span className="tp-muted">{plain(t(p.excerpt))}</span></span>
          </button>
        ))}
      </div>
      {open && (
        <div className="tp-modal" role="dialog" aria-modal="true" onClick={() => setOpen(null)}>
          <article onClick={(e) => e.stopPropagation()}>
            <button type="button" className="tp-icon" aria-label={l('Close', 'إغلاق')} onClick={() => setOpen(null)}><X size={20} /></button>
            <h3>{t(open.title)}</h3>
            <p>{plain(t(open.content))}</p>
          </article>
        </div>
      )}
    </>
  );
}

function Products({ s }: { s: ThemePackSection }) {
  const { store, act, t, l } = usePack();
  const [cat, setCat] = useState('');
  const list = cat ? pickProducts(store.products.filter(inCategory(act, cat)), s.source, s.limit) : undefined;
  return (
    <>
      {s.bar && (
        <div className="tp-bar" data-align={s.headingAlign} style={{ background: s.bar.background, color: s.bar.color }}>
          <div><h2>{t(s.title)}</h2>{t(s.subtitle) && <p>{t(s.subtitle)}</p>}</div>
          <PackButton b={s.bar.button} />
        </div>
      )}
      {s.tabs && store.categories.length > 0 && (
        <div className="tp-chips tp-tabs">
          {[{ id: '', title: { en: 'All', ar: 'الكل' } }, ...store.categories.slice(0, 8)].map((c) => (
            <button type="button" key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{t(c.title)}</button>
          ))}
        </div>
      )}
      {list && !list.length ? <p className="tp-empty tp-muted">{l('No products found.', 'لا توجد منتجات.')}</p>
        : <ProductGrid source={s.source} limit={s.limit} columns={s.columns} layout={s.layout} list={list} gap={s.gap} tabs={Boolean(list)} />}
      {s.button && <div className="tp-more"><PackButton b={s.button} variant="outline" /></div>}
    </>
  );
}

export const showsPays = (s: ThemePackSection) => s.type === 'banner' && (s.payments ?? /pay|checkout/.test(s.id));

function Reviews({ s }: { s: ThemePackSection }) {
  const { store, act, t } = usePack();
  const list = store.reviews.slice(0, s.limit);
  const raised = s.layout === 'elevated';
  const rail = s.layout === 'carousel' || (raised && list.length > 3);
  return (
    <Rail className={`tp-grid tp-reviews-${s.layout} ${rail ? 'tp-carousel' : ''}`} style={gridStyle(3, 1)}>
      {list.map((r) => {
        const stars = Math.max(0, Math.min(5, Math.round(r.rating || 0)));
        const rating = stars > 0 && <span className="tp-stars" role="img" aria-label={`${stars}/5`} dir="ltr">{'★'.repeat(stars)}<i>{'★'.repeat(5 - stars)}</i></span>;
        const item = raised && r.productId ? store.products.find((p) => p.id === r.productId) : undefined;
        const pic = r.image || item?.image;
        const img = pic && <img src={pic} alt="" loading="lazy" width={160} height={120} />;
        if (!raised) return <figure key={r.id} className="tp-review">{rating}<blockquote>{t(r.quote)}</blockquote><figcaption>{t(r.author)}</figcaption></figure>;
        return (
          <figure key={r.id} className="tp-review">
            <div className="tp-review-top">
              <Quote size={34} aria-hidden />
              {img && (item ? <button type="button" aria-label={t(item.title)} onClick={() => act.product(item.id)}>{img}</button> : img)}
            </div>
            <blockquote>{t(r.quote)}</blockquote>
            <figcaption>
              <span className="tp-avatar" aria-hidden>{[...t(r.author).trim()][0]}</span>
              <span><b>{t(r.author)}</b><small className="tp-muted">{t(r.city) || t(item?.title)}</small></span>
              {rating}
            </figcaption>
          </figure>
        );
      })}
    </Rail>
  );
}

function Body({ s }: { s: ThemePackSection }) {
  const { store, t, pack } = usePack();
  switch (s.type) {
    case 'banner':
      return (
        <div className={`tp-banner tp-banner-${s.size || 'md'}`} data-align={s.align || 'between'}>
          <div className="tp-banner-copy">
            {t(s.title) && <h2>{t(s.title)}</h2>}
            {t(s.highlight) && <strong className="tp-mark">{t(s.highlight)}</strong>}
            {t(s.subtitle) && <p>{t(s.subtitle)}</p>}
            <PackButton b={s.button} variant={s.image ? pack.style.bannerButton || (pack.header.layout === 'mega' ? 'outline' : undefined) : undefined} />
          </div>
          {s.image && <PackImg of={s} alt={t(s.title)} />}
          {showsPays(s) && <PayBadges />}
        </div>
      );
    case 'hero':
      return <Hero s={s} />;
    case 'trust_strip':
      return (
        <div className={`tp-grid tp-trust tp-trust-${s.layout}`} style={gridStyle(Math.min(s.items.length, 4))}>
          {s.items.map((it: any, i: number) => {
            const Icon = ICONS[it.icon] || Star;
            return <div key={i}><Icon size={26} /><div><strong>{t(it.title)}</strong>{it.text && <p className="tp-muted">{t(it.text)}</p>}</div></div>;
          })}
        </div>
      );
    case 'categories':
      return <CategoryGrid limit={s.limit} columns={s.columns} layout={s.layout} mobile={s.mobileColumns} gap={s.gap} flow={s.flow} />;
    case 'products':
      return <Products s={s} />;
    case 'offers': {
      const round = s.layout === 'circles';
      const cols = s.layout === 'strip' ? 1 : s.columns || Math.min(s.items.length, round ? 6 : s.layout === 'carousel' ? 4 : 3);
      const rail = s.layout === 'carousel' || (round && s.items.length > cols);
      return (
        <Rail className={`tp-grid tp-offers tp-offers-${s.layout} ${rail ? 'tp-carousel' : ''}`} data-ratio={s.ratio}
          style={{ ...gridStyle(cols, s.mobileColumns || (round ? 3 : 1), s.gap), '--tp-ratio': ratioOf(s.ratio) } as React.CSSProperties}>
          {s.items.map((it: any, i: number) => <Slide key={i} s={it} />)}
        </Rail>
      );
    }
    case 'editorial':
      return (
        <div className={`tp-editorial tp-ed-${s.layout}`} data-align={s.headingAlign}>
          <PackImg of={s} alt={t(s.title)} />
          <div className="tp-ed-copy">
            {s.title && <h2>{t(s.title)}</h2>}
            {s.subtitle && <p className="tp-muted">{t(s.subtitle)}</p>}
            <p>{t(s.body)}</p>
            <PackButton b={s.button} />
          </div>
        </div>
      );
    case 'faq':
      return (
        <div className={`tp-faq tp-faq-${s.layout}`}>
          {s.items.map((it: any, i: number) => <Toggle key={i} title={t(it.question)}><p>{t(it.answer)}</p></Toggle>)}
        </div>
      );
    case 'reviews':
      return <Reviews s={s} />;
    case 'blog':
      return <Posts s={s} />;
    case 'marquee': {
      const words: string[] = s.items.map((it: any) => t(it.text)).filter(Boolean);
      const run = Array.from({ length: Math.max(1, Math.ceil(12 / (words.length || 1))) }, () => words).flat();
      return (
        <div className="tp-marquee">
          <div style={{ animationDuration: `${run.length * 4}s` }}>
            {[0, 1].map((k) => <p key={k} aria-hidden={k === 1}>{run.map((w, i) => <span key={i} aria-hidden={i >= words.length}>{w}</span>)}</p>)}
          </div>
        </div>
      );
    }
    default:
      return <Block b={s.root} />;
  }
}

const isEmpty = (s: ThemePackSection, store: PackStore) =>
  (s.type === 'products' && !pickProducts(store.products, s.source, 1).length) ||
  (s.type === 'categories' && !store.categories.length) ||
  (s.type === 'reviews' && !store.reviews.length) ||
  (s.type === 'blog' && !store.posts.length);

/** Plays a section's entrance once it scrolls into view. */
function Section({ s, effect, children }: { s: ThemePackSection; effect: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  const on = effect !== 'none';
  useEffect(() => {
    if (!on || seen) return;
    const io = new IntersectionObserver(([x]) => x.isIntersecting && setSeen(true), { rootMargin: '0px 0px -8% 0px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, [on, seen]);
  return (
    <section ref={ref} id={`tp-${s.id}`} className={`tp-section tp-s-${s.type}`} style={{ ...colorVars(s.colors), ...(s.spacing !== undefined && { paddingBlock: `min(${s.spacing}px, 8cqi)` }) }}
      data-fx={on ? effect : undefined} data-seen={on && seen ? '' : undefined}>
      {children}
    </section>
  );
}

export function PackHome({ sections }: { sections?: ThemePackSection[] }) {
  const { pack, store, t } = usePack();
  const all = pack.style.motion?.reveal || 'none';
  return (
    <>
      {(sections || pack.sections).filter((s) => s.visible && !isEmpty(s, store)).map((s) => {
        const own = ['hero', 'editorial', 'banner'].includes(s.type) || s.bar;
        const head = s.headingAlign || (s.type === 'reviews' && s.layout === 'elevated' ? 'center' : pack.style.headingAlign);
        const full = pack.style.frame !== 'boxed' && ((s.type === 'hero' && s.layout !== 'boxed') || s.type === 'marquee');
        return (
          <Section key={`${s.id}:${s.animation || all}`} s={s} effect={s.animation || (full || s.type === 'hero' ? 'none' : all)}>
            <div className={full ? '' : 'tp-wrap'}>
              {!own && (t(s.title) || t(s.subtitle)) && (
                <header className="tp-head" style={head ? { textAlign: head } : undefined}>
                  {t(s.title) && <h2>{t(s.title)}</h2>}
                  {t(s.subtitle) && <p className="tp-muted">{t(s.subtitle)}</p>}
                </header>
              )}
              <Body s={s} />
            </div>
          </Section>
        );
      })}
    </>
  );
}
