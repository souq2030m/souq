import React, { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { packError } from '../../api/themePacks';
import type { ThemePack, ThemePackSection } from './themePackSchema';

type Mode = 'section' | 'add' | 'design';
export type EditorAi = { image: (prompt: string) => Promise<Blob>; edit: (pack: ThemePack, ask: string, mode: Mode, current?: ThemePackSection) => Promise<any> };

const IDEAS: Record<Mode, [string, string][]> = {
  section: [['Rewrite the text more attractively', 'أعد صياغة النص بأسلوب أجمل'], ['Make the text shorter', 'اجعل النص أقصر'], ['Try a different layout', 'جرّب تخطيطاً مختلفاً']],
  add: [['A wide banner for new arrivals', 'لافتة عريضة للمنتجات الجديدة'], ['Frequently asked questions', 'الأسئلة الشائعة'], ['A strip of store benefits', 'شريط مزايا المتجر']],
  design: [['Give it a luxurious look', 'امنحه مظهراً فاخراً'], ['Make it a dark theme', 'حوّله إلى مظهر داكن'], ['Use softer colors and rounded corners', 'استخدم ألواناً أهدأ وحواف مستديرة']],
};

/** Changes the design from a written request. The result is a normal edit that can be undone. */
export default function PackAiPanel({ ai, pack, sections, target, setTarget, nameOf, room, ar, apply }: {
  ai: EditorAi; pack: ThemePack; sections: ThemePackSection[]; target: string; setTarget: (t: string) => void;
  nameOf: (s: ThemePackSection) => string; room: boolean; ar: boolean; apply: (mode: Mode, out: any, id: string) => void;
}) {
  const l = (en: string, a: string) => (ar ? a : en);
  const [ask, setAsk] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const done = useRef(apply);
  done.current = apply;
  const current = sections.find((s) => s.id === target);
  const mode: Mode = current ? 'section' : target === '+add' && room ? 'add' : 'design';
  const go = async () => {
    setBusy(true);
    setNote(null);
    try {
      done.current(mode, await ai.edit(pack, ask.trim(), mode, current), target);
      setAsk('');
      setNote({ ok: true, text: l('Applied. Use Undo if you prefer the old version.', 'تم التطبيق. استخدم التراجع إن فضّلت النسخة السابقة.') });
    } catch (e) {
      setNote({ ok: false, text: packError(e, ar) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="tpe-sec tpe-fields">
      <label className="tpe-row"><span>{l('What to change', 'ما الذي تريد تغييره')}</span>
        <select value={mode === 'design' ? '' : target} disabled={busy} onChange={(e) => setTarget(e.target.value)}>
          <option value="">{l('Whole design (colors, fonts, header, footer)', 'التصميم كاملاً (الألوان والخطوط والرأس والتذييل)')}</option>
          {room && <option value="+add">+ {l('New section', 'قسم جديد')}</option>}
          {sections.map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}
        </select>
      </label>
      <label className="tpe-row"><span>{l('Your request', 'طلبك')}</span>
        <textarea value={ask} maxLength={1500} disabled={busy} placeholder={l('Describe the change in any language', 'صف التعديل بأي لغة')} onChange={(e) => setAsk(e.target.value)} />
      </label>
      <div className="tpe-chips">
        {IDEAS[mode].map(([en, a]) => <button key={en} type="button" disabled={busy} onClick={() => setAsk(l(en, a))}>{l(en, a)}</button>)}
      </div>
      <button type="button" className="tpe-primary" disabled={busy || ask.trim().length < 3} aria-busy={busy} onClick={go}>
        <Sparkles size={15} />{busy ? l('Working on it…', 'جارٍ التنفيذ…') : l('Apply with AI', 'تطبيق بالذكاء الاصطناعي')}
      </button>
      {note && <p role="status" className={note.ok ? 'tpe-ok' : 'tpe-bad'}>{note.text}</p>}
      <p className="tpe-hint">{l('To create a photo, open any image field and choose Create with AI.', 'لإنشاء صورة افتح أي حقل صورة واختر الإنشاء بالذكاء الاصطناعي.')}</p>
    </div>
  );
}
