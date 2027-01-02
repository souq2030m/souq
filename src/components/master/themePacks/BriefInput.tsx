import React, { useEffect, useRef, useState } from 'react';
import { Link2, Loader2, Mic, Sparkles, Square, Undo2 } from 'lucide-react';
import { packApi, packError } from '../../../api/themePacks';
import { useToast } from '../../common/ToastProvider';
import { box, btn, field, muted, primary, usePackText } from '../../common/themePacks/PackAdminUi';
import { sharedPalette, shotsOf, type Reference } from './designReference';
import type { Idea } from './packImport';

const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

/** Theme description with voice typing, a reference link and AI expansion. */
export default function BriefInput({ value, onChange, refs }: { value: Idea; onChange: (v: Idea) => void; refs: Reference[] }) {
  const { ar, locale, l } = usePackText();
  const { toast } = useToast();
  const [lang, setLang] = useState(ar ? 'ar-SA' : 'ur-PK');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [before, setBefore] = useState<Idea | null>(null);
  const rec = useRef<any>(null);
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => () => rec.current?.abort(), []);

  const listen = () => {
    if (listening) return rec.current?.stop();
    if (!Speech) return toast(l('Voice typing needs Chrome or Edge.', 'الكتابة الصوتية تتطلب متصفح كروم أو إيدج.'), 'error');
    const r = new Speech();
    const start = value.text.trim();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e: any) => {
      const said = Array.from(e.results as ArrayLike<any>, (x) => x[0].transcript).join(' ');
      onChange({ ...latest.current, text: [start, said.trim()].filter(Boolean).join(' ') });
    };
    r.onerror = (e: any) => {
      if (e.error === 'aborted' || e.error === 'no-speech') return;
      toast(e.error === 'not-allowed' ? l('Allow microphone access to use voice typing.', 'اسمح بالوصول إلى الميكروفون لاستخدام الكتابة الصوتية.')
        : l('Voice typing stopped. Please try again.', 'توقفت الكتابة الصوتية. حاول مرة أخرى.'), 'error');
    };
    r.onend = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  };

  const link = value.link.trim();
  const suggest = async (url = '') => {
    if (busy) return;
    rec.current?.abort();
    setBusy(true);
    try {
      const shots = await shotsOf(refs);
      const s = await packApi.admin.brief(value.text, locale, url, { shots, palette: sharedPalette(refs), rights: value.rights });
      setBefore(value);
      onChange({ rights: value.rights, link: value.link, site: s.site || value.site, text: s.brief, category: s.category || value.category, mood: s.mood || value.mood, sections: s.sections.length ? s.sections : value.sections });
    } catch (e) {
      toast(packError(e, ar), 'error');
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-2">
      <label htmlFor="tp-link" className="block text-xs font-bold">{l('Website link (optional)', 'رابط موقع (اختياري)')}</label>
      <div className="flex flex-wrap gap-2 pb-3">
        <input id="tp-link" type="url" dir="ltr" maxLength={500} disabled={busy} value={value.link} className={`${field} flex-1 basis-56`} style={box}
          onChange={(e) => onChange({ ...value, link: e.target.value, site: null, rights: false })}
          onKeyDown={(e) => { if (e.key === 'Enter' && link) { e.preventDefault(); void suggest(link); } }}
          placeholder={l('https://example.com', 'https://example.com')} />
        <button type="button" className={btn} style={box} disabled={busy || (!link && !refs.length)} aria-busy={busy} onClick={() => suggest(link)}>
          {busy && (link || refs.length) ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />}{refs.length ? l('Analyze design', 'تحليل التصميم') : l('Build from link', 'إنشاء من الرابط')}
        </button>
        {value.site && (
          <div className="flex w-full flex-wrap items-center gap-2 text-xs" style={muted}>
            <span dir="auto" className="min-w-0 truncate">{value.site.title}</span>
            {!refs.length && <span className="flex gap-1">{value.site.colors.map((c) => <span key={c} title={c} className="h-4 w-4 rounded" style={{ background: c, border: '1px solid var(--border)' }} />)}</span>}
            {value.site.fonts.length > 0 && <span dir="ltr">{value.site.fonts.join(', ')}</span>}
          </div>
        )}
        {(link || refs.length > 0) && (
          <label className="flex w-full cursor-pointer items-start gap-2 text-xs">
            <input type="checkbox" className="mt-0.5" checked={value.rights} disabled={busy} style={{ accentColor: 'var(--accent)' }}
              onChange={(e) => onChange({ ...value, rights: e.target.checked, site: null })} />
            <span>{l('I own this website or have permission to reuse it. Import its original text and images.', 'أملك هذا الموقع أو لدي إذن باستخدامه. استورد نصوصه وصوره الأصلية.')}</span>
          </label>
        )}
      </div>
      <label htmlFor="tp-brief" className="block text-xs font-bold">{l('Describe your theme', 'صف القالب')}</label>
      <div className="overflow-hidden rounded-xl focus-within:ring-2 focus-within:ring-[var(--accent)]" style={box}>
        <textarea id="tp-brief" dir="auto" rows={value.text.length > 900 ? 14 : value.text.length > 200 ? 6 : 3} maxLength={6000} disabled={busy} value={value.text}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
          className="block w-full resize-y bg-transparent p-3.5 text-sm leading-relaxed outline-none disabled:opacity-60" style={{ border: 0, boxShadow: 'none', background: 'transparent' }}
          placeholder={l('Type or say your idea, e.g. I need a luxury perfume store. Then press AI suggest.', 'اكتب فكرتك أو قلها، مثل: أريد متجر عطور فاخراً. ثم اضغط اقتراح ذكي.')} />
        <div className="flex flex-wrap items-center gap-2 p-2.5" style={{ borderTop: '1px solid var(--border)' }}>
          <button type="button" className={btn} aria-pressed={listening} disabled={busy} onClick={listen}
            style={listening ? { background: '#e11d48', color: '#fff', border: '1px solid #e11d48' } : box}>
            {listening ? <><Square size={13} />{l('Stop', 'إيقاف')}</> : <><Mic size={14} />{l('Voice', 'صوت')}</>}
          </button>
          <select value={lang} disabled={listening} onChange={(e) => setLang(e.target.value)} aria-label={l('Voice language', 'لغة الصوت')}
            className="rounded-xl px-2 py-2 text-xs" style={box}>
            <option value="ur-PK">{l('Urdu', 'الأردية')}</option>
            <option value="en-US">{l('English', 'الإنجليزية')}</option>
            <option value="ar-SA">{l('Arabic', 'العربية')}</option>
          </select>
          <span className="flex-1" />
          {before && (
            <button type="button" className={btn} style={box} disabled={busy} onClick={() => { onChange(before); setBefore(null); }}>
              <Undo2 size={14} />{l('Undo', 'تراجع')}
            </button>
          )}
          <button type="button" className={primary} disabled={busy || (!refs.length && value.text.trim().length < 3)} aria-busy={busy} onClick={() => suggest(refs.length ? link : '')}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {busy ? l('Writing…', 'جارٍ الكتابة…') : l('AI suggest', 'اقتراح ذكي')}
          </button>
        </div>
      </div>
    </div>
  );
}
