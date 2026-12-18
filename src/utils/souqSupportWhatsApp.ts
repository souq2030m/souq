/**
 * Platform support WhatsApp (Master Settings → Platform WhatsApp Support).
 * Empty / disabled → Not Connected — never invent a number.
 */

export type SupportWhatsAppInfo = {
  enabled?: boolean;
  digits?: string;
};

export function normalizeWaDigits(phone?: string | null): string {
  return String(phone || '').replace(/\D/g, '');
}

export function resolveSupportWhatsApp(
  info?: SupportWhatsAppInfo | null,
): { ok: true; digits: string } | { ok: false } {
  const digits = normalizeWaDigits(info?.digits);
  if (!info?.enabled || !digits) return { ok: false };
  return { ok: true, digits };
}

/** Open wa.me for Souq Master support. Returns false when not configured. */
export function openSouqSupportWhatsApp(
  info?: SupportWhatsAppInfo | null,
  prefill?: string,
): boolean {
  const resolved = resolveSupportWhatsApp(info);
  if (!resolved.ok) return false;
  const q = prefill?.trim()
    ? `?text=${encodeURIComponent(prefill.trim())}`
    : '';
  window.open(`https://wa.me/${resolved.digits}${q}`, '_blank', 'noopener,noreferrer');
  return true;
}
