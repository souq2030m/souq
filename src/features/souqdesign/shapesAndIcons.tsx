import React from 'react';
import {
  Star,
  Heart,
  Circle,
  Square,
  Zap,
  Crown,
  Tag,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Percent,
  Sparkles,
  Gift,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  ShieldCheck,
  Award,
  Flame,
  Coffee,
  Gem,
  Camera,
  BadgeCheck,
} from 'lucide-react';
import type { ElementShapeKind } from './types';

export const SHAPE_ITEMS: { kind: ElementShapeKind; icon: React.ComponentType<{ style?: React.CSSProperties }>; en: string; ar: string }[] = [
  { kind: 'star', icon: Star, en: 'Star', ar: 'نجمة' },
  { kind: 'heart', icon: Heart, en: 'Heart', ar: 'قلب' },
  { kind: 'circle', icon: Circle, en: 'Circle', ar: 'دائرة' },
  { kind: 'square', icon: Square, en: 'Square', ar: 'مربع' },
  { kind: 'bolt', icon: Zap, en: 'Bolt', ar: 'برق' },
  { kind: 'crown', icon: Crown, en: 'Crown', ar: 'تاج' },
  { kind: 'tag', icon: Tag, en: 'Price Tag', ar: 'وسم سعر' },
  { kind: 'badge', icon: BadgeCheck, en: 'Badge', ar: 'شارة' },
];

export const ICON_ITEMS: { kind: ElementShapeKind; icon: React.ComponentType<{ style?: React.CSSProperties }>; en: string; ar: string }[] = [
  { kind: 'bag', icon: ShoppingBag, en: 'Bag', ar: 'حقيبة' },
  { kind: 'cart', icon: ShoppingCart, en: 'Cart', ar: 'سلة' },
  { kind: 'truck', icon: Truck, en: 'Delivery', ar: 'توصيل' },
  { kind: 'percent', icon: Percent, en: 'Discount', ar: 'خصم' },
  { kind: 'sparkles', icon: Sparkles, en: 'Sparkles', ar: 'بريق' },
  { kind: 'gift', icon: Gift, en: 'Gift', ar: 'هدية' },
  { kind: 'phone', icon: Phone, en: 'Phone', ar: 'هاتف' },
  { kind: 'chat', icon: MessageCircle, en: 'Chat', ar: 'محادثة' },
  { kind: 'pin', icon: MapPin, en: 'Location', ar: 'الموقع' },
  { kind: 'clock', icon: Clock, en: 'Time', ar: 'الوقت' },
  { kind: 'shield', icon: ShieldCheck, en: 'Verified', ar: 'موثّق' },
  { kind: 'award', icon: Award, en: 'Quality', ar: 'جودة' },
  { kind: 'flame', icon: Flame, en: 'Hot Deal', ar: 'عرض ساخن' },
  { kind: 'coffee', icon: Coffee, en: 'Coffee', ar: 'قهوة' },
  { kind: 'gem', icon: Gem, en: 'Luxury', ar: 'فخامة' },
  { kind: 'camera', icon: Camera, en: 'Photo', ar: 'كاميرا' },
];

export function renderVectorElement(kind: ElementShapeKind, color: string): React.ReactNode {
  switch (kind) {
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M12 2.4l2.92 5.92 6.53.95-4.73 4.6 1.12 6.51L12 17.3l-5.84 3.08 1.12-6.51-4.73-4.6 6.53-.95L12 2.4z" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'circle':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
    case 'square':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M3 18h18v2H3v-2zm0-2L5 7l4.5 4L12 5l2.5 6L19 7l2 9H3z" />
        </svg>
      );
    case 'tag':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <path d="M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM6.5 8C5.67 8 5 7.33 5 6.5S5.67 5 6.5 5 8 5.67 8 6.5 7.33 8 6.5 8z" />
        </svg>
      );
    case 'badge':
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <rect x="2" y="6" width="20" height="12" rx="6" />
        </svg>
      );
    default: {
      const found = ICON_ITEMS.find((it) => it.kind === kind);
      if (found) {
        const Icon = found.icon;
        return <Icon style={{ width: '100%', height: '100%', color }} />;
      }
      return (
        <svg viewBox="0 0 24 24" className="sd-shape-svg" fill={color} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
        </svg>
      );
    }
  }
}
