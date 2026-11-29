let visualBuilderPromise: Promise<unknown> | null = null;

/**
 * Preloads the VisualThemeBuilder module chunk.
 * Failed imports reset so Retry can fetch a fresh chunk.
 */
export const preloadVisualThemeBuilder = (): Promise<unknown> => {
  if (!visualBuilderPromise) {
    visualBuilderPromise = import('./VisualThemeBuilder').then(
      (m) => m,
      (err) => {
        visualBuilderPromise = null;
        throw err;
      },
    );
  }
  return visualBuilderPromise;
};

/** Clear cached preload (Retry / hard recovery). */
export const resetVisualThemeBuilderPreload = (): void => {
  visualBuilderPromise = null;
};
