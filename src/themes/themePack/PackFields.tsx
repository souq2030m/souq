import React, { createContext, useContext, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { autoBilingualPair } from '../../i18n/autoBilingual';
import { THEME_PACK_SCHEMA, isSafeLink, type Rule, type Shape } from './themePackSchema';
import { packLabel } from './packLabels';
import { isOldLayout } from './packUi';

export const EditContext = createContext<{ ar: boolean; lang: 'en' | 'ar'; upload: (f: Blob) => Promise<string>; asset: (p: string) => string; image: string; images: string[]; colors: Record<string, string>; aiImage?: (prompt: string) => Promise<Blob> }>(null as any);
const useEdit = () => {
  const e = useContext(EditContext);
  return { ...e, l: (en: string, ar: string) => (e.ar ? ar : en), name: (k: string) => packLabel(k, e.ar) };
};

export const resolve = (r: Rule): Rule => (r.t === 'block' ? THEME_PACK_SCHEMA.block : r);
export const shapeOf = (r: Rule, v: any): Shape => {
  const x = resolve(r);
  return x.t === 'obj' ? x.f : x.t === 'kind' ? x.kinds[v?.[x.key]] || {} : {};
};
const isBi = (r: Rule) => r.t === 'obj' && 'en' in r.f && 'ar' in r.f;
const START: Record<string, number> = { columns: 4, shopColumns: 3, mobileColumns: 2, limit: 8, gap: 16, spacing: 40, shade: 40, padding: 24 };
const LINKS = ['/', '/products', '/categories', '/cart', '/account', '/tracking', '/about', '/contact', '/refund', '/shipping', '/privacy', '/terms'];
let seq = 0;
export const newId = (base: string) => `${base}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const SOCIAL: Record<string, string> = { instagram: 'instagram.com', facebook: 'facebook.com', youtube: 'youtube.com', tiktok: 'tiktok.com', snapchat: 'snapchat.com', x: 'x.com' };

/** Starting value for a newly added field, item or block. */
export function seed(r: Rule, key: string, image = '', kind?: string): any {
  if (isBi(r)) return { en: 'New text', ar: 'نص جديد' };
  switch (r.t) {
    case 'obj': return 'network' in r.f ? { network: 'instagram', link: `https://${SOCIAL.instagram}` } : Object.fromEntries(Object.entries(r.f).filter(([k]) => !k.endsWith('?')).map(([k, f]) => [k, seed(f, k, image)]));
    case 'block': return seed(THEME_PACK_SCHEMA.block, key, image, kind || 'column');
    case 'kind': {
      const k = kind || Object.keys(r.kinds)[0];
      return { ...seed({ t: 'obj', f: r.kinds[k] }, key, image), [r.key]: k };
    }
    case 'list': return Array.from({ length: Math.max(1, r.min) }, () => seed(r.of, key, image, 'heading'));
    case 're': return key === 'endsAt' ? new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 16) : newId('item');
    case 'image': return image;
    case 'bool': return true;
    case 'num': return Math.min(r.max, Math.max(r.min, START[key] || 0));
    case 'enum': return key === 'headingSize' ? 'md' : r.v.find((v) => v !== 'none' && !isOldLayout(key, v)) || r.v[0];
    case 'link': return '/products';
    case 'color': return key === 'color' || key === 'textColor' ? '#FFFFFF' : '#222222';
    default: return '';
  }
}

export function move<T>(list: T[], i: number, d: number): T[] {
  const next = [...list];
  [next[i], next[i + d]] = [next[i + d], next[i]];
  return next;
}

export function RowTools({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: number) => void; onRemove?: () => void }) {
  const { l } = useEdit();
  return (
    <span className="tpe-tools">
      <button type="button" disabled={i === 0} aria-label={l('Move up', 'تحريك لأعلى')} onClick={() => onMove(-1)}><ArrowUp size={15} /></button>
      <button type="button" disabled={i === n - 1} aria-label={l('Move down', 'تحريك لأسفل')} onClick={() => onMove(1)}><ArrowDown size={15} /></button>
      {onRemove && <button type="button" aria-label={l('Remove', 'حذف')} onClick={onRemove}><Trash2 size={15} /></button>}
    </span>
  );
}

