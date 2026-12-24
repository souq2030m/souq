import React from 'react';
import { SouqDesignStudio } from '../../features/souqdesign/SouqDesignStudio';

export interface StoreCanvaStudioProps {
  onNavigateTab?: (tab: string) => void;
}

/** Merchant design surface: SouqDesign (Owner unlocked 2026-12-24). Old Design Studio UI hidden. */
export const StoreCanvaStudio: React.FC<StoreCanvaStudioProps> = ({ onNavigateTab }) => (
  <div className="canva-studio-shell souqdesign-shell">
    <SouqDesignStudio onNavigateTab={onNavigateTab} />
  </div>
);
