/**
 * Product custom-field type `Location` — city + district (ALL stores / themes).
 * Stored as a single string for cart/order snapshot: `CityId - District`.
 */

export type CustomFieldLocationParts = {
  city: string;
  district: string;
};

/** Split stored Location value into city + district. */
export function parseCustomFieldLocation(raw: string | null | undefined): CustomFieldLocationParts {
  const text = String(raw || '').trim();
  if (!text) return { city: '', district: '' };
  const sep = text.includes(' - ') ? ' - ' : text.includes('–') ? '–' : text.includes(',') ? ',' : null;
  if (!sep) return { city: text, district: '' };
  const i = text.indexOf(sep);
  const city = text.slice(0, i).trim();
  const district = text.slice(i + sep.length).trim();
  return { city, district };
}

/** Compose city + district for Location custom field persistence. */
export function composeCustomFieldLocation(city: string, district: string): string {
  const c = String(city || '').trim();
  const d = String(district || '').trim();
  if (!c && !d) return '';
  if (!d) return c;
  if (!c) return d;
  return `${c} - ${d}`;
}
