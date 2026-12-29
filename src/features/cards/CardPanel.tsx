import { memo } from 'react';
import type { RoundStatus, WinRules } from '../../types/domain';
import { getCardErrorMessage } from './cardsService';
import { BingoCard75 } from './BingoCard75';
import { BingoCard90 } from './BingoCard90';
import { ClaimButton } from './ClaimButton';
import { useMyCard } from './useMyCard';
import { useRoomStore } from '../room/roomStore';

interface CardPanelProps {
  roundId: string;
  userId: string;
  roundNumber: number;
  roundStatus: RoundStatus;
  autoMark: boolean;
  nickname: string;
  winRules: WinRules;
}

function CurrentStone() {
  const currentNumber = useRoomStore((state) => state.currentNumber);

  if (currentNumber === null) return null;

  return (
    <p className="card-current-stone">
      Pedra atual: <strong>{currentNumber}</strong>
    </p>
  );
}

export const CardPanel = memo(function CardPanel({
  roundId,
  userId,
  roundNumber,
  roundStatus,
  autoMark,
  nickname,
  winRules,
}: CardPanelProps) {
  const cardState = useMyCard(
    roundId,
    userId,
    autoMark,
    roundNumber > 1 && roundStatus !== 'finished',
    roundStatus,
  );

  if (cardState.isLoading) {
    return (
      <section className="status-card card-panel" aria-live="polite">
        <p>Carregando sua cartela…</p>
      </section>
    );
  }

  if (cardState.cardError) {
    return (
      <section className="status-card card-panel" aria-labelledby="card-error-title">
        <h2 id="card-error-title">Não foi possível carregar sua cartela</h2>
        <p className="form-message form-message--error" role="alert">
          {getCardErrorMessage(cardState.cardError)}
        </p>
        <button
          className="secondary-button"
          onClick={() => void cardState.refetch()}
          type="button"
        >
          Tentar novamente
        </button>
      </section>
    );
  }

  if (!cardState.card) {
    return (
      <section className="status-card card-panel" aria-labelledby="card-title">
        <p className="eyebrow">Rodada {roundNumber}</p>
        <h2 id="card-title">Sua cartela</h2>
        <CurrentStone />
        <p className="helper-copy">
          {roundStatus === 'finished'
            ? 'A rodada terminou e não há uma cartela para exibir.'
            : 'Sua cartela é criada com segurança no servidor e fica vinculada a esta rodada.'}
        </p>
        {Boolean(cardState.generateError) && (
          <p className="form-message form-message--error" role="alert">
            {getCardErrorMessage(cardState.generateError)}
          </p>
        )}
        {roundStatus !== 'finished' && (
          <button
            className="action-button"
            disabled={cardState.isGenerating}
            onClick={cardState.generate}
            type="button"
          >
            {cardState.isGenerating ? 'Gerando cartela…' : 'Gerar minha cartela'}
          </button>
        )}
      </section>
    );
  }

  const card = cardState.card;
  const grid = card.grid;
  const readOnly = autoMark || roundStatus === 'finished';

  return (
    <section className="status-card card-panel" aria-labelledby="card-title">
      <div className="card-panel-heading">
        <div>
          <p className="eyebrow">Rodada {roundNumber}</p>
          <h2 id="card-title">Sua cartela</h2>
        </div>
        <span className="card-mark-count">
          {card.marked_numbers.length} / {grid.mode === '75' ? 24 : 15} marcados
        </span>
      </div>
      <CurrentStone />
      {autoMark && (
        <p className="helper-copy">
          Marcação automática ativa: sua cartela é somente leitura.
        </p>
      )}
      {!autoMark && roundStatus === 'finished' && (
        <p className="helper-copy">Rodada encerrada: as marcações são somente leitura.</p>
      )}
      {grid.mode === '75' ? (
        <BingoCard75
          grid={grid}
          markedNumbers={card.marked_numbers}
          onToggle={cardState.toggleNumber}
          readOnly={readOnly}
        />
      ) : (
        <BingoCard90
          grid={grid}
          markedNumbers={card.marked_numbers}
          onToggle={cardState.toggleNumber}
          readOnly={readOnly}
        />
      )}
      <div className="claim-actions" aria-label="Conferir BINGO">
        <ClaimButton
          card={card}
          mode="line"
          nickname={nickname}
          roundId={roundId}
          roundStatus={roundStatus}
          userId={userId}
          winRules={winRules}
        />
        <ClaimButton
          card={card}
          mode="full_card"
          nickname={nickname}
          roundId={roundId}
          roundStatus={roundStatus}
          userId={userId}
          winRules={winRules}
        />
      </div>
      {cardState.hasPendingSync && (
        <p className="form-message form-message--pending" role="status">
          Marcações pendentes; serão reenviadas quando a conexão voltar.
        </p>
      )}
      {cardState.storageWarning && (
        <p className="helper-copy" role="status">
          O navegador não permite armazenamento local; as marcações offline não
          sobreviverão ao fechamento desta página.
        </p>
      )}
      {cardState.markError && (
        <p className="form-message form-message--error" role="alert">
          {cardState.markError}
        </p>
      )}
    </section>
  );
});
