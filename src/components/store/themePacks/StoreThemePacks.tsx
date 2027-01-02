import React, { useCallback, useEffect, useState } from 'react';
import { useTenant } from '../../../context/TenantContext';
import { packApi, packCacheKey, packError, type PackRow } from '../../../api/themePacks';
import { DEFAULT_COMMERCE_THEME_ID } from '../../../auth/defaultTheme';
import { buildStorefrontHomeUrl } from '../../../utils/storefrontLinks';
import { useToast } from '../../common/ToastProvider';
import { PackCard, PackStatus, box, btn, gridClass, muted, primary, usePackList, usePackText } from '../../common/themePacks/PackAdminUi';

export default function StoreThemePacks() {
  const { activeStore, setStoreTheme, storeActiveTheme } = useTenant();
  const storeId = activeStore?.id || '';
  const { ar, l } = usePackText();
  const { toast } = useToast();
  const load = useCallback(() => (storeId ? packApi.list(storeId) : Promise.resolve([])), [storeId]);
  const { rows, error, reload } = usePackList(load);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    const sync = () => void reload();
    window.addEventListener('souq-theme-packs', sync);
    return () => window.removeEventListener('souq-theme-packs', sync);
  }, [reload]);

  const open = (id?: string, edit = false) => {
    const u = new URL(buildStorefrontHomeUrl({ storeSlug: storeId }), window.location.origin);
    u.searchParams.set('theme', DEFAULT_COMMERCE_THEME_ID);
    if (id) u.searchParams.set('pack', id);
    if (edit) u.searchParams.set('edit', '1');
    window.open(`${u.pathname}${u.search}`, '_blank', 'noopener,noreferrer');
  };
  const run = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try {
      await fn();
      localStorage.removeItem(packCacheKey(storeId));
      toast(done, 'success');
      await reload();
    } catch (e) {
      toast(packError(e, ar), 'error');
    } finally {
      setBusy('');
    }
  };
  const activate = (r: PackRow) => run(r.id, async () => {
    await packApi.act(storeId, r.id, 'activate');
    await import('../../../themes/themePack/storePages').then((m) => m.ensureInfoPages(storeId)).catch(() => undefined);
    sessionStorage.setItem(`unityteck_force_theme_${storeId}`, DEFAULT_COMMERCE_THEME_ID);
    if (storeActiveTheme[storeId] !== DEFAULT_COMMERCE_THEME_ID) await setStoreTheme(storeId, DEFAULT_COMMERCE_THEME_ID, { localOnly: true });
  }, l('Theme activated on your store.', 'تم تفعيل القالب في متجرك.'));

  if (!error && !rows?.length) return null;
  return (
    <section className="mx-auto w-full max-w-[1600px] space-y-4 p-4 sm:p-6" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text)' }}>{l('More themes', 'قوالب إضافية')}</h2>
          <p className="text-xs" style={muted}>{l('Your products, orders and settings stay the same when you switch.', 'تبقى منتجاتك وطلباتك وإعداداتك كما هي عند التبديل.')}</p>
        </div>
        {rows?.some((r) => r.active) && (
          <button type="button" className={btn} style={box} disabled={!!busy}
            onClick={() => run('off', () => packApi.deactivate(storeId), l('Default theme restored.', 'تمت استعادة القالب الافتراضي.'))}>
            {l('Back to default theme', 'العودة إلى القالب الافتراضي')}
          </button>
        )}
      </div>
      {error || !rows ? <PackStatus error={error} reload={reload} /> : (
        <div className={gridClass}>
          {rows.map((r) => {
            const locked = r.price_sar > 0 && !r.unlocked;
            const badges = r.active ? [l('Active', 'مفعّل')] : r.requested && locked ? [l('Awaiting approval', 'بانتظار الموافقة')] : [];
            return (
              <PackCard key={r.id} row={r} badges={badges} onPreview={() => open(r.active ? undefined : r.id)}>
                {r.active ? (
                  <button type="button" className={primary} onClick={() => open(undefined, true)}>{l('Customize', 'تخصيص')}</button>
                ) : (
                  <>
                    {locked ? (
                      <button type="button" className={primary} disabled={!!busy || !!r.requested}
                        onClick={() => run(r.id, () => packApi.act(storeId, r.id, 'request'), l('Request sent. The theme unlocks after payment is confirmed.', 'تم إرسال الطلب. سيُفتح القالب بعد تأكيد الدفع.'))}>
                        {l('Request purchase', 'طلب الشراء')}
                      </button>
                    ) : (
                      <button type="button" className={primary} disabled={!!busy} aria-busy={busy === r.id} onClick={() => activate(r)}>{l('Install', 'تثبيت')}</button>
                    )}
                    <button type="button" className={btn} style={box} onClick={() => open(r.id)}>{l('Preview', 'معاينة')}</button>
                  </>
                )}
              </PackCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
