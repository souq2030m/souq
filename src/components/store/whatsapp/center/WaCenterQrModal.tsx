import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Download, ExternalLink, QrCode, ShieldCheck } from 'lucide-react';
import { WaCenterDialog } from './WaCenterDialog';
import { isOfficialWaMeUrl } from '../../../../utils/whatsappLink';

interface Props {
  open: boolean;
  onClose: () => void;
  url: string;
  title?: string;
  isAr: boolean;
  onOpenExternal?: () => void;
}

export const WaCenterQrModal: React.FC<Props> = ({
  open,
  onClose,
  url,
  title,
  isAr,
  onOpenExternal,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const validOfficial = isOfficialWaMeUrl(url);

  useEffect(() => {
    if (!open || !validOfficial) {
      setDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 280,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((out) => {
        if (!cancelled) setDataUrl(out);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, url, validOfficial]);

  const handleCopy = async () => {
    if (!validOfficial) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard may be blocked */
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'souqpoint-whatsapp-qr.png';
    a.click();
  };

  return (
    <WaCenterDialog
      isOpen={open}
      onClose={onClose}
      title={title || (isAr ? 'رمز الاستجابة السريعة لواتساب' : 'WhatsApp QR Code')}
      isAr={isAr}
      size="sm"
    >
      <div className="space-y-4 p-1" dir={isAr ? 'rtl' : 'ltr'}>
        {!validOfficial ? (
          <p className="text-sm text-rose-500 font-medium">
            {isAr
              ? 'الرابط غير صالح. يُسمح فقط بروابط واتساب الرسمية.'
              : 'Invalid link. Only official WhatsApp links are allowed.'}
          </p>
        ) : (
          <>
            <div className="flex flex-col items-center justify-center rounded-2xl border p-5 bg-white">
              {dataUrl ? (
                <img
                  src={dataUrl}
                  alt={isAr ? 'رمز واتساب' : 'WhatsApp QR Code'}
                  className="w-56 h-56 object-contain"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-slate-400">
                  <QrCode className="w-10 h-10 animate-pulse" />
                </div>
              )}
            </div>

            <div className="rounded-xl border p-3 text-xs flex items-start gap-2.5 bg-emerald-500/10 border-emerald-500/25">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {isAr
                  ? 'مسح هذا الرمز يفتح محادثة واتساب برسالة مجهزة مسبقًا عبر الرابط الرسمي، ويقوم المستخدم بالضغط على إرسال يدويًا.'
                  : 'Scanning this QR code opens an official WhatsApp link with a pre-filled message. The user always presses Send manually.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold opacity-75">
                {isAr ? 'رابط واتساب الرسمي' : 'Official WhatsApp Link'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={url}
                  dir="ltr"
                  className="wac-input text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!dataUrl}
                className="px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <Download className="w-4 h-4" />
                <span>{isAr ? 'تنزيل الصورة' : 'Download PNG'}</span>
              </button>
              {onOpenExternal ? (
                <button
                  type="button"
                  onClick={onOpenExternal}
                  className="wac-cta-wa px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{isAr ? 'فتح في واتساب' : 'Open in WhatsApp'}</span>
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </WaCenterDialog>
  );
};
