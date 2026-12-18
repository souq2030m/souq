/**
 * Shared storefront purchase custom-fields block for ALL themes (Selia, Bleco, …).
 * Reuses ProductDynamicPurchase — empty fields render nothing (zero mock).
 */
import React, { useEffect, useMemo, useState } from 'react';
import type { Product, ProductCustomField } from '../../types';
import { ProductDynamicPurchase } from './ProductDynamicPurchase';
import { useMergedProductCustomFields } from '../../hooks/useMergedProductCustomFields';
import { isPurchaseCustomField } from '../../utils/coffeeLearnMoreFields';
import {
  customFieldsExtra,
  missingRequiredField,
  purchaseNotes,
  type FieldValueMap,
} from '../../utils/storefrontPurchase';

export type ThemePurchaseTone = 'coffee' | 'mecca';

export function useThemeProductPurchaseFields(
  storeId: string | null | undefined,
  product: Product | null | undefined,
) {
  const [optionPick, setOptionPick] = useState<Record<string, string>>({});
  const [fieldValues, setFieldValues] = useState<FieldValueMap>({});

  useEffect(() => {
    setOptionPick({});
    setFieldValues({});
  }, [product?.id]);

  const { fields: merged } = useMergedProductCustomFields(storeId, product);
  const purchaseFields = useMemo(
    () =>
      (merged || []).filter(
        (f) => isPurchaseCustomField(f as ProductCustomField) && !(f as { hidden?: boolean }).hidden,
      ) as ProductCustomField[],
    [merged],
  );

  const fieldExtra = useMemo(
    () =>
      customFieldsExtra(
        purchaseFields,
        fieldValues,
        product?.conditionalRules,
        optionPick,
      ),
    [purchaseFields, fieldValues, product?.conditionalRules, optionPick],
  );

  const notesFor = (isAr: boolean) =>
    purchaseNotes(purchaseFields, fieldValues, product?.conditionalRules, optionPick, isAr);

  const validateRequired = (isAr: boolean): string | null =>
    missingRequiredField(
      purchaseFields,
      fieldValues,
      product?.conditionalRules,
      optionPick,
      isAr,
    );

  return {
    purchaseFields,
    optionPick,
    setOptionPick,
    fieldValues,
    setFieldValues,
    fieldExtra,
    notesFor,
    validateRequired,
    hasFields: purchaseFields.length > 0 || (product?.productOptions || []).length > 0,
  };
}

export const ThemeProductPurchaseFields: React.FC<{
  storeId: string | null | undefined;
  product: Product | null | undefined;
  isAr: boolean;
  basePrice: number;
  tone?: ThemePurchaseTone;
  optionPick: Record<string, string>;
  onOptionPick: (next: Record<string, string>) => void;
  fieldValues: FieldValueMap;
  onFieldValues: (
    next: FieldValueMap | ((prev: FieldValueMap) => FieldValueMap),
  ) => void;
  purchaseFields: ProductCustomField[];
  className?: string;
}> = ({
  storeId,
  product,
  isAr,
  basePrice,
  tone = 'mecca',
  optionPick,
  onOptionPick,
  fieldValues,
  onFieldValues,
  purchaseFields,
  className,
}) => {
  if (!product || !storeId) return null;
  const options = product.productOptions || [];
  if (purchaseFields.length === 0 && options.length === 0) return null;

  return (
    <div className={className || 'space-y-3'} data-store-id={storeId} data-product-purchase-fields>
      <ProductDynamicPurchase
        options={options}
        variations={product.variations}
        fields={purchaseFields}
        rules={product.conditionalRules}
        selected={optionPick}
        onSelect={onOptionPick}
        fieldValues={fieldValues}
        onFieldValues={onFieldValues}
        isAr={isAr}
        tone={tone}
        basePrice={basePrice}
      />
    </div>
  );
};
