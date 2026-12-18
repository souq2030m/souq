/**
 * Selia theme draft/publish → Hostinger Laravel theme-settings (store_id isolated).
 * AI Studio /api/theme/* routes are not used on live Souq.
 */

import {
  fetchThemeSettingsApi,
  updateThemeSettingsApi,
} from '../../api/tenantApi';
import type { ThemeConfig } from './types/theme';

export const SELIA_THEME_ID = 'theme-souq-selia-default';

type SeliaBag = {
  draft?: ThemeConfig | null;
  published?: ThemeConfig | null;
  publishedVersion?: number;
  hasUnpublishedChanges?: boolean;
};

function readSeliaBag(settings: Record<string, unknown> | null | undefined): SeliaBag {
  const raw = settings?.selia;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return raw as SeliaBag;
}

export async function loadSeliaThemeFromApi(storeId: string): Promise<{
  config: ThemeConfig | null;
  publishedVersion: number;
  hasUnpublishedChanges: boolean;
  hostingerConnected: boolean;
}> {
  try {
    const row = await fetchThemeSettingsApi(storeId);
    const settings = (row?.settings && typeof row.settings === 'object'
      ? row.settings
      : {}) as Record<string, unknown>;
    const bag = readSeliaBag(settings);
    const draft = bag.draft && typeof bag.draft === 'object' ? bag.draft : null;
    const published =
      bag.published && typeof bag.published === 'object' ? bag.published : null;
    const hasUnpublishedChanges = Boolean(bag.hasUnpublishedChanges);
    const config = hasUnpublishedChanges && draft ? draft : published || draft;
    return {
      config: config as ThemeConfig | null,
      publishedVersion: Number(bag.publishedVersion) || 1,
      hasUnpublishedChanges,
      hostingerConnected: true,
    };
  } catch {
    return {
      config: null,
      publishedVersion: 1,
      hasUnpublishedChanges: false,
      hostingerConnected: false,
    };
  }
}

export async function saveSeliaDraftToApi(
  storeId: string,
  config: ThemeConfig,
  publishedVersion: number,
): Promise<{ publishedVersion: number; hasUnpublishedChanges: boolean }> {
  const row = await fetchThemeSettingsApi(storeId);
  const prev = (row?.settings && typeof row.settings === 'object'
    ? { ...row.settings }
    : {}) as Record<string, unknown>;
  const prevSelia = readSeliaBag(prev);
  const nextSelia: SeliaBag = {
    ...prevSelia,
    draft: config,
    published: prevSelia.published ?? null,
    publishedVersion: Number(prevSelia.publishedVersion) || publishedVersion || 1,
    hasUnpublishedChanges: true,
  };
  // Never send theme_id here — Edit/Save must not steal Active from Coffee/other.
  // Merchant clicks Active on Themes to switch public storefront.
  await updateThemeSettingsApi(storeId, {
    settings: { ...prev, selia: nextSelia },
  });
  return {
    publishedVersion: nextSelia.publishedVersion || 1,
    hasUnpublishedChanges: true,
  };
}

export async function publishSeliaToApi(
  storeId: string,
  config: ThemeConfig,
  publishedVersion: number,
): Promise<{ publishedVersion: number; hasUnpublishedChanges: boolean }> {
  const row = await fetchThemeSettingsApi(storeId);
  const prev = (row?.settings && typeof row.settings === 'object'
    ? { ...row.settings }
    : {}) as Record<string, unknown>;
  const prevSelia = readSeliaBag(prev);
  const nextVersion = (Number(prevSelia.publishedVersion) || publishedVersion || 1) + 1;
  const nextSelia: SeliaBag = {
    draft: config,
    published: config,
    publishedVersion: nextVersion,
    hasUnpublishedChanges: false,
  };
  // Publish Selia bag only — do not change store Active theme_id (Activate button owns that).
  await updateThemeSettingsApi(storeId, {
    publish: true,
    settings: { ...prev, selia: nextSelia },
  });
  try {
    window.dispatchEvent(
      new CustomEvent('unityteck-theme-settings', { detail: { storeId } }),
    );
  } catch {
    /* ignore */
  }
  return { publishedVersion: nextVersion, hasUnpublishedChanges: false };
}
