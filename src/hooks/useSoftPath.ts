import { useCallback, useEffect, useState } from 'react';
import { isSouqPointApex } from '../auth/masterHost';

function pathOnly(urlPath: string): string {
  const q = urlPath.indexOf('?');
  return q >= 0 ? urlPath.slice(0, q) : urlPath;
}

export interface NavigateOptions {
  replace?: boolean;
}

/** Soft SPA path (pushState/replaceState) — no full page reload. Supports `?query` in navigate(). */
export function useSoftPath(): [string, (path: string, options?: NavigateOptions) => void] {
  const [path, setPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: string, options?: NavigateOptions) => {
    const withSlash = next.startsWith('/') ? next : `/${next}`;
    const pathname = pathOnly(withSlash);
    const full =
      withSlash === pathname
        ? pathname
        : withSlash; // includes ?search
    // souq-point apex: home is the marketing site; every other platform route stays in this SPA.
    if (pathname === '/' && isSouqPointApex()) {
      if (options?.replace) window.location.replace(full);
      else window.location.assign(full);
      return;
    }
    if (
      window.location.pathname === pathname &&
      (full === pathname || window.location.search === full.slice(pathname.length))
    ) {
      setPath(pathname);
      return;
    }
    if (options?.replace) {
      window.history.replaceState({}, '', full);
    } else {
      window.history.pushState({}, '', full);
    }
    setPath(pathname);
  }, []);

  return [path, navigate];
}

