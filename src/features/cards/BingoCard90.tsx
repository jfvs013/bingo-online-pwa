import type { CardGrid } from '../../types/domain';
import { useEffect, useRef, useState } from 'react';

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
  const gridRef = useRef<HTMLDivElement>(null);
  const [cellWidth, setCellWidth] = useState<number | null>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const measureCell = () => {
      const gap = Number.parseFloat(window.getComputedStyle(grid).columnGap) || 0;
      setCellWidth(
        Math.round((grid.getBoundingClientRect().width - gap * 8) / 9),
      );
    };
    measureCell();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measureCell);
    observer?.observe(grid);
    window.addEventListener('resize', measureCell);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measureCell);
    };
  }, []);

  return (
    <div className="bingo-card-90-wrap">
      <div
        aria-label="Cartela de Bingo 90"
        className="bingo-card-grid bingo-card-grid--90"
        ref={gridRef}
        role="group"
      >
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
      <p className="card-grid-summary">
        Largura de cada casa: {cellWidth === null ? 'calculando…' : `${cellWidth} px`}.
        Cada casa mantém pelo menos 44 px de altura.
      </p>
    </div>
  );
}
