import React from 'react';
import type { ThemeManifest } from '../types';

const SouqSeliaThemeView = React.lazy(() =>
  import('./SouqSeliaThemeView').then((m) => ({ default: m.SouqSeliaThemeView })),
);

/**
 * Default Selia (Google AI Studio) pack — living template for `store-souq-default`
 * + future new-merchant default after Owner marketplace wiring.
 * Commerce = Hostinger Laravel MySQL via `store_id` — zero mock catalog.
 */
export const souqSeliaThemeConfig: ThemeManifest = {
  id: 'theme-souq-selia-default',
  slug: 'souqSelia',
  name: 'Selia Default Commerce',
  nameAr: 'سيليا — الثيم الافتراضي',
  version: '1.0.0',
  description: 'Google AI Studio default storefront with merchant runtime customize.',
  descriptionAr: 'ثيم افتراضي من استوديو الذكاء الاصطناعي مع تخصيص مباشر للتاجر.',
  author: 'Souq Platform',
  category: 'fashion',
  previewImage: '/images/souq-selia/saudi_diriyah_abaya_bag_1795980633104.jpg',
  tags: ['souq-default', 'selia', 'default-theme', 'customize'],
  defaultColors: {
    primary: '#593342',
    secondary: '#8C4A32',
    accent: '#0E7C86',
    surface: '#FAF7F4',
    background: '#FAF7F4',
    text: '#121012',
  },
  homeStyles: [
    {
      id: 'selia-maison',
      name: 'Selia Maison',
      nameAr: 'دار سيليا',
      description: 'Luxury retail home with Top Bar, hero, catalog rails.',
    },
  ],
  supportedSections: [],
  systemPages: [
    { id: 'home', slug: 'home', title: 'Home', titleAr: 'الرئيسية', isSystem: true },
    { id: 'shop', slug: 'shop', title: 'Shop', titleAr: 'المتجر', isSystem: true },
    { id: 'cart', slug: 'cart', title: 'Cart', titleAr: 'السلة', isSystem: true },
    { id: 'checkout', slug: 'checkout', title: 'Checkout', titleAr: 'إتمام الشراء', isSystem: true },
  ],
  ViewComponent: SouqSeliaThemeView,
};
