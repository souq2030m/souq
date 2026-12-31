import { useCallback, useEffect, useState } from 'react';
import { canAbility } from '../auth/roles';
import {
  moduleWriteAbility,
  tabReadAbility,
} from '../auth/modules';
import { readAuthSession, type AuthSession } from '../auth/session';

const TAB_TO_MODULE: Record<string, string> = {
  'ai-product-import': 'products',
  media: 'media',
  categories: 'categories',
  brands: 'brands',
  'inv-dashboard': 'inventory',
  'inv-all': 'inventory',
  'inv-warehouses': 'inventory',
  'inv-movements': 'inventory',
  'inv-transfers': 'inventory',
  'inv-adjustments': 'inventory',
  'inv-settings': 'inventory',
  invoices: 'invoices',
  appointments: 'orders',
  'customer-engagement': 'customers',
  'customer-questions': 'customers',
  'customer-reviews': 'customers',
  'direct-orders': 'orders',
  transactions: 'payments',
  gateways: 'payments',
  fees: 'payments',
  coupons: 'coupons',
  'abandoned-carts': 'marketing',
  promotions: 'marketing',
  'cart-offers': 'marketing',
  'bank-offers': 'marketing',
  cashback: 'marketing',
  gifting: 'marketing',
  loyalty: 'loyalty',
  'repurchase-reminders': 'marketing',
  campaigns: 'campaigns',
  affiliate: 'marketing',
  'commerce-tools': 'blog',
  shipments: 'shipping',
  labels: 'shipping',
  zones: 'shipping',
  returns: 'shipping',
  carriers: 'shipping',
  methods: 'shipping',
  drivers: 'shipping',
  'design-image-gen': 'canva',
  'design-video-gen': 'canva',
  'canva-studio': 'canva',
  'canva-banner': 'canva',
  'canva-logo': 'canva',
  'canva-product-card': 'canva',
  appearance: 'themes',
  marketplace: 'themes',
  'theme-store': 'themes',
};

function isOwnerRole(role?: string | null): boolean {
  return role === 'admin' || role === 'store_owner' || role === 'super_admin';
}

function matrixCell(
  matrix: AuthSession['permissions'] | undefined,
  tabOrModule: string,
) {
  if (!matrix) return undefined;
  const id = TAB_TO_MODULE[tabOrModule] || tabOrModule;
  return matrix[id] || matrix[tabOrModule];
}

/**
 * Phase 2.4 — soft permission hints from session.abilities.
 * Server still enforces; this only gates UI.
 */
export function usePermissions() {
  const [session, setSession] = useState<AuthSession | null>(() =>
    readAuthSession(),
  );

  useEffect(() => {
    const sync = () => setSession(readAuthSession());
    window.addEventListener('unityteck-auth', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('unityteck-auth', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const role = session?.user?.role;
  const abilities = session?.abilities;
  const portal = session?.portal ?? 'store';

  const can = useCallback(
    (ability: string) => canAbility(abilities, ability, role),
    [abilities, role],
  );

  const canTab = useCallback(
    (tabId: string, forPortal: 'master' | 'store' = portal) => {
      const matrix = session?.permissions;
      if (forPortal === 'store' && matrix && !isOwnerRole(role)) {
        const cell = matrixCell(matrix, tabId);
        if (cell) return Boolean(cell.view);
        if (tabId === 'dashboard') return true;
        return false;
      }
      const need = tabReadAbility(forPortal, tabId);
      if (need === null) return true;
      return canAbility(abilities, need, role);
    },
    [abilities, role, portal, session?.permissions],
  );

  const canWrite = useCallback(
    (module: string) => {
      const matrix = session?.permissions;
      if (portal === 'store' && matrix && !isOwnerRole(role)) {
        const keys =
          module === 'team'
            ? ['employees', 'roles-permissions']
            : module === 'products'
              ? ['products', 'media', 'categories', 'brands', 'inventory']
              : module === 'coupons'
                ? ['coupons', 'marketing', 'loyalty', 'campaigns']
                : module === 'orders'
                  ? ['orders', 'invoices']
                  : module === 'settings'
                    ? ['settings', 'payments', 'hosting', 'kyc']
                    : [module];
        return keys.some((key) => {
          const cell = matrixCell(matrix, key);
          return Boolean(cell?.create || cell?.edit);
        });
      }
      const need = moduleWriteAbility(module);
      if (!need) return false;
      return canAbility(abilities, need, role);
    },
    [abilities, role, portal, session?.permissions],
  );

  const firstAllowedTab = useCallback(
    (tabIds: string[], forPortal: 'master' | 'store' = portal) => {
      for (const id of tabIds) {
        if (canTab(id, forPortal)) return id;
      }
      return tabIds[0] ?? 'dashboard';
    },
    [canTab, portal],
  );

  return {
    session,
    role,
    abilities,
    portal,
    can,
    canTab,
    canWrite,
    firstAllowedTab,
  };
}
