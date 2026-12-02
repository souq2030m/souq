// Ensure window.fetch is writable and does not throw getter-only errors
(function () {
  try {
    if (typeof window !== 'undefined') {
      const _orig = window.fetch;
      let _curr = _orig;
      try {
        Object.defineProperty(window, 'fetch', {
          get: () => _curr,
          set: (v) => {
            _curr = v;
          },
          configurable: true,
          enumerable: true,
        });
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
})();

import { StrictMode, Suspense, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { getClerkPublishableKey, isClerkConfigured } from './auth/clerkSession';
import { clerkAllowedRedirectOrigins } from './auth/storefrontOrigins';
import { isMasterAdminPath } from './auth/masterHost';
import { installSaudiRiyalGlyphDom } from './i18n/saudiRiyalDom';

// Official SAMA Riyal SVG for every bare U+20C1 (all stores / admin / storefront)
if (typeof document !== 'undefined') {
  const boot = () => installSaudiRiyalGlyphDom(document.body);
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
}

type ClerkProviderComponent = ComponentType<{
  publishableKey: string;
  allowedRedirectOrigins?: string[];
  children?: ReactNode;
}>;

/**
 * Master Admin (/master*) = zero Clerk (no pk_, no vendor-clerk, no Dev keys warning).
 * Storefront / store customer auth may still load Clerk lazily.
 */
function AppRoot() {
  const [clerkProvider, setClerkProvider] = useState<ClerkProviderComponent | null>(null);
  const masterSurface = isMasterAdminPath();
  const publishableKey = getClerkPublishableKey();
  const clerkOn = !masterSurface && isClerkConfigured() && Boolean(publishableKey);

  useEffect(() => {
    if (!clerkOn || !publishableKey) {
      setClerkProvider(null);
      return;
    }
    let cancelled = false;
    void import('@clerk/clerk-react')
      .then((mod) => {
        if (!cancelled) setClerkProvider(() => mod.ClerkProvider as ClerkProviderComponent);
      })
      .catch(() => {
        if (!cancelled) setClerkProvider(null);
      });
    return () => {
      cancelled = true;
    };
  }, [clerkOn, publishableKey]);

  if (!clerkOn) {
    return <App />;
  }

  if (!clerkProvider) {
    // Soft paint App while Clerk chunk loads — Master never reaches here.
    return <App />;
  }

  const Provider = clerkProvider;
  return (
    <Provider
      publishableKey={publishableKey!}
      // SPA navigates itself after logout — afterSignOutUrl caused a hard remount / 2nd OTP.
      allowedRedirectOrigins={clerkAllowedRedirectOrigins()}
    >
      <App />
    </Provider>
  );
}

type UnityRootStore = typeof globalThis & {
  __unityteckReactRoot?: ReturnType<typeof createRoot>;
};

const container = document.getElementById('root')!;
const store = globalThis as UnityRootStore;

// HMR-safe: never call createRoot twice on #root (avoids nested ClerkProvider)
if (!store.__unityteckReactRoot) {
  store.__unityteckReactRoot = createRoot(container);
}

store.__unityteckReactRoot.render(
  <StrictMode>
    <Suspense fallback={null}>
      <AppRoot />
    </Suspense>
  </StrictMode>,
);

if (import.meta.hot) {
  import.meta.hot.accept();
}
