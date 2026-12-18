import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { ThemeConfig } from '../types/theme';

export type ThemeHistoryEntry = {
  id: string;
  label: string;
  at: string;
  config: ThemeConfig;
};

export type UpdateConfigOptions = {
  /** History row label (Elementor-style). */
  label?: string;
  /** Skip undo stack (API hydrate / catalog sync). */
  skipHistory?: boolean;
};

const MAX_HISTORY = 40;

function cloneConfig(cfg: ThemeConfig): ThemeConfig {
  try {
    return structuredClone(cfg);
  } catch {
    return JSON.parse(JSON.stringify(cfg)) as ThemeConfig;
  }
}

function stamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Elementor-style undo / redo / jump-to-step for Selia theme config.
 * Used by ALL merchants via useThemeStore (store_id scoped in parent).
 */
export function useThemeHistory(
  config: ThemeConfig,
  setConfig: Dispatch<SetStateAction<ThemeConfig>>
) {
  const pastRef = useRef<ThemeHistoryEntry[]>([]);
  const futureRef = useRef<ThemeHistoryEntry[]>([]);
  const applyingRef = useRef(false);
  const [historyTick, setHistoryTick] = useState(0);

  const bump = useCallback(() => setHistoryTick((n) => n + 1), []);

  const pushPast = useCallback(
    (prev: ThemeConfig, label: string) => {
      pastRef.current = [
        ...pastRef.current.slice(-(MAX_HISTORY - 1)),
        {
          id: `h_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          label: label || 'Edit',
          at: stamp(),
          config: cloneConfig(prev),
        },
      ];
      futureRef.current = [];
      bump();
    },
    [bump]
  );

  const updateConfigWithHistory = useCallback(
    (updater: (prev: ThemeConfig) => ThemeConfig, opts?: UpdateConfigOptions) => {
      setConfig((prev) => {
        const nextRaw = updater(prev);
        const next: ThemeConfig = {
          ...nextRaw,
          rolePolicy: {
            ...nextRaw.rolePolicy,
            lastSyncedAt: new Date().toISOString(),
          },
        };
        if (!opts?.skipHistory && !applyingRef.current) {
          pushPast(prev, opts?.label || 'Theme edit');
        }
        return next;
      });
    },
    [pushPast, setConfig]
  );

  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  // historyTick forces consumers to re-read refs
  void historyTick;

  const undo = useCallback(() => {
    const entry = pastRef.current[pastRef.current.length - 1];
    if (!entry) return false;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [
      {
        id: `f_${Date.now()}`,
        label: entry.label,
        at: stamp(),
        config: cloneConfig(config),
      },
      ...futureRef.current,
    ].slice(0, MAX_HISTORY);
    applyingRef.current = true;
    setConfig(cloneConfig(entry.config));
    applyingRef.current = false;
    bump();
    return true;
  }, [bump, config, setConfig]);

  const redo = useCallback(() => {
    const entry = futureRef.current[0];
    if (!entry) return false;
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [
      ...pastRef.current,
      {
        id: `h_${Date.now()}`,
        label: entry.label,
        at: stamp(),
        config: cloneConfig(config),
      },
    ].slice(-MAX_HISTORY);
    applyingRef.current = true;
    setConfig(cloneConfig(entry.config));
    applyingRef.current = false;
    bump();
    return true;
  }, [bump, config, setConfig]);

  /** Jump to a past step (index 0 = oldest). Restores that snapshot. */
  const jumpToPast = useCallback(
    (index: number) => {
      if (index < 0 || index >= pastRef.current.length) return false;
      const target = pastRef.current[index];
      const discarded = pastRef.current.slice(index + 1);
      pastRef.current = pastRef.current.slice(0, index);
      futureRef.current = [
        ...discarded.map((d) => ({ ...d, id: `f_${d.id}` })).reverse(),
        {
          id: `f_cur_${Date.now()}`,
          label: 'Current',
          at: stamp(),
          config: cloneConfig(config),
        },
        ...futureRef.current,
      ].slice(0, MAX_HISTORY);
      applyingRef.current = true;
      setConfig(cloneConfig(target.config));
      applyingRef.current = false;
      bump();
      return true;
    },
    [bump, config, setConfig]
  );

  const clearHistory = useCallback(() => {
    pastRef.current = [];
    futureRef.current = [];
    bump();
  }, [bump]);

  const historyEntries = [...pastRef.current].reverse().map((e, revIdx) => ({
    ...e,
    /** Index into pastRef (0 = oldest). */
    pastIndex: pastRef.current.length - 1 - revIdx,
  }));

  return {
    updateConfigWithHistory,
    undo,
    redo,
    jumpToPast,
    clearHistory,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    historyEntries,
    historyCount: pastRef.current.length,
    historyTick,
  };
}
