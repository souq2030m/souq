import React from 'react';
import { X } from 'lucide-react';
import { GlobalModal } from '../../../common/GlobalModal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  isAr?: boolean;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export const WaCenterDialog: React.FC<Props> = ({
  isOpen,
  onClose,
  title,
  isAr = false,
  size = 'md',
  children,
}) => {
  const maxW =
    size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={title}
      contentClassName={`w-full ${maxW} rounded-2xl border shadow-2xl overflow-hidden`}
    >
      <div
        className="wac-shell p-5 space-y-4"
        style={{
          background: 'var(--surface, #ffffff)',
          color: 'var(--text, #0f172a)',
        }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          className="flex items-center justify-between gap-3 pb-3 border-b"
          style={{ borderColor: 'var(--border, rgba(15,23,42,0.1))' }}
        >
          <h3 className="text-sm font-extrabold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--border)' }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </GlobalModal>
  );
};
