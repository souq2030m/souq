import React from 'react';
import { platformBrandName, SOUQ_POINT_BRAND } from '../../brand/souqPointBrand';

/**
 * Official Souq Point logo (Master + all store admin sidebars).
 * Transparent PNG — no black/white plate behind the mark (EN pill fill cleared).
 * LOCK: only Master SuperAdmin may replace the platform logo asset / brand URL
 * (see `SOUQ_POINT_BRAND` + Master branding). Store merchants edit *store* logo only.
 * Legacy export names kept so MasterSidebar / StoreSidebar imports stay stable.
 */

type LogoProps = { className?: string; isAr?: boolean };

/** Collapsed sidebar — circular mark crop from official logo */
export const SouqEMakkahMark: React.FC<LogoProps> = ({ className = '', isAr = false }) => {
  const label = platformBrandName(isAr);
  return (
    <span
      className={`u-souq-point-logo inline-flex items-center justify-center shrink-0 overflow-hidden rounded-xl bg-transparent ${className}`.trim()}
      style={{ width: 36, height: 36 }}
      role="img"
      aria-label={label}
      title={label}
    >
      <img
        src={SOUQ_POINT_BRAND.logoUrl}
        alt={label}
        width={56}
        height={36}
        className="h-full w-auto max-w-none object-contain object-right bg-transparent"
        decoding="async"
        draggable={false}
      />
    </span>
  );
};

/** Expanded sidebar — full Souq Point wordmark (transparent, no white/black plate) */
export const SouqEMakkahLogo: React.FC<LogoProps> = ({ className = '', isAr = false }) => {
  const label = platformBrandName(isAr);
  return (
    <span
      className={`u-souq-point-logo inline-flex items-center justify-center max-w-full min-w-0 bg-transparent ${className}`.trim()}
      dir={isAr ? 'rtl' : 'ltr'}
      role="img"
      aria-label={label}
      title={label}
    >
      <img
        src={SOUQ_POINT_BRAND.logoUrl}
        alt={label}
        width={200}
        height={48}
        className="h-10 sm:h-11 w-auto max-w-[min(100%,220px)] object-contain object-center bg-transparent"
        decoding="async"
        draggable={false}
      />
    </span>
  );
};

export const SouqPointMark = SouqEMakkahMark;
export const SouqPointLogo = SouqEMakkahLogo;
