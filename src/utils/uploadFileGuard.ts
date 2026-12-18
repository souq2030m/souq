/**
 * Shared upload MIME/extension gate — reject wrong types with bilingual popup copy.
 */

export type UploadAllowKind = 'bank_proof' | 'image' | 'image_or_pdf' | 'csv' | 'media_library';

const ALLOW: Record<
  UploadAllowKind,
  { mime: string[]; ext: string[]; acceptAttr: string }
> = {
  bank_proof: {
    mime: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    ext: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
    acceptAttr: 'image/jpeg,image/png,image/webp,application/pdf',
  },
  image: {
    mime: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    ext: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
    acceptAttr: 'image/jpeg,image/png,image/webp,image/gif',
  },
  image_or_pdf: {
    mime: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    ext: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
    acceptAttr: 'image/jpeg,image/png,image/webp,application/pdf',
  },
  csv: {
    mime: ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
    ext: ['.csv'],
    acceptAttr: '.csv,text/csv',
  },
  media_library: {
    mime: [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
    ],
    ext: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.mp4', '.webm'],
    acceptAttr: 'image/*,video/mp4,video/webm,.gif,.svg',
  },
};

export function uploadAcceptAttr(kind: UploadAllowKind): string {
  return ALLOW[kind].acceptAttr;
}

export type UploadGuardResult =
  | { ok: true; file: File }
  | { ok: false; reason: 'EMPTY' | 'TYPE' | 'SIZE'; messageEn: string; messageAr: string };

function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

export function guardUploadFile(
  file: File | null | undefined,
  kind: UploadAllowKind,
  opts?: { maxBytes?: number },
): UploadGuardResult {
  if (!file) {
    return {
      ok: false,
      reason: 'EMPTY',
      messageEn: 'Please choose a file.',
      messageAr: 'يرجى اختيار ملف.',
    };
  }
  const rule = ALLOW[kind];
  const mime = String(file.type || '').toLowerCase();
  const ext = extOf(file.name);
  const mimeOk = !mime || rule.mime.includes(mime) || (kind === 'media_library' && mime.startsWith('image/'));
  const extOk = rule.ext.includes(ext);
  if (!mimeOk && !extOk) {
    const list = rule.ext.join(', ');
    return {
      ok: false,
      reason: 'TYPE',
      messageEn: `This file type is not allowed. Allowed: ${list}`,
      messageAr: `نوع الملف غير مسموح. المسموح: ${list}`,
    };
  }
  // If browser reports a MIME, it must match allow-list (blocks renamed .exe → .jpg tricks when MIME is honest).
  if (mime && !rule.mime.includes(mime) && !(kind === 'media_library' && mime.startsWith('image/'))) {
    const list = rule.ext.join(', ');
    return {
      ok: false,
      reason: 'TYPE',
      messageEn: `This file type is not allowed. Allowed: ${list}`,
      messageAr: `نوع الملف غير مسموح. المسموح: ${list}`,
    };
  }
  const max = opts?.maxBytes ?? 8 * 1024 * 1024;
  if (file.size > max) {
    const mb = Math.round(max / (1024 * 1024));
    return {
      ok: false,
      reason: 'SIZE',
      messageEn: `File is too large (max ${mb} MB).`,
      messageAr: `حجم الملف كبير جداً (الحد ${mb} ميجابايت).`,
    };
  }
  return { ok: true, file };
}

export function uploadGuardMessage(result: Extract<UploadGuardResult, { ok: false }>, isAr: boolean): string {
  return isAr ? result.messageAr : result.messageEn;
}
