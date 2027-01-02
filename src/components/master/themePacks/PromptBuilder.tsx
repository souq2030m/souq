import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ImagePlus, X } from 'lucide-react';
import { packLabel } from '../../../themes/themePack/packLabels';
import { useToast } from '../../common/ToastProvider';
import { box, btn, muted, primary, soft, usePackText } from '../../common/themePacks/PackAdminUi';
import AutoBuild, { type AutoHost } from './AutoBuild';
import BriefInput from './BriefInput';
import { MAX_REFS, readReference, sharedPalette, type Reference } from './designReference';
import type { RefSite } from '../../../api/themePacks';
import { buildPrompt, type Idea } from './packImport';

const CATEGORIES: [string, string, string][] = [
  ['general', 'General', 'عام'], ['fashion', 'Fashion', 'أزياء'], ['beauty', 'Beauty', 'تجميل'], ['perfume', 'Perfume', 'عطور'],
  ['food', 'Food', 'أطعمة'], ['electronics', 'Electronics', 'إلكترونيات'], ['gifts', 'Gifts', 'هدايا'], ['home', 'Home', 'منزل'],
  ['jewelry', 'Jewelry', 'مجوهرات'], ['kids', 'Kids', 'أطفال'],
];
const MOODS: [string, string, string][] = [
  ['modern and clean', 'Modern', 'عصري'], ['luxury and elegant', 'Luxury', 'فاخر'], ['minimal', 'Minimal', 'بسيط'],
  ['bold and colorful', 'Bold', 'جريء'], ['dark mode', 'Dark', 'داكن'], ['warm and traditional Saudi', 'Traditional', 'تراثي'],
];
const SECTIONS = ['hero', 'categories', 'products', 'offers', 'trust_strip', 'editorial', 'reviews', 'faq', 'blog', 'marquee', 'banner'];

