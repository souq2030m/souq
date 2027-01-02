import React, { useEffect, useState } from 'react';
import { Facebook, Ghost, Instagram, MessageCircle, Music2, Youtube } from 'lucide-react';
import { PackLink, colorVars, isInfoPage, usePack } from './packUi';
import { pageSlug } from './standardPages';

const SOCIAL: Record<string, React.ElementType> = { facebook: Facebook, instagram: Instagram, youtube: Youtube, tiktok: Music2, snapchat: Ghost, x: () => <b>𝕏</b> };
const UNITS = [['d', 'يوم'], ['h', 'ساعة'], ['m', 'دقيقة'], ['s', 'ثانية']];

export function Countdown({ end, children }: { end: number; children: React.ReactNode }) {
  const { lang } = usePack();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.floor((end - now) / 1000);
  if (!(s > 0)) return <span className="tp-deal">{children}</span>;
  const parts = [s / 86400, (s / 3600) % 24, (s / 60) % 60, s % 60];
  return (
    <span className="tp-deal">
      {children}
      <span className="tp-clock" role="timer">
        {parts.map((n, i) => <span key={i}><b>{String(Math.floor(n)).padStart(2, '0')}</b><small>{UNITS[i][lang === 'ar' ? 1 : 0]}</small></span>)}
      </span>
    </span>
  );
}

/** The pack's own quick links, or the store's standard ones on the full header. */
export function useTopLinks(): [string, string][] {
  const { pack, store, t, l } = usePack();
  const bar = pack.topBar;
  if (!bar?.visible) return [];
  if (bar.links) return bar.links.map((m) => [m.link, t(m.label)]);
  if (pack.header.layout !== 'mega') return [];
  const std: [string, string][] = [['/about', l('About us', 'من نحن')], ['/tracking', l('Track order', 'تتبع الطلب')], ['/contact', l('Contact us', 'اتصل بنا')], ['/account', l('My account', 'حسابي')]];
  return std.filter(([to]) => !isInfoPage(to.slice(1)) || store.pages?.some((p) => p.live && p.slug === pageSlug(to.slice(1))));
}

export function SocialIcons() {
  const { pack, store, l, act } = usePack();
  const wa = (store.whatsapp || '').replace(/\D/g, '').replace(/^05/, '9665');
  const list = pack.topBar?.social || (store.sample ? ['instagram', 'facebook', 'youtube'].map((network) => ({ network, link: '' })) : []);
  const chat = wa.length >= 9;
  if (!list.length && !chat) return null;
  return (
    <span className="tp-social">
      {list.map((m, i) => { const I = SOCIAL[m.network]; return m.link ? <PackLink key={i} to={m.link} label={m.network}><I size={15} /></PackLink>
        : <button key={i} type="button" aria-label={m.network} title={l('Add social links', 'إضافة روابط التواصل')} onClick={() => act.go('edit:topBar')}><I size={15} /></button>; })}
      {chat && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label={l('Chat on WhatsApp', 'تواصل عبر واتساب')}><MessageCircle size={15} /></a>}
    </span>
  );
}

/** Payment methods this store has connected. */
export function PayBadges() {
  const { store, t } = usePack();
  return store.pays?.length ? <ul className="tp-pays">{store.pays.map((p, i) => <li key={i}>{t(p)}</li>)}</ul> : null;
}

export default function PackTopBar() {
  const { pack, store, t } = usePack();
  const links = useTopLinks();
  const bar = pack.topBar;
  if (!bar?.visible) return null;
  const text = <PackLink to={bar.link}>{t(bar.text)}</PackLink>;
  const full = pack.header.layout === 'mega';
  const sale = full && bar.countdown !== false ? Math.min(...store.products.map((p) => Date.parse(p.endsAt || '')).filter((d) => d > Date.now())) : Infinity;
  const end = bar.countdown === false ? 0 : bar.endsAt ? Date.parse(bar.endsAt) : Number.isFinite(sale) ? sale : 0;
  if (!full && !bar.links && !bar.social && !end) return t(bar.text) ? <div className="tp-topbar" style={colorVars(bar.colors)}>{text}</div> : null;
  return (
    <div className="tp-topbar tp-topbar-full" style={colorVars(bar.colors)}>
      <div className="tp-wrap">
        {end > Date.now() ? <Countdown end={end}>{text}</Countdown> : full ? t(bar.text) && <span className="tp-deal">{text}</span> : text}
        <nav>
          {links.map(([to, label], i) => <PackLink key={i} to={to}>{label}</PackLink>)}
          <SocialIcons />
        </nav>
      </div>
    </div>
  );
}
