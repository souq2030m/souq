import React from 'react';
import type { SouqDesignLayer } from './types';

type Props = {
  width: number;
  height: number;
  layers: SouqDesignLayer[];
  previewWidth?: number;
};

/**
 * Pure CSS Container-Query 1-to-1 preview of PPTX layers.
 * ZERO ResizeObserver, ZERO React state, ZERO double-render — GPU-composited instant paint.
 */
export const Ppt2DesignPreview: React.FC<Props> = React.memo(({ width, height, layers }) => {
  const safeW = Math.max(1, width || 1080);
  const safeH = Math.max(1, height || 1349);

  return (
    <div
      className="sd-ppt2-preview-host"
      dir="ltr"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#ffffff',
        pointerEvents: 'none',
        userSelect: 'none',
        containerType: 'inline-size',
        contain: 'layout style paint',
      }}
    >
      {layers.map((layer) => {
        if (layer.hidden) return null;
        const isText = !layer.imageUrl && !layer.shapeKind && layer.type !== 'shape';
        const isSingleLine =
          isText &&
          Boolean(layer.fromPptx) &&
          !layer.text.includes('\n') &&
          layer.height <= (layer.fontSize || 24) * 1.78;
        const transform = [
          layer.rotation ? `rotate(${layer.rotation}deg)` : '',
          layer.flipX ? 'scaleX(-1)' : '',
          layer.flipY ? 'scaleY(-1)' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const fontPct = ((layer.fontSize || 16) / safeW) * 100;
        const lsPct = layer.letterSpacing ? (layer.letterSpacing / safeW) * 100 : 0;

        return (
          <div
            key={layer.id}
            className="sd-custom-font"
            style={
              {
                '--sd-font-face': layer.fontFamily || "'Alexandria', 'Cairo', sans-serif",
                position: 'absolute',
                left: `${((layer.x - layer.width / 2) / safeW) * 100}%`,
                top: `${((layer.y - layer.height / 2) / safeH) * 100}%`,
                width: `${(layer.width / safeW) * 100}%`,
                height: `${(layer.height / safeH) * 100}%`,
                display: 'flex',
                alignItems:
                  layer.verticalAlign === 'top'
                    ? 'flex-start'
                    : layer.verticalAlign === 'bottom'
                      ? 'flex-end'
                      : 'center',
                justifyContent:
                  layer.textAlign === 'left'
                    ? 'flex-start'
                    : layer.textAlign === 'right'
                      ? 'flex-end'
                      : 'center',
                textAlign: layer.textAlign || 'center',
                color: layer.fontColor,
                fontSize: isText ? `${fontPct}cqw` : undefined,
                fontWeight: isText ? (layer.fontWeight ?? (layer.isBold ? 700 : 400)) : undefined,
                fontStyle: isText && layer.isItalic ? 'italic' : undefined,
                lineHeight: isText ? (layer.lineHeight ?? 1.2) : undefined,
                letterSpacing: isText && lsPct ? `${lsPct}cqw` : undefined,
                background: layer.bgColor || 'transparent',
                opacity: layer.opacity ?? 1,
                transform: transform || undefined,
                overflow: isText ? 'visible' : 'hidden',
              } as React.CSSProperties
            }
          >
            {layer.imageUrl ? (
              <img
                src={layer.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: layer.imageFit || 'fill',
                  display: 'block',
                }}
              />
            ) : isText ? (
              <div
                dir={/[\u0600-\u06FF]/.test(layer.text) ? 'rtl' : 'ltr'}
                style={{
                  width: '100%',
                  whiteSpace: isSingleLine ? 'nowrap' : 'pre-wrap',
                  overflowWrap: 'break-word',
                  wordBreak: 'normal',
                }}
              >
                {layer.text}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
});
Ppt2DesignPreview.displayName = 'Ppt2DesignPreview';
