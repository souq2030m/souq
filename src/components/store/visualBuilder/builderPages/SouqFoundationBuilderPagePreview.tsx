import React, { useMemo } from 'react';
import { useTenant } from '../../../../context/TenantContext';
import { usePrefs } from '../../../../i18n/PrefsContext';
import { CURRENCIES, type DisplayCurrency } from '../../../../i18n/prefs';
import { readAllThemeSettings } from '../../../../themes/settings/themeSettingsStore';
import { readStoreIdentity } from '../../../../themes/settings/storeIdentity';
import { SouqTopBar } from '../../../../themes/souqCommon/components/SouqTopBar';
import { ensureSouqTopBarTemplateFilled } from '../../../../themes/souqCommon/topBarConfig';
import { builderPageTitles } from '../builderPages';

const CURRENCY_CYCLE = Object.keys(CURRENCIES) as DisplayCurrency[];

type Props = {
  pageId: string;
  isAr: boolean;
  onNavigateHome: () => void;
  onNavigatePage: (page: string) => void;
};

/**
 * Souq Default / foundation — system pages preview.
 * Never MeccaGifts / Flowers catalog. Products = this store_id only (or empty).
 */
export const SouqFoundationBuilderPagePreview: React.FC<Props> = ({
  pageId,
  isAr,
  onNavigateHome,
  onNavigatePage,
}) => {
  const { activeStore, currentProducts } = useTenant();
  const { locale, setLocale, currency, setCurrency } = usePrefs();
  const storeId = activeStore?.id || 'store-souq-default';
  const titles = builderPageTitles(pageId);

  const settings = useMemo(
    () => readAllThemeSettings(storeId, activeStore || { name: '' }) as Record<string, any>,
    [storeId, activeStore],
  );
  const topBar = useMemo(() => ensureSouqTopBarTemplateFilled(settings), [settings]);
  const identity = useMemo(() => {
    try {
      return readStoreIdentity(storeId, activeStore);
    } catch {
      return null;
    }
  }, [storeId, activeStore]);

  const products = useMemo(() => {
    const list = Array.isArray(currentProducts) ? currentProducts : [];
    return list.filter((p: any) => !p?.store_id || p.store_id === storeId).slice(0, 12);
  }, [currentProducts, storeId]);

  const phone = String(
    (identity as any)?.mobileNumber ||
      (identity as any)?.whatsappNumber ||
      (activeStore as any)?.phone ||
      topBar.contactPhone ||
      '',
  ).trim();
  const phoneDigits = phone.replace(/\D/g, '');
  const safePhone = phoneDigits.includes('501234567') ? '' : phone;
  const email = String(
    (identity as any)?.email && !String((identity as any).email).includes('salla')
      ? (identity as any).email
      : topBar.contactEmail || '',
  ).trim();

  const storeName = isAr
    ? activeStore?.nameAr || activeStore?.name || 'متجر سوق الافتراضي'
    : activeStore?.nameEn || activeStore?.name || 'Souq Default Store';

  return (
    <div
      className="w-full min-h-[60vh] bg-white overflow-x-clip"
      data-souq-foundation-builder-page={pageId}
      data-store-id={storeId}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <SouqTopBar
        storeId={storeId}
        settings={{
          ...topBar,
          enabled: true,
          stickyOnScroll: false,
          desktopVersion: true,
          mobileVersion: true,
        }}
        locale={isAr ? 'ar' : 'en'}
        onToggleLocale={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
        currencyCode={currency}
        currencyLabel={
          isAr ? CURRENCIES[currency]?.symbolAr || currency : CURRENCIES[currency]?.code || currency
        }
        onCycleCurrency={() => {
          const idx = CURRENCY_CYCLE.indexOf(currency);
          setCurrency(CURRENCY_CYCLE[(idx + 1) % CURRENCY_CYCLE.length] || 'SAR');
        }}
        storePhone={safePhone}
        storeEmail={email}
        socialUrls={{
          instagram: String((identity as any)?.instagram || '').trim() || undefined,
          x: String((identity as any)?.twitter || '').trim() || undefined,
          snapchat: String((identity as any)?.snapchat || '').trim() || undefined,
          tiktok: String((identity as any)?.tiktok || '').trim() || undefined,
        }}
        forceVisible
        litePreview
        isHomePage
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <nav className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--muted, #64748b)' }}>
          <button type="button" onClick={onNavigateHome} className="hover:underline cursor-pointer font-semibold">
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <span>/</span>
          <span className="font-bold" style={{ color: 'var(--text, #0f172a)' }}>
            {isAr ? titles.title_ar : titles.title_en}
          </span>
        </nav>

        <header className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted, #64748b)' }}>
            {storeName} · {storeId}
          </p>
          <h1 className="text-xl sm:text-2xl font-black" style={{ color: 'var(--text, #0f172a)' }}>
            {isAr ? titles.title_ar : titles.title_en}
          </h1>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--muted, #64748b)' }}>
            {isAr
              ? 'صفحة نظام ديناميكية لهذا المتجر فقط. المحتوى من لوحة التحكم وواجهة البرمجة — بلا بيانات ورود أو متاجر أخرى.'
              : 'Dynamic system page for this store only. Content from dashboard + API — no Flowers / cross-tenant data.'}
          </p>
        </header>

        {pageId === 'catalog' || pageId === 'product' ? (
          products.length === 0 ? (
            <EmptyBlock
              isAr={isAr}
              titleAr="لا توجد منتجات بعد"
              titleEn="No products yet"
              bodyAr="أضف منتجات من لوحة التحكم — المتجر. ستظهر هنا تلقائياً لهذا المعرّف فقط."
              bodyEn="Add products from the dashboard — Products. They appear here for this store_id only."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {products.map((p: any) => {
                const name = isAr ? p.nameAr || p.name : p.nameEn || p.name;
                const img = p.image || p.images?.[0] || '/images/souq-placeholder-product.svg';
                const price = Number(p.price) || 0;
                return (
                  <button
                    key={String(p.id)}
                    type="button"
                    onClick={() => onNavigatePage('product')}
                    className="text-start rounded-xl border border-slate-200 overflow-hidden hover:border-teal-600/40 transition-colors cursor-pointer bg-white"
                  >
                    <img
                      src={img}
                      alt={name || ''}
                      className="w-full aspect-square object-cover bg-slate-50"
                      loading="lazy"
                    />
                    <div className="p-2.5 space-y-0.5">
                      <p className="text-xs font-bold truncate text-slate-900">{name || '—'}</p>
                      {price > 0 ? (
                        <p className="text-[11px] font-semibold text-teal-700">
                          {price.toFixed(2)} {isAr ? 'ر.س' : 'SAR'}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : pageId === 'cart' || pageId === 'checkout' || pageId === 'thankyou' ? (
          <EmptyBlock
            isAr={isAr}
            titleAr="سلة التسوق وإتمام الشراء مرتبطان بهذا المتجر"
            titleEn="Cart & checkout bound to this store"
            bodyAr="عند تفعيل أقسام التجارة ستُربط إتمام الشراء والشحن ببيانات هذا المتجر من لوحة التحكم فقط."
            bodyEn="When commerce sections unlock, cart and checkout use this store’s dashboard shipping and payments only."
          />
        ) : pageId === 'faq' || pageId === 'reviews' || pageId === 'about' || pageId === 'contact' ? (
          <EmptyBlock
            isAr={isAr}
            titleAr="بانتظار محتوى المتجر"
            titleEn="Waiting for store content"
            bodyAr="حرّر هذه الصفحة من الصفحات / الثيمات عندما يصل دور القسم — بلا نصوص وهمية."
            bodyEn="Edit this page from Pages / Themes when that section unlocks — no placeholder copy."
          />
        ) : pageId === '404' ? (
          <EmptyBlock
            isAr={isAr}
            titleAr="الصفحة غير موجودة"
            titleEn="Page not found"
            bodyAr="قالب ٤٠٤ لهذا المتجر — قابل للتخصيص لاحقاً."
            bodyEn="404 template for this store — customizable in a later section."
          />
        ) : pageId === 'location' || pageId === 'track-order' ? (
          <EmptyBlock
            isAr={isAr}
            titleAr="بانتظار بيانات الفروع / التتبع"
            titleEn="Waiting for branches / tracking data"
            bodyAr="الفروع وتتبع الطلب من إعدادات هذا المتجر فقط."
            bodyEn="Branches and order tracking from this store’s settings only."
          />
        ) : pageId === 'privacy' || pageId === 'return' ? (
          <EmptyBlock
            isAr={isAr}
            titleAr="بانتظار نص السياسة"
            titleEn="Waiting for policy text"
            bodyAr="اكتب سياسة الخصوصية / الإرجاع من صفحات المتجر — تظهر هنا ديناميكياً."
            bodyEn="Write Privacy / Returns in Store Pages — they render here dynamically."
          />
        ) : (
          <EmptyBlock
            isAr={isAr}
            titleAr="بانتظار البيانات"
            titleEn="Waiting for data"
            bodyAr="لا سجلات بعد لهذا المتجر."
            bodyEn="No records for this store yet."
          />
        )}
      </div>
    </div>
  );
};

function EmptyBlock({
  isAr,
  titleAr,
  titleEn,
  bodyAr,
  bodyEn,
}: {
  isAr: boolean;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-5 py-10 text-center space-y-2">
      <p className="text-sm font-black text-slate-800">{isAr ? titleAr : titleEn}</p>
      <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">{isAr ? bodyAr : bodyEn}</p>
    </div>
  );
}
