import React from 'react';

type Props = {
  /** Desktop / tablet / phone screenshot URL (same image OK — frames crop differently). */
  src: string;
  /** Soft pastel stage color behind devices (Salla-style). */
  stageColor?: string;
  alt?: string;
  className?: string;
  onImgError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
};

function softStage(hex?: string): string {
  const raw = String(hex || '').trim();
  if (/^#([0-9a-f]{6})$/i.test(raw)) {
    return `color-mix(in srgb, ${raw} 22%, #f6ebe8 78%)`;
  }
  return '#f6ebe8';
}

/**
 * Salla-style multi-device theme preview: iMac + iPad + iPhone on a soft stage.
 * One screenshot fills all screens (object-fit cover / object-top).
 */
export const ThemeDeviceMockup: React.FC<Props> = ({
  src,
  stageColor,
  alt = '',
  className = '',
  onImgError,
}) => {
  const stage = softStage(stageColor);

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${className}`}
      style={{
        height: 210,
        background: `radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, ${stage} 70%, #fff) 0%, ${stage} 55%, color-mix(in srgb, ${stage} 85%, #e8d5d2) 100%)`,
      }}
      aria-hidden={!alt}
    >
      {/* Soft decorative waves */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 70% 45% at 15% 110%, rgba(255,255,255,0.55), transparent 60%), radial-gradient(ellipse 55% 40% at 90% 100%, rgba(0,0,0,0.04), transparent 55%)',
        }}
      />

      {/* Desktop monitor (back-left) */}
      <div
        className="absolute z-[1]"
        style={{
          left: '4%',
          bottom: '14%',
          width: '58%',
          maxWidth: 210,
        }}
      >
        <div
          className="relative rounded-[6px] overflow-hidden bg-[#1a1a1a] shadow-lg"
          style={{
            border: '2px solid #d4d4d8',
            boxShadow: '0 10px 28px rgba(15,23,42,0.18)',
            aspectRatio: '16 / 10',
          }}
        >
          <div className="absolute inset-[3px] rounded-[3px] overflow-hidden bg-white">
            <img
              src={src}
              alt={alt}
              loading="lazy"
              decoding="async"
              onError={onImgError}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
          </div>
        </div>
        {/* chin + stand */}
        <div className="mx-auto mt-[2px] h-[3px] w-[42%] rounded-b-sm bg-[#c4c4c8]" />
        <div className="mx-auto h-[7px] w-[14%] bg-gradient-to-b from-[#bdbdc2] to-[#9a9aa0]" />
        <div className="mx-auto h-[2px] w-[28%] rounded-full bg-[#a1a1aa]" />
      </div>

      {/* Tablet (middle) */}
      <div
        className="absolute z-[2]"
        style={{
          left: '42%',
          bottom: '10%',
          width: '28%',
          maxWidth: 92,
        }}
      >
        <div
          className="relative rounded-[10px] overflow-hidden bg-[#0f0f10]"
          style={{
            border: '2px solid #27272a',
            boxShadow: '0 12px 24px rgba(15,23,42,0.28)',
            aspectRatio: '3 / 4',
            padding: 3,
          }}
        >
          <div className="relative w-full h-full rounded-[7px] overflow-hidden bg-white">
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </div>

      {/* Phone (front-right) */}
      <div
        className="absolute z-[3]"
        style={{
          right: '5%',
          bottom: '8%',
          width: '16%',
          maxWidth: 52,
        }}
      >
        <div
          className="relative rounded-[9px] overflow-hidden bg-[#0a0a0a]"
          style={{
            border: '1.5px solid #18181b',
            boxShadow: '0 14px 22px rgba(15,23,42,0.32)',
            aspectRatio: '9 / 19',
            padding: 2.5,
          }}
        >
          <div className="absolute top-[5px] left-1/2 -translate-x-1/2 z-[1] h-[3px] w-[28%] rounded-full bg-[#27272a]" />
          <div className="relative w-full h-full rounded-[6.5px] overflow-hidden bg-white">
            <img
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemeDeviceMockup;
