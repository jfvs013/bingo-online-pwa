import type { CardGrid } from '../../types/domain';

interface BingoCard75Props {
  grid: Extract<CardGrid, { mode: '75' }>;
  markedNumbers: number[];
  readOnly: boolean;
  onToggle: (number: number) => void;
}

const columnLabels = ['B', 'I', 'N', 'G', 'O'];

export function BingoCard75({
  grid,
  markedNumbers,
  readOnly,
  onToggle,
}: BingoCard75Props) {
  return (
    <div className="bingo-card-grid bingo-card-grid--75" role="group" aria-label="Cartela de Bingo 75">
      {columnLabels.map((label) => (
        <span className="bingo-card-column-label" key={label} aria-hidden="true">
          {label}
        </span>
      ))}
      {grid.cells.flatMap((row, rowIndex) =>
        row.map((cell, columnIndex) => {
          if (cell === 'FREE') {
            return (
              <button
                aria-label="Espaço livre, sempre marcado"
                aria-pressed="true"
                className="bingo-card-cell bingo-card-cell--free"
                disabled
                key={`${rowIndex}-${columnIndex}`}
                type="button"
              >
                FREE
                <span aria-hidden="true">✓</span>
              </button>
            );
          }

          const marked = markedNumbers.includes(cell);
          return (
            <button
              aria-label={`${columnLabels[columnIndex]} ${cell}${marked ? ', marcado' : ''}`}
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
