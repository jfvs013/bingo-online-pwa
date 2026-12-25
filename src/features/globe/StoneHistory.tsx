interface StoneHistoryProps {
  numbers: number[];
  mode: '75' | '90';
}

function getLetter(number: number): string | null {
  if (number > 75) return null;
  if (number <= 15) return 'B';
  if (number <= 30) return 'I';
  if (number <= 45) return 'N';
  if (number <= 60) return 'G';
  return 'O';
}

export function StoneHistory({ numbers, mode }: StoneHistoryProps) {
  return (
    <section className="status-card stone-history" aria-labelledby="stone-history-title">
      <h2 id="stone-history-title">Últimas pedras</h2>
      {numbers.length > 0 ? (
        <ol className="stone-history-list">
          {numbers.map((number, index) => (
            <li
              aria-current={index === 0 ? 'true' : undefined}
              className={index === 0 ? 'stone-history-item is-current' : 'stone-history-item'}
              key={`${number}-${index}`}
            >
              {mode === '75' && <span>{getLetter(number)} </span>}
              {number}
            </li>
          ))}
        </ol>
      ) : (
        <p className="helper-copy">As pedras sorteadas aparecerão aqui.</p>
      )}
    </section>
  );
}
