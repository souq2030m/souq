import React, { useEffect, useState } from 'react';
import { Loader2, Settings2, Wand2 } from 'lucide-react';
import { packApi, packError, type AutoSettings } from '../../../api/themePacks';
import { useToast } from '../../common/ToastProvider';
import { box, btn, field, muted, primary, usePackText } from '../../common/themePacks/PackAdminUi';
import { AUTO_DEFAULT, autoTheme, type AutoStep } from './autoTheme';
import { shotsOf, type Reference } from './designReference';
import type { Draft, Idea } from './packImport';

export type AutoHost = { exists: (id: string) => boolean; onDraft: (d: Draft) => void; onDone: (id: string) => void };

/** One-click theme creation with its saved settings. */
export default function AutoBuild({ idea, refs, host }: { idea: Idea; refs: Reference[]; host: AutoHost }) {
  const { ar, l } = usePackText();
  const { toast } = useToast();
  const [s, setS] = useState(AUTO_DEFAULT);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<AutoStep | null>(null);
  useEffect(() => { packApi.admin.auto().then((v) => v && setS(v), () => undefined); }, []);
  const set = (patch: Partial<AutoSettings>) => setS({ ...s, ...patch });
  const save = () => packApi.admin.saveAuto(s).then(() => { setOpen(false); toast(l('Settings saved.', 'تم حفظ الإعدادات.'), 'success'); }, (e) => toast(packError(e, ar), 'error'));
  const run = async () => {
    setBusy(['build']);
    try {
      const r = await autoTheme(idea, refs, await shotsOf(refs), s, host.exists, (...a) => setBusy(a));
      if (r.failed) toast(l('AI photos are unavailable on this key, so artwork in the theme colors was used. You can replace it anytime.', 'صور الذكاء الاصطناعي غير متاحة بهذا المفتاح، فاستُخدمت رسوم بألوان القالب. يمكنك استبدالها في أي وقت.'), 'error');
      if (r.saved) {
        toast(s.after === 'publish' ? l('Theme created and published.', 'تم إنشاء القالب ونشره.') : l('Theme saved as a draft.', 'تم حفظ القالب كمسودة.'), 'success');
        host.onDone(r.draft.pack.id);
      } else host.onDraft(r.draft);
    } catch (e) {
      toast(packError(e, ar), 'error');
    } finally { setBusy(null); }
  };
  const count = busy?.[1] ? ` ${busy[1]}/${busy[2]}` : '';
  const label = busy && { read: l('Studying the design…', 'جارٍ تحليل التصميم…'), build: l('Designing theme…', 'جارٍ تصميم القالب…'), images: l('Creating images', 'جارٍ إنشاء الصور'), upload: l('Uploading', 'جارٍ الرفع') }[busy[0]] + count;
  const row = (text: string, el: React.ReactNode) => <label className="grid gap-1 text-xs font-semibold">{text}{el}</label>;
  const pick = (k: 'images' | 'after', opts: string[][]) => (
    <select className={field} style={box} value={s[k]} onChange={(e) => set({ [k]: e.target.value })}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
  );
  const num = (k: 'max_images' | 'price_sar', min: number, max: number) => (
    <input type="number" className={field} style={box} min={min} max={max} value={s[k]} onChange={(e) => set({ [k]: Math.min(max, Math.max(min, Math.round(Number(e.target.value) || 0))) })} />
  );
  return (
    <div className="space-y-3">
      <button type="button" className={`${primary} w-full`} disabled={!!busy || (!refs.length && !idea.link.trim() && idea.text.trim().length < 3)} aria-busy={!!busy} onClick={run}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}{label || l('Create theme automatically', 'إنشاء القالب تلقائياً')}
      </button>
      <p className="text-xs leading-relaxed" style={muted} role="status">
        {busy ? l('This can take a few minutes. Keep this page open.', 'قد يستغرق ذلك بضع دقائق. أبقِ هذه الصفحة مفتوحة.')
          : l('Builds the design and images here. Shop, cart, checkout, account, tracking and policy pages connect automatically.', 'ينشئ التصميم والصور هنا. ترتبط صفحات المتجر والسلة والدفع والحساب والتتبع والسياسات تلقائياً.')}
      </p>
      <button type="button" className={`${btn} w-full`} style={box} aria-expanded={open} disabled={!!busy} onClick={() => setOpen(!open)}><Settings2 size={14} />{l('Automation settings', 'إعدادات الأتمتة')}</button>
      {open && (
        <div className="grid gap-3 rounded-xl p-3" style={box}>
          {row(l('Images', 'الصور'), pick('images', [['ai', l('AI photos', 'صور بالذكاء الاصطناعي')], ['art', l('Artwork in theme colors', 'رسوم بألوان القالب')], ['manual', l('I will upload them', 'سأرفعها بنفسي')]]))}
          {row(l('Maximum images', 'الحد الأقصى للصور'), num('max_images', 1, 10))}
          {row(l('When ready', 'عند الانتهاء'), pick('after', [['review', l('Show me for review', 'اعرضه للمراجعة')], ['draft', l('Save as draft', 'احفظه كمسودة')], ['publish', l('Publish to all stores', 'انشره لكل المتاجر')]]))}
          {row(l('Price in SAR (0 = free)', 'السعر بالريال (0 = مجاني)'), num('price_sar', 0, 100000))}
          <button type="button" className={primary} onClick={save}>{l('Save settings', 'حفظ الإعدادات')}</button>
        </div>
      )}
    </div>
  );
}
