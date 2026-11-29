import React, { Suspense, useMemo } from 'react';
import { useTenant } from '../../../context/TenantContext';
import { isSouqCommonTenant } from '../../../themes/souqCommon/isSouqCommonTenant';
import { BuilderLiteAppProvider } from './builderPreviewBridge';
const HeavyBuilderProviders = React.lazy(() => import('./HeavyBuilderProviders'));

const HeavyFallback: React.FC = () => (
  <div className="fixed inset-0 z-[99999] flex items-center justify-center" style={{ background: 'var(--bg,#e2f4f0)' }}>
    <div className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
      …
    </div>
  </div>
);

function resolveLitePath(
  themeId: string | undefined,
  store: { id?: string; slug?: string; category?: string } | null,
): boolean {
  if (isSouqCommonTenant(store, themeId)) return true;
  const storeId = String(store?.id || '');
  const tid = String(themeId || '').toLowerCase();
  if (tid.includes('souq') || tid.includes('foundation')) return true;
  // Flagships need heavy Mecca/Coffee providers
  if (storeId === 'store-1' || storeId === 'store-coffee' || storeId === 'store-bleco') return false;
  if (tid.includes('coffee') || tid.includes('mecca') || tid.includes('flora') || tid.includes('bleco')) {
    return false;
  }
  // Unknown new tenants → lite (Souq common pack)
  return true;
}

export const BuilderProviders: React.FC<{
  themeId?: string;
  children: React.ReactNode;
}> = ({ themeId, children }) => {
  const { activeStore } = useTenant();
  const useLite = useMemo(
    () => resolveLitePath(themeId, activeStore),
    [themeId, activeStore],
  );

  if (useLite) {
    return <BuilderLiteAppProvider>{children}</BuilderLiteAppProvider>;
  }

  return (
    <Suspense fallback={<HeavyFallback />}>
      <HeavyBuilderProviders>{children}</HeavyBuilderProviders>
    </Suspense>
  );
};
