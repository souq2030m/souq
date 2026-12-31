import React, { useState } from 'react';
import { GlobalModal } from '../../common/GlobalModal';

export function EngagementReplyModal({
  open,
  isAr,
  title,
  preview,
  initial,
  readOnly,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  isAr: boolean;
  title: string;
  preview: string;
  initial: string;
  readOnly?: boolean;
  busy?: boolean;
  onClose: () => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  React.useEffect(() => {
    setText(initial);
  }, [initial, open]);
  if (!open) return null;
  return (
    <GlobalModal isOpen={open} onClose={onClose} aria-label={title}>
      <div className="w-[min(560px,92vw)] rounded-2xl overflow-hidden" style={{ background: 'var(--surface)', color: 'var(--text)' }}>
        <div className="px-5 py-3 font-bold text-white" style={{ background: 'var(--portal-cta)' }}>{title}</div>
        <div className="p-5 space-y-3">
          <p className="text-sm" style={{ color: 'var(--muted)' }}>{preview}</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            readOnly={readOnly}
            rows={5}
            className="w-full rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface)', color: 'var(--text)' }}
            placeholder={isAr ? 'اكتب الرد هنا' : 'Write the reply here'}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-bold border" style={{ borderColor: 'var(--border)' }}>
              {isAr ? 'إغلاق' : 'Close'}
            </button>
            {!readOnly ? (
              <button
                type="button"
                disabled={busy || text.trim() === ''}
                onClick={() => onSave(text.trim())}
                className="unity-btn-primary px-4 py-2 rounded-xl text-sm font-bold"
              >
                {isAr ? 'حفظ الرد' : 'Save reply'}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </GlobalModal>
  );
}
