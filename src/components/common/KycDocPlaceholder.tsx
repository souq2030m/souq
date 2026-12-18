import React, { useState } from 'react';

/** Inline KYC empty-doc art — never depends on /images/*.svg (those 404 on Hostinger delta). */
export const KycDocPlaceholder: React.FC<{ title: string }> = ({ title }) => (
  <div
    className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3"
    style={{ background: 'color-mix(in srgb, var(--muted) 8%, var(--surface))' }}
    aria-hidden
  >
    <div
      className="w-[42%] max-w-[9rem] aspect-[144/100] rounded-lg border px-3 flex flex-col justify-center gap-2"
      style={{
        background: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <span className="h-1.5 w-[60%] mx-auto rounded-full" style={{ background: 'var(--muted)' }} />
      <span className="h-1.5 w-[80%] mx-auto rounded-full" style={{ background: 'var(--muted)' }} />
      <span className="h-1.5 w-[48%] mx-auto rounded-full" style={{ background: 'var(--muted)' }} />
    </div>
    <span className="text-[13px] font-semibold text-center leading-tight" style={{ color: 'var(--muted)' }}>
      {title}
    </span>
  </div>
);

/** Uploaded KYC preview with broken-URL fallback (no browser broken-image icon). */
export const KycDocPreviewImg: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  onError?: () => void;
}> = ({ src, alt, className, fallbackTitle, onError }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <KycDocPlaceholder title={fallbackTitle} />;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        setFailed(true);
        onError?.();
      }}
    />
  );
};
