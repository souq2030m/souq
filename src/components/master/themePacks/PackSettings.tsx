import React, { useEffect, useRef, useState } from 'react';
import { useTenant } from '../../../context/TenantContext';
import { getStoreDisplayName } from '../../../utils/storeLocalization';
import { packApi, packAsset, packError, type PackDetail } from '../../../api/themePacks';
import { useToast } from '../../common/ToastProvider';
import { box, btn, field, muted, primary, usePackText } from '../../common/themePacks/PackAdminUi';

export default function PackSettings({ detail, onChange, onClose }: { detail: PackDetail; onChange: () => Promise<void>; onClose: () => void }) {
  const { stores } = useTenant();
  const { ar, locale, l } = usePackText();
  const { toast } = useToast();
  const [price, setPrice] = useState(String(detail.price_sar));
  const [audience, setAudience] = useState(detail.audience);
  const [picked, setPicked] = useState(() => detail.stores.filter((s) => s.allowed).map((s) => s.store_id));
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, []);

  const run = async (fn: () => Promise<unknown>, done: string, close = false) => {
    setBusy(true);
    try {
      await fn();
      toast(done, 'success');
      if (close) onClose();
      await onChange();
    } catch (e) {
      toast(packError(e, ar), 'error');
    } finally { setBusy(false); }
  };
  const save = (status: string) => run(
    () => packApi.admin.save(detail.id, { price_sar: Math.max(0, Math.round(Number(price) || 0)), audience, status, stores: picked }),
    l('Saved.', 'تم الحفظ.'), true,
  );
  const access = new Map(detail.stores.map((s) => [s.store_id, s]));
  const rank = (id: string) => (access.get(id)?.requested ? 0 : access.has(id) ? 1 : 2);
  const list = stores
    .map((s) => ({ id: s.id, name: getStoreDisplayName(s, locale), a: access.get(s.id) }))
    .filter((s) => `${s.name} ${s.id}`.toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => rank(x.id) - rank(y.id))
    .slice(0, 100);
  const paid = detail.price_sar > 0;
  const blocked = busy || (audience === 'selected' && !picked.length);

  return (
    <div ref={panel} className="space-y-4 rounded-2xl p-4 shadow-sm sm:p-6" style={box}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <img src={packAsset(detail.preview)} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
          <h3 className="truncate text-base font-bold">{ar ? detail.name_ar : detail.name}</h3>
        </div>
        <button type="button" className={btn} style={box} onClick={onClose}>{l('Close', 'إغلاق')}</button>
      </div>
      <div className="flex flex-wrap gap-4 text-xs font-semibold">
        <label className="grid gap-1">{l('Price in SAR (0 = free)', 'السعر بالريال (٠ = مجاني)')}
          <input type="number" min={0} max={100000} className={field} style={box} value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className="grid gap-1">{l('Available to', 'متاح لـ')}
          <select className={field} style={box} value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)}>
            <option value="all">{l('All stores', 'جميع المتاجر')}</option>
            <option value="selected">{l('Selected stores', 'متاجر مختارة')}</option>
          </select>
        </label>
      </div>
      {(audience === 'selected' || paid) && (
        <div className="space-y-2">
          {paid && <p className="text-xs" style={muted}>{l('Unlock a store after you receive its payment.', 'افتح القالب للمتجر بعد استلام الدفع.')}</p>}
          <input className={`${field} w-full`} style={box} value={q} onChange={(e) => setQ(e.target.value)} placeholder={l('Search stores', 'ابحث عن متجر')} />
          <ul className="max-h-72 space-y-1 overflow-auto">
            {list.map(({ id, name, a }) => (
              <li key={id} className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm" style={box}>
                {audience === 'selected' && (
                  <input type="checkbox" aria-label={name} checked={picked.includes(id)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, id] : picked.filter((x) => x !== id))} />
                )}
                <span className="flex-1">{name}</span>
                {!!a?.requested && <span className="text-xs font-semibold text-amber-600">{l('Requested', 'طلب الشراء')}</span>}
                {paid && (
                  <button type="button" className={a?.unlocked ? btn : primary} style={a?.unlocked ? box : undefined} disabled={busy}
                    onClick={() => run(() => packApi.admin.grant(detail.id, id, !a?.unlocked), l('Access updated.', 'تم تحديث الوصول.'))}>
                    {a?.unlocked ? l('Lock again', 'إعادة القفل') : l('Unlock', 'فتح')}
                  </button>
                )}
              </li>
            ))}
            {!list.length && <li className="text-sm" style={muted}>{l('No records found', 'لا توجد سجلات')}</li>}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={primary} disabled={blocked} aria-busy={busy} onClick={() => save('published')}>
          {detail.status === 'published' ? l('Save', 'حفظ') : l('Publish', 'نشر')}
        </button>
        <button type="button" className={btn} style={box} disabled={blocked} onClick={() => save('draft')}>
          {detail.status === 'published' ? l('Unpublish', 'إلغاء النشر') : l('Save draft', 'حفظ كمسودة')}
        </button>
        {confirm ? (
          <span className="ms-auto flex flex-wrap items-center gap-2 text-xs text-rose-600">
            {l('Delete this theme? Stores using it return to the default theme.', 'حذف هذا القالب؟ ستعود المتاجر التي تستخدمه إلى القالب الافتراضي.')}
            <button type="button" className={btn} style={box} disabled={busy}
              onClick={() => run(() => packApi.admin.remove(detail.id), l('Theme deleted.', 'تم حذف القالب.'), true)}>{l('Delete', 'حذف')}</button>
            <button type="button" className={btn} style={box} onClick={() => setConfirm(false)}>{l('Cancel', 'إلغاء')}</button>
          </span>
        ) : (
          <button type="button" className={`${btn} ms-auto`} style={{ ...box, color: '#e11d48' }} onClick={() => setConfirm(true)}>{l('Delete', 'حذف')}</button>
        )}
      </div>
    </div>
  );
}
