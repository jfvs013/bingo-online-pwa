import { memo, useMemo } from 'react';
import type { CardGrid } from '../../types/domain';

interface BingoCard75Props {
  grid: Extract<CardGrid, { mode: '75' }>;
  markedNumbers: number[];
  readOnly: boolean;
  onToggle: (number: number) => void;
}

const columnLabels = ['B', 'I', 'N', 'G', 'O'];

interface BingoCell75Props {
  number: number;
  columnLabel: string;
  marked: boolean;
  readOnly: boolean;
  onToggle: (number: number) => void;
}

const BingoCell75 = memo(function BingoCell75({
  number,
  columnLabel,
  marked,
  readOnly,
  onToggle,
}: BingoCell75Props) {
  return (
    <button
      aria-label={`${columnLabel} ${number}${marked ? ', marcado' : ''}`}
      aria-pressed={marked}
      className={`bingo-card-cell${marked ? ' bingo-card-cell--marked' : ''}`}
      disabled={readOnly}
      onClick={() => onToggle(number)}
      role="gridcell"
      type="button"
    >
      {number}
      {marked && <span aria-hidden="true">✓</span>}
    </button>
  );
});

export const BingoCard75 = memo(function BingoCard75({
  grid,
  markedNumbers,
  readOnly,
  onToggle,
}: BingoCard75Props) {
  const markedSet = useMemo(() => new Set(markedNumbers), [markedNumbers]);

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

          return (
            <BingoCell75
              columnLabel={columnLabels[columnIndex] ?? ''}
              key={`${rowIndex}-${columnIndex}`}
              marked={markedSet.has(cell)}
              number={cell}
              onToggle={onToggle}
              readOnly={readOnly}
            />
          );
        }),
      )}
    </div>
  );
});
