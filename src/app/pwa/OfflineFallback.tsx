interface OfflineFallbackProps {
  onNavigate: (path: string) => void;
}

export function OfflineFallback({ onNavigate }: OfflineFallbackProps) {
  return (
    <main className="page-shell">
      <section className="status-card" aria-labelledby="offline-room-title">
        <p className="eyebrow">Bingo Online</p>
        <h1 id="offline-room-title">Sem conexão com a sala</h1>
        <p>
          Esta sala precisa se conectar ao servidor para mostrar a rodada
          atualizada. Suas marcações pendentes permanecem salvas neste aparelho.
        </p>
        <button
          className="action-button"
          onClick={() => window.location.reload()}
          type="button"
        >
          Tentar novamente
        </button>
        <button
          className="text-button"
          onClick={() => onNavigate('/')}
          type="button"
        >
          Voltar ao início
        </button>
      </section>
    </main>
  );
}
