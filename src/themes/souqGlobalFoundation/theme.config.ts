import React from 'react';
import type { ThemeManifest } from '../types';

/**
 * Lazy only — eager import caused registry ↔ TenantContext circular graph and hung Vite/browser.
 * Suspense fallback = SouqFoundationShellSkeleton (Top Bar + Navbar + Hero same look).
 */
const SouqGlobalFoundationView = React.lazy(() =>
  import('./SouqGlobalFoundationView').then((m) => ({
    default: m.SouqGlobalFoundationView,
  })),
);

/**
 * Isolated clean-slate foundation theme for `store-souq-default` (souq-default.mieraf-ksa.com) ONLY.
 * Installs Global Colors + Global Fonts without legacy retail/floral sections or mock catalog data.
 */
export const souqGlobalFoundationThemeConfig: ThemeManifest = {
  id: 'theme-souq-global-foundation',
  slug: 'souqGlobalFoundation',
  name: 'Global Color & Fonts Foundation',
  nameAr: 'أساس الألوان والخطوط الشاملة',
  version: '1.0.0',
  description: 'Clean-start global color palette and typography foundation.',
  descriptionAr: 'بداية نظيفة بنظام الألوان والخطوط الشاملة للمتجر.',
  author: 'Souq Platform',
  category: 'general',
  previewImage: '/images/souq-placeholder-hero.svg',
  tags: ['souq-default', 'global-colors', 'global-fonts', 'foundation'],
  defaultColors: {
    primary: '#1e1b4b',
    secondary: '#312e81',
    accent: '#f59e0b',
    surface: '#ffffff',
    background: '#fffbeb',
    text: '#1e1b4b',
  },
  // Brand kit: Midnight Indigo + Amber · real JPG heroes — souqBrandKit.ts
  homeStyles: [
    {
      id: 'global-foundation',
      name: 'Global Foundation',
      nameAr: 'الأساس الشامل',
      description: 'Clean global colors and typography canvas.',
    },
  ],
  supportedSections: [],
  systemPages: [
    { id: 'home', slug: 'home', title: 'Home', titleAr: 'الرئيسية', isSystem: true },
  ],
  ViewComponent: SouqGlobalFoundationView,
};
