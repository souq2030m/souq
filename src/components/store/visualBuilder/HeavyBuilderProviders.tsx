/**
 * Flagship-only (Flora / Coffee) Page Builder providers.
 * Loaded via React.lazy so Souq default never downloads Mecca/Coffee cart stacks.
 */
import React, { useEffect, useMemo } from 'react';
import { AppProvider, useApp } from '../../../themes/meccaGifts/context/AppContext';
import {
  CartProvider as CoffeeCartProvider,
} from '../../../themes/coffeeRoasters/context/CartContext';
import {
  BuilderAppBridgeContext,
  type BuilderPreviewLang,
} from './builderPreviewBridge';

const SyncAppBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, setLanguage, setBuilderDevice } = useApp();
  const value = useMemo(
    () => ({
      language: (language === 'en' ? 'en' : 'ar') as BuilderPreviewLang,
      setLanguage: (lang: BuilderPreviewLang) => setLanguage(lang),
      setBuilderDevice: (device: string) => {
        try {
          setBuilderDevice?.(device as any);
        } catch {
          /* optional on older AppContext */
        }
      },
    }),
    [language, setLanguage, setBuilderDevice],
  );

  useEffect(() => {
    /* keep bridge in sync when AppContext language changes externally */
  }, [language]);

  return (
    <BuilderAppBridgeContext.Provider value={value}>{children}</BuilderAppBridgeContext.Provider>
  );
};

const HeavyBuilderProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AppProvider>
    <CoffeeCartProvider>
      <SyncAppBridge>{children}</SyncAppBridge>
    </CoffeeCartProvider>
  </AppProvider>
);

export default HeavyBuilderProviders;
