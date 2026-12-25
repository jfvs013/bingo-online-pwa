import { describe, expect, it } from 'vitest';
import { isCardGrid, validateGrid } from './validateGrid';

const valid75 = {
  mode: '75',
  cells: [
    [1, 16, 31, 46, 61],
    [2, 17, 32, 47, 62],
    [3, 18, 'FREE', 48, 63],
    [4, 19, 33, 49, 64],
    [5, 20, 34, 50, 65],
  ],
};

const valid90 = {
  mode: '90',
  cells: [
    [1, 10, 20, 30, 40, null, null, null, null],
    [2, 11, null, null, null, 50, 60, 70, null],
    [null, null, 21, 31, 41, 51, null, null, 80],
  ],
};

describe('isCardGrid', () => {
  it('accepts structurally valid 75 and 90 grids', () => {
    expect(isCardGrid(valid75)).toBe(true);
    expect(isCardGrid(valid90)).toBe(true);
    expect(validateGrid(valid75)).toEqual(valid75);
  });

  it('rejects invalid 75 center, ranges, and repeated numbers', () => {
    const wrongFree = structuredClone(valid75);
    wrongFree.cells[2][2] = 45;
    expect(isCardGrid(wrongFree)).toBe(false);

    const wrongRange = structuredClone(valid75);
    wrongRange.cells[0][0] = 16;
    expect(isCardGrid(wrongRange)).toBe(false);

    const duplicate = structuredClone(valid75);
    duplicate.cells[1][0] = 1;
    expect(isCardGrid(duplicate)).toBe(false);

    const wrongShape = structuredClone(valid75);
    wrongShape.cells.pop();
    expect(isCardGrid(wrongShape)).toBe(false);
  });

  it('rejects 90 rows with wrong counts, ordering, or column ranges', () => {
    const wrongRowCount = structuredClone(valid90);
    wrongRowCount.cells[0][5] = 50;
    expect(isCardGrid(wrongRowCount)).toBe(false);

    const wrongOrder = structuredClone(valid90);
    wrongOrder.cells[2][0] = 3;
    expect(isCardGrid(wrongOrder)).toBe(false);

    const wrongRange = structuredClone(valid90);
    wrongRange.cells[0][1] = 20;
    expect(isCardGrid(wrongRange)).toBe(false);

    const duplicate = structuredClone(valid90);
    duplicate.cells[2][0] = 1;
    expect(isCardGrid(duplicate)).toBe(false);
  });

  it('throws an explicit error for malformed input', () => {
    expect(() => validateGrid({})).toThrow('formato inválido');
  });
});
