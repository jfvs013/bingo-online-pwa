import type { CardGrid } from '../../types/domain';

interface BingoCard90Props {
  grid: Extract<CardGrid, { mode: '90' }>;
  markedNumbers: number[];
  readOnly: boolean;
  onToggle: (number: number) => void;
}

const columnLabels = ['1–9', '10–19', '20–29', '30–39', '40–49', '50–59', '60–69', '70–79', '80–90'];

export function BingoCard90({
  grid,
  markedNumbers,
  readOnly,
  onToggle,
}: BingoCard90Props) {
  return (
    <div className="bingo-card-grid bingo-card-grid--90" role="group" aria-label="Cartela de Bingo 90">
      {columnLabels.map((label) => (
        <span className="bingo-card-column-label" key={label} aria-hidden="true">
          {label}
        </span>
      ))}
      {grid.cells.flatMap((row, rowIndex) =>
        row.map((cell, columnIndex) => {
          if (cell === null) {
            return (
              <span
                aria-hidden="true"
                className="bingo-card-cell bingo-card-cell--empty"
                key={`${rowIndex}-${columnIndex}`}
              />
            );
          }

          const marked = markedNumbers.includes(cell);
          return (
            <button
              aria-label={`${cell}${marked ? ', marcado' : ''}`}
              aria-pressed={marked}
              className={`bingo-card-cell${marked ? ' bingo-card-cell--marked' : ''}`}
              disabled={readOnly}
              key={`${rowIndex}-${columnIndex}`}
              onClick={() => onToggle(cell)}
              role="gridcell"
              type="button"
            >
              {cell}
              {marked && <span aria-hidden="true">✓</span>}
            </button>
          );
        }),
      )}
    </div>
  );
}
