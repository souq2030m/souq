/**
 * Coffee aliases → shared storefront draft (per store_id).
 * Keep names so existing coffee imports stay stable.
 */
export {
  type StorefrontCheckoutDraft as CoffeeCheckoutDraft,
  saveStorefrontCheckoutDraft as saveCoffeeCheckoutDraft,
  readStorefrontCheckoutDraft as readCoffeeCheckoutDraft,
  clearStorefrontCheckoutDraft as clearCoffeeCheckoutDraft,
  markStorefrontCheckoutReturn as markCoffeeCheckoutReturn,
  consumeStorefrontCheckoutReturn as consumeCoffeeCheckoutReturn,
  peekStorefrontCheckoutReturn as peekCoffeeCheckoutReturn,
} from '../../utils/storefrontCheckoutDraft';
