/**
 * Lite preview bridge for Page Builder — avoids mounting Mecca AppContext /
 * Coffee CartContext (and their demo catalogs) on Souq / non-flagship opens.
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type BuilderPreviewLang = 'ar' | 'en';

type BuilderAppBridgeValue = {
  language: BuilderPreviewLang;
  setLanguage: (lang: BuilderPreviewLang) => void;
  setBuilderDevice: (device: string) => void;
};

const BuilderAppBridgeContext = createContext<BuilderAppBridgeValue | null>(null);

export function useBuilderApp(): BuilderAppBridgeValue {
  const ctx = useContext(BuilderAppBridgeContext);
  if (!ctx) {
    throw new Error('useBuilderApp requires BuilderLiteAppProvider or HeavyBuilderProviders');
  }
  return ctx;
}

export const BuilderLiteAppProvider: React.FC<{
  children: React.ReactNode;
  initialLang?: BuilderPreviewLang;
}> = ({ children, initialLang = 'ar' }) => {
  const [language, setLanguageState] = useState<BuilderPreviewLang>(initialLang);
  const setLanguage = useCallback((lang: BuilderPreviewLang) => {
    setLanguageState(lang === 'en' ? 'en' : 'ar');
  }, []);
  const setBuilderDevice = useCallback((_device: string) => {
    /* preview-only; storefront chrome not mounted on Souq lite path */
  }, []);
  const value = useMemo(
    () => ({ language, setLanguage, setBuilderDevice }),
    [language, setLanguage, setBuilderDevice],
  );
  return (
    <BuilderAppBridgeContext.Provider value={value}>{children}</BuilderAppBridgeContext.Provider>
  );
};

/** Re-export context for Heavy bridge sync (same Provider tree). */
export { BuilderAppBridgeContext };
