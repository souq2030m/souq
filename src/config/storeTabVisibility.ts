/**
 * Store admin tabs that stay visible in the sidebar as disabled "Soon" buttons
 * (no click, no dropdown) until the feature is ready for production.
 *
 * To unlock a tab: remove its id from this set.
 */
export const STORE_TABS_COMING_SOON = new Set<string>([
  // notifications unlocked — same NotificationCenter as bell / dashboard activity
  // commerce-tools unlocked — Article Commerce Tools live for all stores
  // Native store mobile app — sidebar placeholder until launch
  'mobile-app',
  // Communication Tools: WhatsApp + Live Chat + Email Agent + SMS Center live; in-app still Soon
  // sms unlocked — SMS Center (Orders, Customer Messages, Campaigns, Templates, Wallet, Reports, Settings)
  // live-chat unlocked — customer→merchant inbox
  // email unlocked — Email Agent (OTP connect + AI compose + send)
  'in-app-notifications',
  'ai-conversations',
  // Unlocked for all stores: Design Studio (Canva), AI Media, WhatsApp, SMS Center, Live Chat, Email, Commerce Tools, Notifications
]);

/**
 * Communication Tools channel tabs still Coming Soon (Email Agent & SMS Center are live).
 * AI Conversations is NOT listed here — all AI tools live under AI Tools (`ai-media`).
 */
export const STORE_COMM_CHANNEL_SOON_TABS = [
  'in-app-notifications',
] as const;

export function isStoreCommChannelSoonTab(tabId: string): boolean {
  return (STORE_COMM_CHANNEL_SOON_TABS as readonly string[]).includes(tabId);
}

/** @deprecated use isStoreTabComingSoon — kept so existing imports keep working */
export const STORE_TABS_HIDDEN_UNTIL_READY = STORE_TABS_COMING_SOON;

export function isStoreTabComingSoon(tabId: string): boolean {
  if (STORE_TABS_COMING_SOON.has(tabId)) return true;
  // Design Studio child routes stay locked with the parent Design Tools button
  if (tabId.startsWith('canva-')) return STORE_TABS_COMING_SOON.has('canva');
  return false;
}

/** Legacy alias — same as coming soon (sidebar still shows; content is Coming Soon). */
export function isStoreTabHiddenUntilReady(tabId: string): boolean {
  return isStoreTabComingSoon(tabId);
}

/** Coffee merchant only: AI Tools sidebar button and page stay closed, including direct links. */
export function isCoffeeAiToolsPageHidden(storeId?: string | null): boolean {
  const id = String(storeId || '')
    .trim()
    .toLowerCase();
  return id === 'store-coffee' || id === 'coffee';
}

export function resolveCoffeeHiddenStoreTab(tab: string, storeId?: string | null): string {
  if (tab === 'ai-media' && isCoffeeAiToolsPageHidden(storeId)) return 'dashboard';
  return tab;
}
