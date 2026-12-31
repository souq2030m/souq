import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  PRODUCT_EDITOR_STEPS,
  PRODUCT_EDITOR_STEP_MAX,
  type ProductEditorStep,
} from './productEditorSteps';

type Props = {
  isAr: boolean;
  step: ProductEditorStep;
  onStep: (n: ProductEditorStep) => void;
};

export const ProductEditorStepBar: React.FC<Props> = ({ isAr, step, onStep }) => (
  <nav className="product-editor-steps" aria-label={isAr ? 'خطوات المنتج' : 'Product steps'}>
    <ol>
      {PRODUCT_EDITOR_STEPS.map((item, idx) => {
        const active = step === item.n;
        const done = step > item.n;
        return (
          <li key={item.n} data-active={active || undefined} data-done={done || undefined}>
            {idx < PRODUCT_EDITOR_STEPS.length - 1 ? (
              <span className={`product-editor-step-line${step > item.n ? ' is-on' : ''}`} aria-hidden />
            ) : null}
            <button
              type="button"
              onClick={() => onStep(item.n)}
              aria-current={active ? 'step' : undefined}
            >
              <span className="product-editor-step-num">
                {done ? <Check className="w-3.5 h-3.5" /> : item.n}
              </span>
              <span className="product-editor-step-label">{isAr ? item.ar : item.en}</span>
            </button>
          </li>
        );
      })}
    </ol>
  </nav>
);

export const ProductEditorStepNav: React.FC<Props> = ({ isAr, step, onStep }) => (
  <div className="flex items-center justify-between gap-3 pt-0">
    <button
      type="button"
      disabled={step <= 1}
      onClick={() => onStep((step - 1) as ProductEditorStep)}
      className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
      style={{ borderColor: 'var(--border)', color: 'var(--text)', background: 'var(--surface)' }}
    >
      <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
      {isAr ? 'السابق' : 'Previous'}
    </button>
    <button
      type="button"
      disabled={step >= PRODUCT_EDITOR_STEP_MAX}
      onClick={() => onStep((step + 1) as ProductEditorStep)}
      className="unity-btn-primary px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
    >
      {isAr ? 'التالي' : 'Next'}
      <ChevronRight className="w-4 h-4 rtl:rotate-180" />
    </button>
  </div>
);
