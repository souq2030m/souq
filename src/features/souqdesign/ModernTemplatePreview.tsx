import React, { useMemo } from 'react';
import type { DesignTemplate } from './types';
import { buildModernTemplateLayers } from './modernTemplates';

type Props = {
  tpl: DesignTemplate;
  ar: boolean;
  storeName: string;
  /** Approximate rendered preview width in px (used to scale font sizes proportionally). */
  previewWidth?: number;
};

/**
 * Renders the exact same editable layers used by SouqDesignEditor at thumbnail scale,
 * guaranteeing 100% visual parity between Home cards, Drawer cards, and the Editor canvas.
 */
export const ModernTemplatePreview: React.FC<Props> = React.memo(
  ({ tpl, ar, storeName, previewWidth = 196 }) => {
    const layers = useMemo(
      () => buildModernTemplateLayers(tpl, ar, storeName),
      [tpl, ar, storeName],
    );
    const w = tpl.width || 1080;
    const h = tpl.height || 1349;
    const scale = previewWidth / w;

    return (
      <div
        className="sd-live-preview-stage"
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: `linear-gradient(150deg, ${tpl.gradient[0]}, ${tpl.gradient[1]})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            margin: 'auto',
            aspectRatio: `${w} / ${h}`,
            maxWidth: '100%',
            maxHeight: '100%',
            width: w >= h ? '100%' : 'auto',
            height: h > w ? '100%' : 'auto',
            overflow: 'hidden',
          }}
        >
          {layers.map((layer) => (
            <div
              key={layer.id}
              className="sd-custom-font"
              style={
                {
                  '--sd-font-face': layer.fontFamily || 'inherit',
                  position: 'absolute',
                  left: `${((layer.x - layer.width / 2) / w) * 100}%`,
                  top: `${((layer.y - layer.height / 2) / h) * 100}%`,
                  width: `${(layer.width / w) * 100}%`,
                  height: `${(layer.height / h) * 100}%`,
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
                  fontSize: Math.max(4, layer.fontSize * scale),
                  fontWeight: layer.fontWeight ?? (layer.isBold ? 800 : 500),
                  fontStyle: layer.isItalic ? 'italic' : 'normal',
                  lineHeight: layer.lineHeight ?? 1.15,
                  letterSpacing: layer.letterSpacing ? layer.letterSpacing * scale : 0,
                  opacity: layer.opacity ?? 1,
                  pointerEvents: 'none',
                  whiteSpace: 'pre-wrap',
                } as React.CSSProperties
              }
            >
              {layer.imageUrl ? (
                <img
                  src={layer.imageUrl}
                  alt=""
                  draggable={false}
                  style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
                />
              ) : (
                <span
                  dir={/[\u0600-\u06FF]/.test(layer.text) ? 'rtl' : 'ltr'}
                  style={{ width: '100%', display: 'block' }}
                >
                  {layer.text}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  },
);