function ImageField({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const { upload, asset, l, images, aiImage } = useEdit();
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<'' | 'pick' | 'ai'>('');
  const [ask, setAsk] = useState('');
  const latest = useRef(onChange);
  latest.current = onChange;
  const take = async (get: () => Promise<Blob>) => {
    setBusy(true);
    try { const url = await upload(await get()); latest.current(url); setPanel(''); } catch { /* reported by the editor */ } finally { setBusy(false); }
  };
  const toggle = (p: 'pick' | 'ai') => setPanel(panel === p ? '' : p);
  return (
    <div className="tpe-stack">
      <label className="tpe-img" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file && !busy) take(async () => file); }}>
        {value && <img src={asset(value)} alt="" />}
        <span>{busy ? l('Working…', 'جارٍ التنفيذ…') : value ? l('Change image', 'تغيير الصورة') : l('Upload image', 'رفع صورة')}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) take(async () => file);
        }} />
      </label>
      <div className="tpe-tools">
        {images.length > 1 && <button type="button" className="tpe-add" aria-expanded={panel === 'pick'} onClick={() => toggle('pick')}>{l('Theme images', 'صور القالب')}</button>}
        {aiImage && <button type="button" className="tpe-add" aria-expanded={panel === 'ai'} onClick={() => toggle('ai')}>{l('Create with AI', 'إنشاء بالذكاء الاصطناعي')}</button>}
      </div>
      {panel === 'pick' && (
        <div className="tpe-pics">
          {images.map((p, i) => <button key={p} type="button" aria-pressed={p === value} aria-label={`${l('Image', 'صورة')} ${i + 1}`} onClick={() => { onChange(p); setPanel(''); }}><img src={asset(p)} alt="" loading="lazy" /></button>)}
        </div>
      )}
      {panel === 'ai' && aiImage && (
        <>
          <textarea value={ask} maxLength={800} aria-label={l('Describe the image', 'صف الصورة')} placeholder={l('Describe the image you want', 'صف الصورة التي تريدها')} onChange={(e) => setAsk(e.target.value)} />
          <button type="button" className="tpe-primary" disabled={busy || ask.trim().length < 5} onClick={() => take(() => aiImage(ask.trim()))}>{l('Create image', 'إنشاء الصورة')}</button>
        </>
      )}
    </div>
  );
}

