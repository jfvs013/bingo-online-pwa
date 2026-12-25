import type { CardGrid, ClaimedMode, WinRules } from '../../../types/domain';

export function isWinModeEnabled(
  rules: WinRules,
  mode: ClaimedMode,
): boolean {
  return rules[mode]?.enabled === true;
}

export function isClaimReady(
  grid: CardGrid,
  markedNumbers: readonly number[],
  mode: ClaimedMode,
): boolean {
  const marked = new Set(markedNumbers);

  if (mode === 'full_card') {
    return grid.cells.every((row) =>
      row.every(
        (cell) =>
          cell === null ||
          cell === 'FREE' ||
          (typeof cell === 'number' && marked.has(cell)),
      ),
    );
  }

  return grid.cells.some((row) =>
    row.every(
      (cell) =>
        cell === null ||
        cell === 'FREE' ||
        (typeof cell === 'number' && marked.has(cell)),
    ),
  );
}

export function canClaim(
  grid: CardGrid,
  markedNumbers: readonly number[],
  rules: WinRules,
  mode: ClaimedMode,
): boolean {
  return (
    isWinModeEnabled(rules, mode) &&
    isClaimReady(grid, markedNumbers, mode)
  );
}
