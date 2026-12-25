import type { CardGrid } from '../../../types/domain';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCardGrid(value: unknown): value is CardGrid {
  if (!isRecord(value) || !Array.isArray(value.cells)) return false;

  if (value.mode === '75') {
    if (
      value.cells.length !== 5 ||
      value.cells.some((row) => !Array.isArray(row) || row.length !== 5)
    ) {
      return false;
    }

    const seen = new Set<number>();
    for (let rowIndex = 0; rowIndex < 5; rowIndex += 1) {
      const row = value.cells[rowIndex] as unknown[];
      for (let columnIndex = 0; columnIndex < 5; columnIndex += 1) {
        const cell = row[columnIndex];
        const isFreeCell = rowIndex === 2 && columnIndex === 2;
        if (isFreeCell) {
          if (cell !== 'FREE') return false;
          continue;
        }

        if (
          typeof cell !== 'number' ||
          !Number.isInteger(cell) ||
          cell < columnIndex * 15 + 1 ||
          cell > (columnIndex + 1) * 15 ||
          seen.has(cell)
        ) {
          return false;
        }
        seen.add(cell);
      }
    }
    return seen.size === 24;
  }

  if (value.mode === '90') {
    if (
      value.cells.length !== 3 ||
      value.cells.some((row) => !Array.isArray(row) || row.length !== 9)
    ) {
      return false;
    }

    const seen = new Set<number>();
    const columnCounts = Array<number>(9).fill(0);
    const previousByColumn = Array<number>(9).fill(0);
    const hasPreviousByColumn = Array<boolean>(9).fill(false);

    for (const rowValue of value.cells) {
      const row = rowValue as unknown[];
      let rowNumberCount = 0;
      for (let columnIndex = 0; columnIndex < 9; columnIndex += 1) {
        const cell = row[columnIndex];
        if (cell === null) continue;

        const minimum = columnIndex === 0 ? 1 : columnIndex * 10;
        const maximum =
          columnIndex === 0 ? 9 : columnIndex === 8 ? 90 : columnIndex * 10 + 9;
        if (
          typeof cell !== 'number' ||
          !Number.isInteger(cell) ||
          cell < minimum ||
          cell > maximum ||
          seen.has(cell) ||
          (hasPreviousByColumn[columnIndex] &&
            cell <= previousByColumn[columnIndex])
        ) {
          return false;
        }

        seen.add(cell);
        columnCounts[columnIndex] += 1;
        previousByColumn[columnIndex] = cell;
        hasPreviousByColumn[columnIndex] = true;
        rowNumberCount += 1;
      }
      if (rowNumberCount !== 5) return false;
    }

    return (
      seen.size === 15 &&
      columnCounts.every((count) => count >= 1 && count <= 3)
    );
  }

  return false;
}

export function validateGrid(value: unknown): CardGrid {
  if (!isCardGrid(value)) {
    throw new Error('A cartela recebida tem um formato inválido.');
  }
  return value;
}