export default function PromptBuilder({ copy, onSource, auto }: { auto: AutoHost; copy: (text: string) => void; onSource: (s: RefSite | null) => void }) {
  const { ar, l } = usePackText();
  const { toast } = useToast();
  const [idea, setIdea] = useState<Idea>({ text: '', category: '', mood: '', sections: [], link: '', site: null, rights: false });
  useEffect(() => onSource(idea.rights ? idea.site : null), [idea.rights, idea.site, onSource]);
  const { category, mood, sections } = idea;
  const set = (patch: Partial<Idea>) => setIdea({ ...idea, ...patch });
  const [refs, setRefs] = useState<Reference[]>([]);
  const [reading, setReading] = useState(false);
  const [drag, setDrag] = useState(false);
  const live = useRef(refs);
  live.current = refs;
  useEffect(() => () => live.current.forEach((r) => URL.revokeObjectURL(r.url)), []);
  const prompt = useMemo(() => buildPrompt({ ...idea, refs }), [idea, refs]);

  const add = async (files: File[]) => {
    let room = MAX_REFS - refs.length;
    const ok = room > 0 ? files.filter((f) => /^(image|video)\//.test(f.type)) : [];
    if (!ok.length) return toast(l(`Add up to ${MAX_REFS} images or videos.`, `أضف حتى ${MAX_REFS} صور أو مقاطع فيديو.`), 'error');
    setReading(true);
    for (const [i, f] of ok.entries()) {
      if (room <= 0) break;
      try {
        const r = await readReference(f, Math.max(1, room - (ok.length - i - 1)));
        room -= r.length;
        setRefs((all) => [...all, ...r]);
      } catch {
        toast(l(`Could not read ${f.name}.`, 'تعذرت قراءة الملف.'), 'error');
      }
    }
    setReading(false);
  };
  const copyImage = (r: Reference) => navigator.clipboard.write([new ClipboardItem({ 'image/png': r.blob })]).then(
    () => toast(l('Image copied. Paste it in your AI chat.', 'تم نسخ الصورة. الصقها في محادثة الذكاء الاصطناعي.'), 'success'),
    () => toast(l('Could not copy. Download it instead.', 'تعذر النسخ. نزّل الصورة بدلاً من ذلك.'), 'error'),
  );
  const downloadAll = async () => {
    const zip = new (await import('jszip')).default();
    refs.forEach((r, i) => zip.file(`reference-${String(i + 1).padStart(2, '0')}.png`, r.blob));
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await zip.generateAsync({ type: 'blob' })), download: 'references.zip' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} type="button" aria-pressed={on} onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition"
      style={on ? { ...soft, border: '1px solid var(--accent)' } : box}>
      {on && <Check size={13} />}{label}
    </button>
  );
  const group = (title: string, body: React.ReactNode) => (
    <div className="space-y-2"><p className="text-xs font-bold">{title}</p><div className="flex flex-wrap gap-2">{body}</div></div>
  );
  const contents = [
    l('Your brief and choices', 'وصفك واختياراتك'),
    ...(idea.link.trim() ? [l('Your reference website', 'الموقع المرجعي')] : []),
    ...(refs.length ? [l('Colors and layout notes from your reference', 'الألوان وملاحظات التصميم من مرجعك')] : []),
    l('Rules for Arabic and English text', 'قواعد النصوص العربية والإنجليزية'),
    l('All supported layouts, fonts and sections', 'جميع التخطيطات والخطوط والأقسام المدعومة'),
    l('Limits that keep the theme light and fast', 'حدود تبقي القالب خفيفاً وسريعاً'),
    l('A complete example theme', 'مثال كامل لقالب'),
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void add([...e.clipboardData.files]); } }}>
      <div className="space-y-5">
        <BriefInput value={idea} onChange={setIdea} refs={refs} />
        {group(l('Store type', 'نوع المتجر'), CATEGORIES.map(([v, en, a]) => chip(category === v, l(en, a), () => set({ category: category === v ? '' : v }))))}
        {!refs.length && !idea.link.trim() && group(l('Style', 'الأسلوب'), MOODS.map(([v, en, a]) => chip(mood === v, l(en, a), () => set({ mood: mood === v ? '' : v }))))}
        {!refs.length && !idea.link.trim() && group(l('Sections you want', 'الأقسام المطلوبة'), SECTIONS.map((s) => chip(sections.includes(s), packLabel(s, ar),
          () => set({ sections: sections.includes(s) ? sections.filter((x) => x !== s) : [...sections, s] }))))}
        <div className="space-y-2">
          <p className="text-xs font-bold">{l('Design reference (optional)', 'مرجع التصميم (اختياري)')}</p>
          <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); void add([...e.dataTransfer.files]); }}
            className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl p-6 text-center focus-within:ring-2"
            style={{ border: `2px dashed ${drag ? 'var(--accent)' : 'var(--border)'}`, background: drag ? soft.background : undefined }}>
            <span className="grid h-11 w-11 place-items-center rounded-full" style={soft}><ImagePlus size={20} /></span>
            <span className="text-sm font-semibold">{reading ? l('Reading file…', 'جارٍ قراءة الملف…') : l('Drop, paste or choose screenshots or a video', 'أفلت أو الصق أو اختر لقطات شاشة أو فيديو')}</span>
            <span className="text-xs" style={muted}>{l(`Best: one full-page screenshot or one per section, in order. Long pages are split automatically (up to ${MAX_REFS} images).`, `الأفضل: لقطة كاملة للصفحة أو لقطة لكل قسم بالترتيب. تُقسم الصفحات الطويلة تلقائياً (حتى ${MAX_REFS} صورة).`)}</span>
            <input type="file" multiple accept="image/*,video/*" className="sr-only" disabled={reading}
              onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) void add(f); }} />
          </label>
          {refs.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex gap-1">{sharedPalette(refs).map((c) => <span key={c} title={c} className="h-6 w-6 rounded-md" style={{ background: c, border: '1px solid var(--border)' }} />)}</span>
              <button type="button" className={btn} style={box} onClick={downloadAll}><Download size={13} />{l('Download all', 'تنزيل الكل')}</button>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {refs.map((r, i) => (
              <div key={r.id} className="relative overflow-hidden rounded-xl" style={box}>
                <img src={r.url} alt={r.name} className="h-36 w-full object-cover object-top" />
                <b className="absolute start-2 top-2 rounded-full px-2 text-xs" style={box}>{i + 1}</b>
                <button type="button" aria-label={l('Remove', 'إزالة')} className="absolute end-2 top-2 cursor-pointer rounded-full p-1.5" style={box}
                  onClick={() => { URL.revokeObjectURL(r.url); setRefs(refs.filter((x) => x !== r)); }}><X size={14} /></button>
                <div className="space-y-2 p-3">
                  <div className="flex gap-1.5">{r.colors.map((c) => <span key={c} title={c} className="h-6 flex-1 rounded-md" style={{ background: c, border: '1px solid var(--border)' }} />)}</div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btn} style={box} onClick={() => copyImage(r)}><Copy size={13} />{l('Copy image', 'نسخ الصورة')}</button>
                    <a className={btn} style={box} href={r.url} download={`reference-${i + 1}.png`}><Download size={13} />{l('Download', 'تنزيل')}</a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <aside className="space-y-4 self-start rounded-2xl p-4 lg:sticky lg:top-4" style={{ background: soft.background }}>
        <AutoBuild idea={idea} refs={refs} host={auto} />
        <p className="pt-4 text-sm font-bold" style={{ borderTop: '1px solid var(--border)' }}>{l('Your prompt includes', 'تتضمن التعليمات')}</p>
        <ul className="space-y-2 text-xs">
          {contents.map((c) => <li key={c} className="flex gap-2"><Check size={14} className="shrink-0" style={{ color: 'var(--accent)' }} />{c}</li>)}
        </ul>
        <button type="button" className={`${btn} w-full`} style={box} onClick={() => copy(prompt)}><Copy size={14} />{l('Copy prompt', 'نسخ التعليمات')}</button>
        {refs.length > 0 && <p className="text-xs font-semibold">{l('Attach the reference images in the same chat so the AI can see the layout.', 'أرفق الصور المرجعية في المحادثة نفسها ليرى الذكاء الاصطناعي التخطيط.')}</p>}
        <p className="text-xs leading-relaxed" style={muted}>{l('Paste it into ChatGPT, Claude, Gemini or Antigravity, then bring the answer to step 2.', 'الصقها في أي أداة ذكاء اصطناعي، ثم أضف النتيجة في الخطوة الثانية.')}</p>
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold">{l('View full prompt', 'عرض التعليمات كاملة')}</summary>
          <pre dir="ltr" className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl p-3 text-[11px]" style={box}>{prompt}</pre>
        </details>
      </aside>
    </div>
  );
}
