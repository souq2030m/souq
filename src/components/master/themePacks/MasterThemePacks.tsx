import React, { Suspense, lazy, useRef, useState } from 'react';
import { LayoutTemplate, Plus, Search, X } from 'lucide-react';
import { packApi, packAsset, packError, type PackDetail, type PackRow } from '../../../api/themePacks';
import { useToast } from '../../common/ToastProvider';
import { PackCard, PackStatus, box, btn, field, gridClass, muted, primary, soft, usePackList, usePackText } from '../../common/themePacks/PackAdminUi';
import PackSettings from './PackSettings';

const PackUpload = lazy(() => import('./PackUpload'));
type Mode = 'edit' | 'view' | 'design';
const PackPreview = lazy(() => import('./PackPreview'));

const FILTERS: Record<string, (r: PackRow) => boolean> = {
  all: () => true,
  published: (r) => r.status === 'published',
  draft: (r) => r.status === 'draft',
  requests: (r) => !!r.requested,
};

/** `builtIn` adds a second tab with the platform's own themes. */
export default function MasterThemePacks({ builtIn }: { builtIn?: React.ReactNode }) {
  const { ar, l } = usePackText();
  const { toast } = useToast();
  const { rows, error, reload } = usePackList(packApi.admin.list);
  const [tab, setTab] = useState<'mine' | 'builtIn'>('mine');
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<{ detail: PackDetail; mode: Mode } | null>(null);
  const current = useRef('');

  const show = async (id: string, mode: Mode) => {
    current.current = id;
    try {
      const detail = await packApi.admin.get(id);
      if (current.current === id) setOpen({ detail, mode });
    } catch (e) { toast(packError(e, ar), 'error'); }
  };
  const close = () => { current.current = ''; setOpen(null); };
  const start = () => { close(); setTab('mine'); setAdding(true); };
  const all = rows || [];
  const sum = (k: 'installs' | 'requested') => all.reduce((n, r) => n + (r[k] || 0), 0);
  const stats: [string, number][] = [
    [l('Themes', 'القوالب'), all.length],
    [l('Published', 'المنشورة'), all.filter(FILTERS.published).length],
    [l('Installs', 'التثبيتات'), sum('installs')],
    [l('Purchase requests', 'طلبات الشراء'), sum('requested')],
  ];
  const filterNames: Record<string, string> = { all: l('All', 'الكل'), published: l('Published', 'منشور'), draft: l('Drafts', 'مسودات'), requests: l('Requests', 'الطلبات') };
  const shown = all.filter((r) => FILTERS[filter](r) && `${r.name} ${r.name_ar} ${r.category}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <section className="mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-4 sm:p-6" dir={ar ? 'rtl' : 'ltr'} style={{ color: 'var(--text)' }}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: 'var(--portal-cta)', color: '#fff' }}><LayoutTemplate size={22} /></span>
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">{builtIn ? l('Themes', 'القوالب') : l('Uploaded themes', 'القوالب المرفوعة')}</h1>
            <p className="text-xs sm:text-sm" style={muted}>{l('Create themes with AI and publish them to your stores.', 'أنشئ القوالب بالذكاء الاصطناعي وانشرها لمتاجرك.')}</p>
          </div>
        </div>
        {adding
          ? <button type="button" className={btn} style={box} onClick={() => setAdding(false)}><X size={15} />{l('Close', 'إغلاق')}</button>
          : <button type="button" className={primary} onClick={start}><Plus size={15} />{l('Create theme', 'إنشاء قالب')}</button>}
      </header>

      {builtIn && !adding && (
        <div role="tablist" className="inline-flex max-w-full rounded-xl p-1" style={box}>
          {([['mine', l('My themes', 'قوالبي')], ['builtIn', l('Store themes', 'قوالب المتاجر')]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className="cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold" style={tab === id ? soft : muted}>{label}</button>
          ))}
        </div>
      )}

      {tab === 'builtIn' ? builtIn : adding ? (
        <Suspense fallback={<PackStatus error={null} reload={reload} />}>
          <PackUpload exists={(id) => all.some((r) => r.id === id)} onDone={(id) => { setAdding(false); void reload(); void show(id, 'edit'); }} />
        </Suspense>
      ) : (
        <>
          {open && open.mode !== 'edit' && <Suspense fallback={null}><PackPreview pack={open.detail.pack} asset={packAsset} edit={open.mode === 'design'} onClose={() => { close(); void reload(); }} /></Suspense>}
          {open?.mode === 'edit' && (
            <PackSettings key={open.detail.id} detail={open.detail} onClose={close}
              onChange={async () => { await Promise.all([reload(), current.current ? show(current.current, 'edit') : null]); }} />
          )}
          {error || !rows ? <PackStatus error={error} reload={reload} /> : !all.length ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl px-6 py-14 text-center" style={box}>
              <span className="grid h-14 w-14 place-items-center rounded-full" style={soft}><LayoutTemplate size={26} /></span>
              <h2 className="text-lg font-bold">{l('Create your first theme', 'أنشئ قالبك الأول')}</h2>
              <p className="max-w-md text-sm" style={muted}>{l('Describe a design or add a screenshot, get a prompt for your AI tool, and publish the result.', 'صف التصميم أو أضف لقطة شاشة، واحصل على تعليمات لأداة الذكاء الاصطناعي، ثم انشر النتيجة.')}</p>
              <button type="button" className={primary} onClick={start}><Plus size={15} />{l('Create theme', 'إنشاء قالب')}</button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map(([label, n]) => (
                  <div key={label} className="rounded-2xl p-4" style={box}>
                    <p className="text-xs" style={muted}>{label}</p>
                    <p className="mt-1 text-2xl font-extrabold">{n}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  {Object.keys(FILTERS).map((f) => (
                    <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                      className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold"
                      style={filter === f ? { ...soft, border: '1px solid var(--accent)' } : box}>{filterNames[f]}</button>
                  ))}
                </div>
                <label className="relative sm:w-64">
                  <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2" style={muted} />
                  <input className={`${field} w-full ps-9`} style={box} value={q} onChange={(e) => setQ(e.target.value)} placeholder={l('Search themes', 'ابحث عن قالب')} />
                </label>
              </div>
              {!shown.length && <p className="py-8 text-center text-sm" style={muted}>{l('No records found', 'لا توجد سجلات')}</p>}
              <div className={gridClass}>
                {shown.map((r) => (
                  <PackCard key={r.id} row={r} onPreview={() => show(r.id, 'view')} badges={[
                    r.status === 'published' ? l('Published', 'منشور') : l('Draft', 'مسودة'),
                    r.audience === 'all' ? l('All stores', 'جميع المتاجر') : l('Selected stores', 'متاجر مختارة'),
                    l(`Installs: ${r.installs || 0}`, `التثبيتات: ${r.installs || 0}`),
                    ...(r.requested ? [l(`Requests: ${r.requested}`, `الطلبات: ${r.requested}`)] : []),
                  ]}>
                    <button type="button" className={`${primary} flex-1`} onClick={() => show(r.id, 'edit')}>{l('Manage', 'إدارة')}</button>
                    <button type="button" className={btn} style={box} onClick={() => show(r.id, 'design')}>{l('Customize', 'تخصيص')}</button>
                    <button type="button" className={btn} style={box} onClick={() => show(r.id, 'view')}>{l('Preview', 'معاينة')}</button>
                  </PackCard>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
