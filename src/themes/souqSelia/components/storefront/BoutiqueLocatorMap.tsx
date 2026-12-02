import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import type { Locale } from '../../types/theme';
import { SAUDI_DEFAULT_CENTER } from '../../../../utils/saudiGeo';
import { hasGoogleMapsApiKey, loadGoogleMaps } from '../../../../utils/googleMapsLoader';

/**
 * Souq platform Google Maps (VITE_GOOGLE_MAPS_API_KEY) — no fake boutiques.
 * Missing key → Not Connected.
 */
interface BoutiqueLocatorMapProps {
  locale: Locale;
  useArabicNumerals?: boolean;
  isMobilePreview?: boolean;
  compact?: boolean;
  /** Optional merchant pin; defaults to Makkah KSA center when map key exists */
  center?: { lat: number; lng: number };
}

export const BoutiqueLocatorMap: React.FC<BoutiqueLocatorMapProps> = ({
  locale,
  compact = false,
  center,
}) => {
  const isAr = locale === 'ar';
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    if (!hasGoogleMapsApiKey()) {
      setStatus('missing');
      return;
    }
    let cancelled = false;
    const point = center && Number.isFinite(center.lat) && Number.isFinite(center.lng)
      ? center
      : SAUDI_DEFAULT_CENTER;

    void loadGoogleMaps()
      .then((g) => {
        if (cancelled || !hostRef.current) return;
        const map = new g.maps.Map(hostRef.current, {
          center: point,
          zoom: 13,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        new g.maps.Marker({ map, position: point });
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('missing');
      });

    return () => {
      cancelled = true;
    };
  }, [center?.lat, center?.lng]);

  if (status === 'missing') {
    return (
      <section
        className={`w-full rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 ${
          compact ? 'p-4' : 'p-6 sm:p-8'
        }`}
        aria-label={isAr ? 'مواقع الفروع' : 'Boutique locations'}
      >
        <div className="flex flex-col items-center justify-center gap-2 text-center min-h-[160px]">
          <MapPin className="h-6 w-6 text-neutral-400" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
            {isAr ? 'الخريطة غير متصلة' : 'Map Not Connected'}
          </p>
          <p className="text-xs text-neutral-500 max-w-sm">
            {isAr
              ? 'اربط مفتاح خرائط جوجل من إعدادات المنصة لعرض الموقع الحقيقي.'
              : 'Connect the platform Google Maps key to show the real store location.'}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`w-full overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 ${
        compact ? '' : ''
      }`}
      aria-label={isAr ? 'مواقع الفروع' : 'Boutique locations'}
    >
      {status === 'loading' ? (
        <div className={`flex items-center justify-center gap-2 ${compact ? 'min-h-[180px]' : 'min-h-[280px]'}`}>
          <Loader2 className="h-5 w-5 animate-spin text-neutral-400" aria-hidden="true" />
          <span className="text-xs text-neutral-500">
            {isAr ? 'جاري تحميل الخريطة…' : 'Loading map…'}
          </span>
        </div>
      ) : null}
      <div
        ref={hostRef}
        className={`w-full ${compact ? 'min-h-[180px] h-[180px]' : 'min-h-[280px] h-[320px]'} ${
          status === 'loading' ? 'hidden' : ''
        }`}
      />
    </section>
  );
};
