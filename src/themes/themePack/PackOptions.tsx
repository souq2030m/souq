import React, { useEffect, useMemo, useState } from 'react';
import { mapProduct } from '../../api/mappers';
import { ProductDynamicPurchase } from '../../components/storefront/ProductDynamicPurchase';
import { useThemeProductPurchaseFields } from '../../components/storefront/ThemeProductPurchaseFields';
import { seedExistingCommerce } from '../../utils/existingProductCommerce';
import { optionValuesList } from '../../utils/productVariants';
import { buildCartLineSelectedOptions, initialOptionSelection, missingRequiredFieldIds, resolveSelectionPrice, visibleProductOptions } from '../../utils/storefrontPurchase';
import type { ProductItem } from '../souqSelia/types/theme';
import { realImage, usePack, type BuyOptions } from './packUi';

export type Choice = { price: number; compareAt?: number; image: string; inStock: boolean | null; stock?: number; pick: () => BuyOptions | null };

/** Dashboard variations, options and custom fields for one product. Reports the chosen price upward. */
export default function PackOptions({ raw, storeId, onChange }: { raw: ProductItem; storeId: string; onChange: (c: Choice) => void }) {
  const { lang } = usePack();
  const ar = lang === 'ar';
  const [invalid, setInvalid] = useState<string[]>([]);
  const [error, setError] = useState('');
  const product = useMemo(() => {
    const p = mapProduct({
      id: raw.id, store_id: storeId, name: raw.title.en, price: raw.priceSar, category: raw.categoryId || raw.categoryLabel.en, category_list: raw.categoryIds,
      variations: raw.variations, product_options: raw.productOptions, custom_fields: raw.customFields, conditional_rules: raw.conditionalRules,
    } as any);
    const c = seedExistingCommerce(p, storeId);
    return { ...p, category: raw.categoryId || raw.categoryLabel.en, categories: raw.categoryIds || [], productOptions: visibleProductOptions(c.options), variations: c.variations };
  }, [raw, storeId]);
  const f = useThemeProductPurchaseFields(storeId, product);
  const fields = useMemo(() => f.purchaseFields.filter((x) => x.type !== 'Content'), [f.purchaseFields]);
  const options = product.productOptions;
  const start = useMemo(() => initialOptionSelection(options, product.variations), [product]);
  const selected = Object.keys(f.optionPick).length ? f.optionPick : start;
  const r = resolveSelectionPrice(raw.priceSar, options, selected, product.variations);
  const price = r.selling + f.fieldExtra;
  const v = r.variant;

  useEffect(() => {
    if (!options.length && !fields.length) return;
    const labels = Object.fromEntries(options.filter((o) => selected[o.name]).map((o) => {
      const val = optionValuesList(o.values).find((x) => x.label === selected[o.name]);
      return [ar && o.nameAr ? o.nameAr : o.name, ar && val?.labelAr ? val.labelAr : selected[o.name]];
    }));
    const chosen = buildCartLineSelectedOptions({ selectedOptions: labels, purchaseNotes: f.notesFor(ar) }, ar);
    const image = realImage(r.image);
    onChange({
      price, compareAt: r.mrp ? r.mrp + f.fieldExtra : v ? undefined : raw.compareAtSar && raw.compareAtSar + (price - raw.priceSar), image, inStock: r.purchasable,
      stock: v && !v.unlimitedStock ? v.stock : undefined,
      pick: () => {
        const miss = f.validateRequired(ar);
        setError(miss || '');
        setInvalid(missingRequiredFieldIds(fields, f.fieldValues, product.conditionalRules, selected));
        if (miss) return null;
        // The server resets a line to the variant price, so lines with paid extras keep their own total.
        return { qty: 1, size: Object.values(chosen).join(' · ') || undefined, price, image, chosen, variation: f.fieldExtra ? undefined : v?.id };
      },
    });
  }, [f.optionPick, f.fieldValues, f.fieldExtra, fields, product, ar]);

  if (!options.length && !fields.length) return null;
  return (
    <div className="tp-options">
      <ProductDynamicPurchase options={options} variations={product.variations} fields={fields} rules={product.conditionalRules} selected={selected}
        onSelect={f.setOptionPick} fieldValues={f.fieldValues} onFieldValues={f.setFieldValues} isAr={ar} tone="mecca" basePrice={raw.priceSar} invalidFieldIds={invalid} />
      {error && <p role="alert" className="tp-err">{error}</p>}
    </div>
  );
}
