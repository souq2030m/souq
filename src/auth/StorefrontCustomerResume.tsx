import { useEffect, useRef } from 'react';
import { useClerk, useUser } from '@clerk/clerk-react';
import { clearPendingCustomer, readPendingCustomer, saveStorefrontCustomer } from './storefrontCustomer';

/** After Google returns, write the real customer for that store and keep the local session. */
export function StorefrontCustomerResume() {
  const { isSignedIn, user } = useUser();
  const clerk = useClerk();
  const { signOut } = clerk;
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !isSignedIn || !user) return;
    const pending = readPendingCustomer();
    if (!pending || pending.source !== 'google') return;
    const email = user.primaryEmailAddress?.emailAddress || pending.email;
    if (!email) return;
    started.current = true;
    const name = user.fullName || user.firstName || pending.name || '';
    void (async () => {
      try {
        await saveStorefrontCustomer({
          storeId: pending.storeId,
          name,
          email,
          phone: pending.phone || '',
          city: pending.city || '',
          source: 'google',
          clerkToken: (await clerk.session?.getToken()) || undefined,
        });
        clearPendingCustomer();
      } catch (err) {
        sessionStorage.setItem(
          'unityteck_sf_customer_error',
          err instanceof Error ? err.message : 'Could not save the customer.',
        );
      }
      // Stay in SPA — redirectUrl hard-nav can yank /admin login to storefront.
      try {
        await signOut({ redirectUrl: undefined });
      } catch {
        /* local session is already stored */
      }
    })();
  }, [isSignedIn, user, signOut, clerk]);

  return null;
}
