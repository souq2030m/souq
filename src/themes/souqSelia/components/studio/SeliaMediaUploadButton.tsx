/**
 * Merchant-only image upload control — Media Library API first, data-URL fallback.
 * Reuse on every Customize section that needs imagery.
 */
import React, { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import { uploadMediaFile } from '../../../../api/tenantApi';

export type SeliaMediaUploadButtonProps = {
  storeId?: string;
  label?: string;
  labelAr?: string;
  locale?: 'ar' | 'en';
  accept?: string;
  compact?: boolean;
  className?: string;
  onUploaded: (url: string) => void;
  onError?: (message: string) => void;
};

export function SeliaMediaUploadButton({
  storeId,
  label,
  labelAr,
  locale = 'en',
  accept = 'image/*',
  compact = false,
  className = '',
  onUploaded,
  onError,
}: SeliaMediaUploadButtonProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const isAr = locale === 'ar';
  const text =
    label ||
    (compact
      ? isAr
        ? 'وسائط'
        : 'Media'
      : isAr
        ? 'رفع صورة / مكتبة الوسائط'
        : 'Upload / Media');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError?.(isAr ? 'يرجى اختيار ملف صورة صالح' : 'Please choose a valid image file');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onError?.(isAr ? 'الصورة يجب أن تكون أقل من 4MB' : 'Image must be under 4MB');
      return;
    }
    setBusy(true);
    try {
      if (storeId) {
        try {
          const asset = await uploadMediaFile(storeId, file, { folder: 'themes', alt: file.name });
          const url =
            asset.webpUrl || asset.optimizedUrl || asset.originalUrl || asset.thumbnailUrl || '';
          if (url) {
            onUploaded(url);
            return;
          }
        } catch {
          /* fall through to local preview */
        }
      }
      await new Promise<void>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          if (!result) {
            reject(new Error('empty'));
            return;
          }
          onUploaded(result);
          resolve();
        };
        reader.onerror = () => reject(reader.error || new Error('read failed'));
        reader.readAsDataURL(file);
      });
    } catch {
      onError?.(isAr ? 'تعذر رفع الصورة' : 'Could not upload image');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <label
      htmlFor={inputId}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/80 font-semibold cursor-pointer hover:border-[var(--theme-primary)] hover:bg-[var(--theme-primary)]/5 transition-colors ${
        compact ? 'h-6 px-2 text-[10px]' : 'min-h-[34px] px-2.5 py-1.5 text-[11px] w-full'
      } ${busy ? 'opacity-70 pointer-events-none' : ''} ${className}`}
      title={isAr ? 'رفع صورة من الجهاز أو الوسائط' : 'Upload image from device / media'}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--theme-primary)]" aria-hidden />
      ) : compact ? (
        <ImagePlus className="h-3 w-3 text-[var(--theme-primary)]" aria-hidden />
      ) : (
        <Upload className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden />
      )}
      <span>{busy ? (isAr ? 'جاري الرفع…' : 'Uploading…') : text}</span>
      {labelAr && !compact && locale === 'en' ? null : null}
      <input
        id={inputId}
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        disabled={busy}
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
    </label>
  );
}
