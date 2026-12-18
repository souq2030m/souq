import React from 'react';
import type { CartItem } from '../types';
import { cartChoiceEntries } from '../cartLine';

/** Responsive stacked custom-field rows (deduped — no double purchaseNotes). */
export const CartChoiceList: React.FC<{
  item: CartItem;
  isAr: boolean;
  className?: string;
}> = ({ item, isAr, className = '' }) => {
  const entries = cartChoiceEntries(item, isAr);
  if (!entries.length) return null;
  return (
    <ul className={`mt-1 space-y-0.5 min-w-0 ${className}`}>
      {entries.map((e) => (
        <li
          key={`${e.label}:${e.value}`}
          className="text-[10px] sm:text-[11px] text-neutral-500 leading-snug break-words"
        >
          <span className="font-semibold text-neutral-600">{e.label}:</span> {e.value}
        </li>
      ))}
    </ul>
  );
};
