import { describe, expect, it } from 'vitest';
import type { CardGrid, WinRules } from '../../../types/domain';
import { canClaim, isClaimReady } from './winRules';

const grid75: CardGrid = {
  mode: '75',
  cells: [
    [1, 16, 31, 46, 61],
    [2, 17, 32, 47, 62],
    [3, 18, 'FREE', 48, 63],
    [4, 19, 34, 49, 64],
    [5, 20, 35, 50, 65],
  ],
};

const enabledRules: WinRules = {
  line: { enabled: true, max_winners: 1 },
  full_card: { enabled: true, max_winners: 1 },
};

const grid90: CardGrid = {
  mode: '90',
  cells: [
    [1, 10, 20, 30, 40, null, null, null, null],
    [null, 11, 21, 31, 41, null, 60, null, null],
    [2, null, null, null, null, 50, 61, 70, 90],
  ],
};

describe('claim availability hints', () => {
  it('counts the free square as filled for a horizontal line', () => {
    expect(isClaimReady(grid75, [3, 18, 48, 63], 'line')).toBe(true);
    expect(isClaimReady(grid75, [3, 18, 48], 'line')).toBe(false);
  });

  it('requires every numbered cell for a full card', () => {
    const numbers = grid75.cells.flat().filter(
      (cell): cell is number => typeof cell === 'number',
    );
    expect(isClaimReady(grid75, numbers, 'full_card')).toBe(true);
    expect(isClaimReady(grid75, numbers.slice(1), 'full_card')).toBe(false);
  });

  it('ignores empty 90-ball cells when checking a horizontal line', () => {
    expect(isClaimReady(grid90, [1, 10, 20, 30, 40], 'line')).toBe(true);
    expect(isClaimReady(grid90, [1, 10, 20, 30], 'line')).toBe(false);
  });

  it('only enables claims allowed by the room rules', () => {
    expect(canClaim(grid75, [1, 16, 31, 46, 61], enabledRules, 'line')).toBe(true);
    expect(
      canClaim(
        grid75,
        [1, 16, 31, 46, 61],
        { ...enabledRules, line: { enabled: false, max_winners: 1 } },
        'line',
      ),
    ).toBe(false);
  });
});
