interface FullBoardProps {
  mode: '75' | '90';
  drawnNumbers: number[];
}

export function FullBoard({ mode, drawnNumbers }: FullBoardProps) {
  const limit = mode === '75' ? 75 : 90;
  const drawn = new Set(drawnNumbers);

  return (
    <section className="status-card full-board" aria-labelledby="full-board-title">
      <h2 id="full-board-title">Grade completa do host</h2>
      <div
        aria-label={`Números de 1 a ${limit}; destaque indica pedra sorteada`}
        className={`full-board-grid full-board-grid--${mode}`}
        role="group"
      >
        {Array.from({ length: limit }, (_, index) => {
          const number = index + 1;
          const isDrawn = drawn.has(number);
          return (
            <span
              aria-label={`${number}${isDrawn ? ', sorteado' : ''}`}
              className={`full-board-number${isDrawn ? ' is-drawn' : ''}`}
              key={number}
            >
              {number}
            </span>
          );
        })}
      </div>
    </section>
  );
}
