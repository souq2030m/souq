
/**
 * Clerk publishable keys are public by design (safe in SPA). This fallback keeps
 * Hostinger/static deploys working when Vite build env omitted VITE_CLERK_PUBLISHABLE_KEY.
 */
export const CLERK_PUBLISHABLE_KEY_FALLBACK =
  'pk_test_cXVpZXQtYWxiYWNvcmUtMzkwNi5jbGVyay5hY2NvdW50cy5kZXYk';

function isValidClerkPublishableKey(key: string): boolean {
  const k = String(key || '').trim();
  if (!k.startsWith('pk_test_') && !k.startsWith('pk_live_')) return false;
  if (k.length < 24) return false;
  if (/x{3,}|REPLACE|your_key|xxxxx/i.test(k)) return false;
  return true;
}

/**
 * Resolve Clerk publishable key from Vite env (build/dev), runtime window inject,
 * or bundled public fallback (Hostinger static deploys must never boot without it).
 */
export function getClerkPublishableKey(): string {
  // index.html sets window.__CLERK_PUBLISHABLE_KEY before the app bundle — prefer that in browser.
  try {
    const fromWindow = String(
      (typeof window !== 'undefined' &&
        (window as Window & { __CLERK_PUBLISHABLE_KEY?: string }).__CLERK_PUBLISHABLE_KEY) ||
        '',
    ).trim();
    if (isValidClerkPublishableKey(fromWindow)) return fromWindow;
  } catch {
    /* ignore */
  }
  const fromEnv = String(import.meta.env?.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
  if (isValidClerkPublishableKey(fromEnv)) return fromEnv;
  if (isValidClerkPublishableKey(CLERK_PUBLISHABLE_KEY_FALLBACK)) {
    return CLERK_PUBLISHABLE_KEY_FALLBACK;
  }
  return '';
}

export function isClerkConfigured(): boolean {
  return isValidClerkPublishableKey(getClerkPublishableKey());
}
