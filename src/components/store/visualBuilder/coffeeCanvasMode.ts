/** Coffee canvas gate: storefront blocks, or a compact empty — never a flower fallback. */
export function coffeeCanvasMode(
  isCoffee: boolean,
  blockCount: number,
  type: string | null,
  storefrontTypes: ReadonlySet<string>,
): 'empty' | 'storefront' | 'compact' | 'other' {
  if (!isCoffee) return 'other';
  if (blockCount === 0) return 'empty';
  if (type && storefrontTypes.has(type)) return 'storefront';
  return 'compact';
}

export function showRestoreAllBanner(
  isCoffee: boolean,
  blockCount: number,
  opts?: { isSouqPhase1?: boolean },
): boolean {
  if (isCoffee || blockCount === 0) return false;
  // Souq default Phase 1 = Top Bar only — never prompt to restore 24 flower sections
  if (opts?.isSouqPhase1) return false;
  return blockCount < 6;
}
