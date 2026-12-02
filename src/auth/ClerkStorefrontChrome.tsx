import React, { Suspense } from 'react';
import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import { StorefrontCustomerResume } from './StorefrontCustomerResume';

/**
 * Storefront-only Clerk chrome. Dynamically imported from App so Master Admin
 * entry HTML never modulepreloads vendor-clerk.
 */
export const ClerkStorefrontChrome: React.FC<{ googleReturn?: boolean }> = ({
  googleReturn = false,
}) => (
  <Suspense fallback={null}>
    {googleReturn ? <AuthenticateWithRedirectCallback /> : null}
    <StorefrontCustomerResume />
  </Suspense>
);

export default ClerkStorefrontChrome;
