import React from 'react';

/** Elementor-style shape divider keys — ALL Selia merchants. */
export type ShapeDividerKind =
  | 'none'
  | 'waves'
  | 'waves_opacity'
  | 'curve'
  | 'curve_asym'
  | 'tilt'
  | 'triangle'
  | 'triangle_asym'
  | 'arrow'
  | 'zigzag'
  | 'mountains';

export const SHAPE_DIVIDER_OPTIONS: {
  id: ShapeDividerKind;
  labelEn: string;
  labelAr: string;
}[] = [
  { id: 'none', labelEn: 'None', labelAr: 'بدون' },
  { id: 'waves', labelEn: 'Waves', labelAr: 'أمواج' },
  { id: 'waves_opacity', labelEn: 'Waves Opacity', labelAr: 'أمواج شفافة' },
  { id: 'curve', labelEn: 'Curve', labelAr: 'منحنى' },
  { id: 'curve_asym', labelEn: 'Curve Asymmetric', labelAr: 'منحنى غير متماثل' },
  { id: 'tilt', labelEn: 'Tilt', labelAr: 'مائل' },
  { id: 'triangle', labelEn: 'Triangle', labelAr: 'مثلث' },
  { id: 'triangle_asym', labelEn: 'Triangle Asym', labelAr: 'مثلث غير متماثل' },
  { id: 'arrow', labelEn: 'Arrow', labelAr: 'سهم' },
  { id: 'zigzag', labelEn: 'Zigzag', labelAr: 'متعرج' },
  { id: 'mountains', labelEn: 'Mountains', labelAr: 'جبال' },
];

function pathFor(kind: ShapeDividerKind): string | null {
  switch (kind) {
    case 'waves':
      return 'M0,40 C120,80 240,0 360,40 C480,80 600,0 720,40 L720,80 L0,80 Z';
    case 'waves_opacity':
      return 'M0,50 C90,10 180,70 270,40 C360,10 450,70 540,45 C630,20 690,55 720,40 L720,80 L0,80 Z';
    case 'curve':
      return 'M0,60 Q360,0 720,60 L720,80 L0,80 Z';
    case 'curve_asym':
      return 'M0,70 Q180,10 420,50 T720,30 L720,80 L0,80 Z';
    case 'tilt':
      return 'M0,60 L720,20 L720,80 L0,80 Z';
    case 'triangle':
      return 'M0,80 L360,10 L720,80 Z';
    case 'triangle_asym':
      return 'M0,80 L240,15 L720,80 Z';
    case 'arrow':
      return 'M0,80 L360,20 L720,80 L540,80 L360,45 L180,80 Z';
    case 'zigzag':
      return 'M0,50 L60,20 L120,50 L180,20 L240,50 L300,20 L360,50 L420,20 L480,50 L540,20 L600,50 L660,20 L720,50 L720,80 L0,80 Z';
    case 'mountains':
      return 'M0,80 L120,30 L220,70 L360,15 L480,65 L600,25 L720,80 Z';
    default:
      return null;
  }
}

interface ShapeDividerProps {
  kind?: ShapeDividerKind | string | null;
  /** Fill color — usually section bg or page bg */
  color?: string;
  position: 'top' | 'bottom';
  heightPx?: number;
  flip?: boolean;
}

export const ShapeDivider: React.FC<ShapeDividerProps> = ({
  kind,
  color = 'var(--theme-bg)',
  position,
  heightPx = 56,
  flip = false,
}) => {
  const k = (kind || 'none') as ShapeDividerKind;
  const d = pathFor(k);
  if (!d || k === 'none') return null;

  const invertY = position === 'top' ? !flip : flip;

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 z-[1] leading-[0] overflow-hidden ${
        position === 'top' ? 'top-0' : 'bottom-0'
      }`}
      style={{ height: heightPx }}
    >
      <svg
        viewBox="0 0 720 80"
        preserveAspectRatio="none"
        className="block w-full h-full"
        style={{
          transform: invertY ? 'scaleY(-1)' : undefined,
          color,
        }}
      >
        <path d={d} fill="currentColor" />
      </svg>
    </div>
  );
};
