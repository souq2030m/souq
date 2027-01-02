import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Wand2, FileArchive, ImagePlus, Upload } from 'lucide-react';
import { packError, packStatus, type RefSite } from '../../../api/themePacks';
import { useToast } from '../../common/ToastProvider';
import { box, btn, field, muted, primary, soft, usePackText } from '../../common/themePacks/PackAdminUi';
import { validateThemePack } from '../../../themes/themePack/themePackSchema';
import { draftFromZip, importImages, uploadDraft, type Draft } from './packImport';
import { fillImages, pastedDraft } from './autoTheme';
import PromptBuilder from './PromptBuilder';

const PackPreview = lazy(() => import('./PackPreview'));
const ACCEPT = 'image/webp,image/png,image/jpeg';
const stem = (p: string) => p.split('/').pop()!.replace(/\.\w+$/, '').toLowerCase();

export default function PackUpload({ exists, onDone }: { exists: (id: string) => boolean; onDone: (id: string) => void }) {
  const { ar, l } = usePackText();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [replace, setReplace] = useState(false);
  const [preview, setPreview] = useState(false);
  const [source, setSource] = useState<RefSite | null>(null);
  const added = useRef<Record<string, string>>({});
  useEffect(() => () => Object.values(added.current).forEach(URL.revokeObjectURL), []);
  const asset = (p: string) => added.current[p] || urls[p] || '/images/souq-placeholder-product.svg';

  const urls = useMemo(() => Object.fromEntries(Object.entries(draft?.images || {}).map(([p, b]) => [p, URL.createObjectURL(b)])), [draft?.images]);
  useEffect(() => () => Object.values(urls).forEach(URL.revokeObjectURL), [urls]);

  const copy = (value: string) => navigator.clipboard.writeText(value).then(
    () => toast(l('Copied.', 'تم النسخ.'), 'success'),
    () => toast(l('Could not copy.', 'تعذر النسخ.'), 'error'),
  );
  const load = async (res: { draft?: Draft; errors: string[] }) => {
    setDraft(res.draft || null);
    setErrors(res.errors);
    setReplace(false);
    if (res.draft) setStep(2);
    if (res.draft && source && !Object.keys(res.draft.images).length) {
      try {
        const got = await importImages(res.draft, source, (n) => setBusy(l(`Importing ${n}…`, `جارٍ الاستيراد ${n}…`)));
        setDraft((d) => d && { ...d, images: { ...got, ...d.images } });
      } finally { setBusy(''); }
    }
  };
  const editor = {
    save: async (pack: Draft['pack']) => setDraft((d) => d && { ...d, pack, wanted: validateThemePack(pack).images }),
    upload: async (b: Blob) => {
      const path = `images/edit-${Date.now().toString(36)}-${Object.keys(added.current).length}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`;
      added.current[path] = URL.createObjectURL(b);
      setDraft((d) => d && { ...d, images: { ...d.images, [path]: b } });
      return path;
    },
  };
  const fill = async () => {
    if (!draft) return;
    try {
      const r = await fillImages(draft, true, {}, (n, of) => setBusy(l(`Creating ${n}/${of}…`, `جارٍ الإنشاء ${n}/${of}…`)));
      setDraft((x) => x && { ...x, images: { ...r.images, ...x.images } });
      if (r.failed) toast(l('AI photos are unavailable on this key, so artwork in the theme colors was used.', 'صور الذكاء الاصطناعي غير متاحة بهذا المفتاح، فاستُخدمت رسوم بألوان القالب.'), 'error');
    } finally { setBusy(''); }
  };
  const loadZip = async (f?: File) => f && load(await draftFromZip(f));
  const attach = (files: File[], target?: string) => setDraft((d) => {
    if (!d) return d;
    const images = { ...d.images };
    if (target) images[target] = files[0];
    else {
      const rest = files.filter((f) => {
        const hit = d.wanted.find((p) => stem(p) === stem(f.name));
        if (hit) images[hit] = f;
        return !hit;
      });
      for (const p of d.wanted) if (!images[p] && rest.length) images[p] = rest.shift()!;
    }
    return { ...d, images };
  });
  const input = (onFiles: (f: File[]) => void, accept = ACCEPT, multiple = false) => (
    <input type="file" className="sr-only" accept={accept} multiple={multiple} disabled={!!busy}
      onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) onFiles(f); }} />
  );
  const drop = (onFiles: (f: File[]) => void) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) onFiles(f); },
  });
  const upload = async (force: boolean) => {
    if (!draft) return;
    if (!force && exists(draft.pack.id)) return setReplace(true);
    setBusy('…');
    try {
      await uploadDraft(draft, force, (n) => setBusy(`${n}/${draft.wanted.length}`));
      toast(force ? l('Theme uploaded.', 'تم رفع القالب.') : l('Theme is now free for all stores.', 'القالب متاح الآن مجاناً لجميع المتاجر.'), 'success');
      onDone(draft.pack.id);
    } catch (e) {
      if (packStatus(e) === 409) setReplace(true);
      else toast(packError(e, ar), 'error');
    } finally { setBusy(''); }
  };
  const missing = draft ? draft.wanted.filter((p) => !draft.images[p]).length : 0;
  const steps = [l('Describe theme', 'وصف القالب'), l('Add result', 'إضافة النتيجة'), l('Review & upload', 'المراجعة والرفع')];

  return (
    <div className="overflow-hidden rounded-2xl shadow-sm" style={box}>
      <ol className="grid grid-cols-3" style={{ borderBottom: '1px solid var(--border)' }}>
        {steps.map((s, i) => (
          <li key={s}>
            <button type="button" disabled={i === 2 && !draft} aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}
              className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 p-3 text-xs font-semibold disabled:cursor-default disabled:opacity-50 sm:flex-row sm:gap-2 sm:p-4 sm:text-sm"
              style={step === i ? { ...soft, boxShadow: 'inset 0 -2px var(--accent)' } : muted}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs" style={step >= i ? { background: 'var(--portal-cta)', color: '#fff' } : box}>
                {step > i ? <Check size={14} /> : i + 1}
              </span>
              {s}
            </button>
          </li>
        ))}
      </ol>
      <div className="p-4 sm:p-6">
        <div hidden={step !== 0} className="space-y-5">
          <PromptBuilder copy={copy} onSource={setSource} auto={{ exists, onDone, onDraft: (x) => { setDraft(x); setErrors([]); setReplace(false); setStep(2); } }} />
          <div className="flex justify-end">
            <button type="button" className={btn} style={box} onClick={() => setStep(1)}>{l('I have my result, continue', 'لدي النتيجة، متابعة')}</button>
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-3">
                <p className="text-sm font-bold">{l('Paste the AI answer', 'الصق إجابة الذكاء الاصطناعي')}</p>
                <textarea dir="ltr" rows={10} className={`${field} w-full font-mono text-xs`} style={box} value={text} onChange={(e) => setText(e.target.value)}
                  aria-label={l('Theme code', 'رمز القالب')} placeholder='{ "format": 1, "id": "theme-pack-..." }' />
                <button type="button" className={primary} disabled={!text.trim()} onClick={() => load(pastedDraft(text))}>{l('Check code', 'فحص الرمز')}</button>
              </div>
              <label {...drop(([f]) => loadZip(f))} className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl p-8 text-center focus-within:ring-2"
                style={{ border: '2px dashed var(--border)' }}>
                <span className="grid h-12 w-12 place-items-center rounded-full" style={soft}><FileArchive size={22} /></span>
                <span className="text-sm font-bold">{l('Or upload a ZIP', 'أو ارفع ملفاً مضغوطاً')}</span>
                <span className="text-xs" style={muted}>{l('Drop it here or click to choose', 'أفلته هنا أو انقر للاختيار')}</span>
                {input(([f]) => loadZip(f), '.zip,application/zip')}
              </label>
            </div>
            {errors.length > 0 && (
              <div role="alert" className="space-y-2 rounded-xl border border-rose-300 bg-rose-500/5 p-4 text-xs text-rose-600">
                <p className="font-semibold">{l('This theme has problems. Copy them to your AI tool and ask it to fix them.', 'يحتوي هذا القالب على أخطاء. انسخها إلى أداة الذكاء الاصطناعي واطلب إصلاحها.')}</p>
                <ul dir="ltr" className="max-h-40 overflow-auto font-mono">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
                <button type="button" className={btn} style={box}
                  onClick={() => copy(`Fix these errors in theme.json and return the full corrected JSON:\n${errors.join('\n')}`)}>{l('Copy fix request', 'نسخ طلب الإصلاح')}</button>
              </div>
            )}
          </div>
        )}

        {step === 2 && draft && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold">{ar ? draft.pack.name.ar : draft.pack.name.en}</h3>
                <p className="text-xs" style={muted}>{ar ? draft.pack.description.ar : draft.pack.description.en}</p>
                <div className="mt-2 flex gap-1.5">
                  {Object.entries(draft.pack.style.colors).map(([k, c]) => <span key={k} title={c} className="h-5 w-5 rounded-full" style={{ background: c, border: '1px solid var(--border)' }} />)}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {missing > 0 && <button type="button" className={primary} disabled={!!busy} onClick={fill}><Wand2 size={14} />{l('Create missing images', 'إنشاء الصور الناقصة')}</button>}
                <label className={`${btn} focus-within:ring-2`} style={box}><ImagePlus size={14} />{l('Attach all images', 'إرفاق كل الصور')}{input(attach, ACCEPT, true)}</label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" {...drop(attach)}>
              {draft.wanted.map((p) => (
                <label key={p} {...drop((f) => attach(f, p))} className="block min-w-0 cursor-pointer overflow-hidden rounded-xl focus-within:ring-2"
                  style={urls[p] ? box : { border: '2px dashed var(--border)' }} onDrop={(e) => { e.stopPropagation(); drop((f) => attach(f, p)).onDrop(e); }}>
                  {urls[p] ? <img src={urls[p]} alt="" className="aspect-[4/3] w-full object-cover" />
                    : <span className="grid aspect-[4/3] place-items-center" style={soft}><ImagePlus size={22} /></span>}
                  <span className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                    <span dir="ltr" className="truncate" style={muted}>{p.slice(7)}</span>
                    <span className="shrink-0 font-semibold" style={{ color: 'var(--accent)' }}>{urls[p] ? l('Change', 'تغيير') : l('Choose', 'اختيار')}</span>
                  </span>
                  {input((f) => attach(f, p))}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
              <span className="me-auto text-xs" style={muted}>
                {busy.endsWith('…') && busy.length > 1 ? busy : missing ? l(`${missing} images still needed`, `الصور المتبقية: ${missing}`) : l('Ready. Images are compressed automatically.', 'جاهز. سيتم ضغط الصور تلقائياً.')}
              </span>
              <button type="button" className={btn} style={box} onClick={() => setPreview(true)}><Eye size={14} />{l('Preview & customize', 'معاينة وتخصيص')}</button>
              {replace ? (
                <>
                  <span className="text-xs">{l('A theme with this id exists. Replace its design?', 'يوجد قالب بهذا المعرّف. هل تريد استبدال تصميمه؟')}</span>
                  <button type="button" className={primary} disabled={!!busy} onClick={() => upload(true)}>{busy || l('Replace', 'استبدال')}</button>
                  <button type="button" className={btn} style={box} onClick={() => setReplace(false)}>{l('Cancel', 'إلغاء')}</button>
                </>
              ) : (
                <button type="button" className={primary} disabled={!!busy || missing > 0} aria-busy={!!busy} onClick={() => upload(false)}>
                  <Upload size={14} />{busy || l('Publish free to all stores', 'انشر مجاناً لكل المتاجر')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      {preview && draft && (
        <Suspense fallback={null}>
          <PackPreview pack={draft.pack} asset={asset} draft={editor} onClose={() => setPreview(false)} />
        </Suspense>
      )}
    </div>
  );
}
