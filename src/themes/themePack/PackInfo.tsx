import React from 'react';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { Page, plainText, usePack, type Lang, type PackStore } from './packUi';
import type { InfoPage } from './storePages';

export const fillPage = (s: string, store: PackStore, lang: Lang) => s
  .replace(/\{STORE_NAME\}/g, store.name[lang] || store.name.en || store.name.ar)
  .replace(/\{PHONE\}/g, store.phone).replace(/\{SUPPORT_EMAIL\}/g, store.email)
  .replace(/\{CITY\}/g, lang === 'ar' ? 'المملكة العربية السعودية' : 'Saudi Arabia').replace(/\{(CR|VAT)_NUMBER\}/g, '');

const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : x));

/** Renders headings, lists and bold text safely; HTML from the dashboard is reduced to text. */
function Body({ text }: { text: string }) {
  const src = /<\/?[a-z]/i.test(text) ? plainText(text.replace(/<h\d[^>]*>/gi, '\n### ').replace(/<\/h\d>/gi, '\n').replace(/<li[^>]*>/gi, '\n- ')) : text;
  return (
    <div className="tp-prose">
      {src.split('\n').map((raw, i) => {
        const s = raw.trim();
        if (!s) return null;
        if (/^#{1,6}\s/.test(s)) return <h2 key={i}>{bold(s.replace(/^#+\s*/, ''))}</h2>;
        if (/^[-*•]\s/.test(s)) return <p key={i} className="tp-li">{bold(s.slice(2))}</p>;
        return <p key={i}>{bold(s)}</p>;
      })}
    </div>
  );
}

export default function PackInfo({ page }: { page?: InfoPage }) {
  const { store, t, l, lang } = usePack();
  if (!page) return <Page title={l('Page not found', 'الصفحة غير موجودة')} narrow><p className="tp-muted tp-center">{l('This page is not available.', 'هذه الصفحة غير متاحة.')}</p></Page>;
  const wa = (store.whatsapp || '').replace(/\D/g, '').replace(/^05/, '9665');
  const ways: [React.ReactNode, string, string][] = [];
  if (page.slug === 'contact-us') {
    if (store.phone) ways.push([<Phone size={20} />, `tel:${store.phone.replace(/[^\d+]/g, '')}`, store.phone]);
    if (wa.length >= 9) ways.push([<MessageCircle size={20} />, `https://wa.me/${wa}`, l('Chat on WhatsApp', 'تواصل عبر واتساب')]);
    if (store.email) ways.push([<Mail size={20} />, `mailto:${store.email}`, store.email]);
  }
  return (
    <Page title={t(page.title)} narrow>
      <Body text={fillPage(t(page.body), store, lang)} />
      {ways.length > 0 && <div className="tp-ways">{ways.map(([icon, href, label]) => <a key={href} className="tp-box" href={href} target={href.startsWith('https') ? '_blank' : undefined} rel="noreferrer">{icon}<bdi>{label}</bdi></a>)}</div>}
    </Page>
  );
}
import './packOrders.css';