function ColorField({ label, value, onChange, unset }: { label: string; value: string; onChange: (v: string) => void; unset?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const type = (raw: string) => {
    const v = '#' + raw.replace(/[^0-9a-f]/gi, '').slice(0, 6);
    if (v.length === 7) { setDraft(null); onChange(v.toUpperCase()); } else setDraft(v);
  };
  return (
    <span className="tpe-swatch" dir="ltr" data-unset={unset ? '' : undefined}>
      <input value={draft ?? value} maxLength={7} aria-label={label} onChange={(e) => type(e.target.value)} onBlur={() => setDraft(null)} />
      <input type="color" value={value.toLowerCase()} aria-label={label} onChange={(e) => onChange(e.target.value.toUpperCase())} />
    </span>
  );
}

function Field({ k, rule, value, onChange }: { k: string; rule: Rule; value: any; onChange: (v: any) => void }) {
  const { lang, l, name, image } = useEdit();
  const r = resolve(rule);
  if (isBi(r)) {
    const max = ((r as any).f.en as { max: number }).max;
    const Tag = max > 200 ? 'textarea' : 'input';
    const other = lang === 'ar' ? 'en' : 'ar';
    // One box edits the language on screen and keeps a separate translation for the other one.
    const type = (raw: string) => {
      const text = raw.replace(/<(?=[/a-zA-Z!])/g, '');
      const pair = autoBilingualPair(text);
      const own = value[other] && value[other] !== value[lang];
      onChange(own && pair.en === pair.ar && text.trim() ? { ...value, [lang]: text } : pair);
    };
    return <Tag value={value[lang] || value[other] || ''} dir={lang === 'ar' ? 'rtl' : 'ltr'} maxLength={max} aria-label={name(k)} onChange={(e) => type(e.target.value)} />;
  }
  switch (r.t) {
    case 'bool': return <input type="checkbox" checked={value} aria-label={name(k)} onChange={(e) => onChange(e.target.checked)} />;
    case 'num': return (
      <span className="tpe-range">
        <input type="range" min={r.min} max={r.max} value={value} aria-label={name(k)} onChange={(e) => onChange(Number(e.target.value))} />
        <output>{value}</output>
      </span>
    );
    case 'enum': return <select value={value} aria-label={name(k)} onChange={(e) => onChange(e.target.value)}>{r.v.filter((o) => !isOldLayout(k, o)).map((o) => <option key={o} value={o}>{name(o)}</option>)}</select>;
    case 'color': return <ColorField label={name(k)} value={value} onChange={onChange} />;
    case 'link': return <input dir="ltr" list="tpe-links" value={value} aria-label={name(k)} aria-invalid={!isSafeLink(value)} placeholder="/products" onChange={(e) => onChange(e.target.value.trim())} />;
    case 're': return <input type="datetime-local" dir="ltr" value={value} aria-label={name(k)} onChange={(e) => e.target.value && onChange(e.target.value.slice(0, 16))} />;
    case 'image': return <ImageField value={value} onChange={onChange} />;
    case 'list': {
      const item = resolve(r.of);
      const canAdd = value.length < r.max;
      const last = value[value.length - 1];
      const title = (v: any, i: number) => {
        const b = v.title || v.label || v.question || v.text;
        return item.t === 'kind' ? name(v[item.key]) : b?.[lang] || (v.network && name(v.network)) || `${l('Item', 'عنصر')} ${i + 1}`;
      };
      return (
        <div className="tpe-list">
          {value.map((v: any, i: number) => (
            <details key={i} open={value.length === 1 || undefined}>
              <summary>{title(v, i)}</summary>
              <RowTools i={i} n={value.length} onMove={(d) => onChange(move(value, i, d))}
                onRemove={value.length > r.min ? () => onChange(value.filter((_: any, j: number) => j !== i)) : undefined} />
              <Fields shape={shapeOf(item, v)} value={v} onChange={(nv) => onChange(value.map((o: any, j: number) => (j === i ? nv : o)))} />
            </details>
          ))}
          {canAdd && item.t === 'obj' && <button type="button" className="tpe-add" onClick={() => onChange([...value, structuredClone(last)])}>+ {l('Add item', 'إضافة عنصر')}</button>}
          {canAdd && item.t === 'kind' && (
            <select value="" aria-label={l('Add item', 'إضافة عنصر')} onChange={(e) => onChange([...value, seed(item, k, image, e.target.value)])}>
              <option value="" disabled>+ {l('Add item', 'إضافة عنصر')}</option>
              {Object.keys(item.kinds).map((o) => <option key={o} value={o}>{name(o)}</option>)}
            </select>
          )}
        </div>
      );
    }
    case 'obj':
    case 'kind': return <Fields shape={shapeOf(r, value)} value={value} onChange={onChange} />;
    default: return null;
  }
}

export const LinkOptions = ({ extra = [] }: { extra?: string[] }) => <datalist id="tpe-links">{[...LINKS, ...extra].map((v) => <option key={v} value={v} />)}</datalist>;
const HIDDEN = new Set(['id', 'type', 'kind']);
const FIRST = ['slides', 'items', 'root', 'children', 'image', 'mobileImage', 'backgroundImage', 'mobileBackgroundImage', 'body'];
const LAST = ['colors', 'animation', 'spacing', 'headingAlign', 'hideOn'];
const rank = (k: string) => (FIRST.includes(k) ? 0 : LAST.includes(k) ? 2 : 1);
const OPEN = ['social', 'menu', 'slides', 'items', 'children', 'root', 'motion', 'button', 'links', 'colors', 'bar'];

/** Form generated from the schema, so every pack field is editable. `auto` shows the value used while a field is unset. */
export function Fields({ shape, value, onChange, skip = [], auto = {} }: { shape: Shape; value: any; onChange: (v: any) => void; skip?: string[]; auto?: Record<string, any> }) {
  const { l, name, image, colors, lang } = useEdit();
  const [added, setAdded] = useState('');
  const now = useRef({ value, onChange });
  now.current = { value, onChange };
  const set = (k: string, v: any) => {
    const { value, onChange } = now.current;
    const next = { ...value, [k]: v };
    if (v === undefined) delete next[k];
    if (k === 'image' && v === undefined) ['mobileImage', 'imageAr', 'mobileImageAr'].forEach((x) => delete next[x]);
    if (k === 'backgroundImage' && v === undefined) delete next.mobileBackgroundImage;
    if (k === 'endsAt' && v) next.countdown = true;
    if (k === 'network' && Object.values(SOCIAL).some((d) => value.link === `https://${d}`)) next.link = `https://${SOCIAL[v]}`;
    onChange(next);
  };
  const rows = Object.entries(shape).map(([raw, rule]) => ({ k: raw.replace('?', ''), optional: raw.endsWith('?'), rule, r: resolve(rule) }))
    .filter(({ k }) => !HIDDEN.has(k) && !skip.includes(k) && !(k.endsWith('Ar') && k.includes('mage')) && !(k === 'mobileImage' && !value.image) && !(k === 'mobileBackgroundImage' && !value.backgroundImage))
    .sort((a, b) => rank(a.k) - rank(b.k));
  // With separate pictures per language, the two image boxes edit the language on screen.
  const split = Boolean(value.imageAr || value.mobileImageAr);
  const slot = (k: string) => (split && lang === 'ar' && (k === 'image' || k === 'mobileImage') ? `${k}Ar` : k);
  const unsplit = () => { const { imageAr, mobileImageAr, ...rest } = now.current.value; now.current.onChange(rest); };
  return (
    <div className="tpe-fields">
      {rows.map(({ k: base, optional: opt, rule, r }) => {
        const k = slot(base);
        const optional = opt || (k === 'imageAr');
        const v = value[k] ?? (k === 'imageAr' ? value.image : undefined);
        const group = !isBi(r) && (r.t === 'obj' || r.t === 'kind' || r.t === 'list');
        const remove = optional && value[k] !== undefined && (
          <button type="button" className="tpe-x" aria-label={`${l('Clear', 'مسح')} ${name(base)}`} title={l('Clear', 'مسح')} onClick={() => set(k, undefined)}>×</button>
        );
        const put = (nv: any) => set(k, nv);
        if (v === undefined) {
          let input: React.ReactNode = <button type="button" className="tpe-add" onClick={() => { setAdded(k); put(seed(rule, k, image)); }}>+ {l('Add', 'إضافة')}</button>;
          let cls = '';
          if (r.t === 'image') input = <ImageField onChange={put} />;
          else if (isBi(r)) input = <Field k={k} rule={r} value={{ en: '', ar: '' }} onChange={(nv) => put(nv.en || nv.ar ? nv : undefined)} />;
          else if (r.t === 'enum') input = (
            <select value="" aria-label={name(k)} onChange={(e) => put(e.target.value)}>
              <option value="" disabled>{l('Default', 'افتراضي')}{auto[k] ? ` (${name(auto[k])})` : ''}</option>
              {r.v.filter((o) => !isOldLayout(k, o)).map((o) => <option key={o} value={o}>{name(o)}</option>)}
            </select>
          );
          else if (k === 'endsAt') input = <Field k={k} rule={r} value="" onChange={put} />;
          else if (r.t === 'bool') { cls = 'tpe-bool'; input = <Field k={k} rule={r} value={Boolean(auto[k])} onChange={put} />; }
          else if (r.t === 'color') { cls = 'tpe-color'; input = <ColorField unset label={name(k)} value={colors[k] || seed(rule, k)} onChange={put} />; }
          else if (r.t === 'link') input = <input dir="ltr" list="tpe-links" value="" aria-label={name(k)} placeholder="/products" onChange={(e) => put(e.target.value.trim() || undefined)} />;
          return <div key={k} className={`tpe-row ${cls}`}><span>{name(base)}</span>{input}</div>;
        }
        if (group) {
          return (
            <details key={k} className="tpe-group" open={OPEN.includes(k) || added === k}>
              <summary>{name(k)}</summary>
              {remove && <button type="button" className="tpe-bad tpe-drop" onClick={() => put(undefined)}>{k === 'colors' ? l('Use global colors', 'استخدام الألوان العامة') : `${l('Remove', 'حذف')} ${name(k)}`}</button>}
              <Field k={k} rule={r} value={v} onChange={put} />
            </details>
          );
        }
        return (
          <div key={k} className={`tpe-row tpe-${r.t}`}>
            <span>{name(base)}{remove}</span>
            <Field k={k} rule={r} value={v} onChange={put} />
            {base === 'image' && 'imageAr?' in shape && (
              <button type="button" className="tpe-add" onClick={() => (split ? unsplit() : set('imageAr', value.image))}>
                {split ? l('Use one image for both languages', 'استخدام صورة واحدة للغتين') : l('Use a separate image per language', 'استخدام صورة مختلفة لكل لغة')}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
