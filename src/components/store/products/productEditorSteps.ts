export const PRODUCT_EDITOR_STEPS = [
  { n: 1, en: 'Basic Information', ar: 'المعلومات الأساسية' },
  { n: 2, en: 'Images & Description', ar: 'الصور والوصف' },
  { n: 3, en: 'Pricing', ar: 'التسعير' },
  { n: 4, en: 'Inventory & Shipping', ar: 'المخزون والشحن' },
  { n: 5, en: 'Specifications & Options', ar: 'المواصفات والخيارات' },
  { n: 6, en: 'SEO & Marketing', ar: 'تحسين البحث والتسويق' },
] as const;

export type ProductEditorStep = (typeof PRODUCT_EDITOR_STEPS)[number]['n'];

export const PRODUCT_EDITOR_STEP_MAX = 6 as ProductEditorStep;

export function clampProductEditorStep(n: number): ProductEditorStep {
  return Math.min(PRODUCT_EDITOR_STEP_MAX, Math.max(1, n)) as ProductEditorStep;
}
