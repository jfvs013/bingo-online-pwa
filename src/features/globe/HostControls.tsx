import { memo, useState } from 'react';
import type { RoomStatus } from '../../types/domain';
import type { StoneDrawnEvent } from '../../types/realtime';
import { getDrawErrorMessage, resetRound, setRoomStatus } from './drawService';
import { useAutoDraw } from './useAutoDraw';
import { useDraw } from './useDraw';
import { useRoomStore } from '../room/roomStore';
import { useConnectionStatus } from '../../lib/network/useConnectionStatus';
import { mapError } from '../../lib/errors/mapError';
import { reportConnectionFailure } from '../../lib/network/connectionStore';

interface HostControlsProps {
  roomId: string;
  roundId: string;
  status: RoomStatus;
  mode: '75' | '90';
  drawMode: 'manual' | 'auto';
  autoIntervalSec: number;
  onStoneDrawn: (event: StoneDrawnEvent) => void;
  onRefreshSnapshot: () => Promise<void>;
}

function isDrawTooSoon(error: unknown): boolean {
  return error instanceof Error && error.message.toLowerCase().includes('draw_too_soon');
}

export const HostControls = memo(function HostControls({
  roomId,
  roundId,
  status,
  mode,
  drawMode,
  autoIntervalSec,
  onStoneDrawn,
  onRefreshSnapshot,
}: HostControlsProps) {
  const draw = useDraw(roomId, roundId, onStoneDrawn, () => {
    void onRefreshSnapshot().catch(reportConnectionFailure);
  });
  const [activeDrawMode, setActiveDrawMode] = useState(drawMode);
  const pendingBingoChecks = useRoomStore(
    (state) => state.pendingBingoChecks.length > 0,
  );
  const connectionStatus = useConnectionStatus();
  const isOnline = connectionStatus === 'online';
  const [statusError, setStatusError] = useState<unknown>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [resetError, setResetError] = useState<unknown>(null);
  const autoError = useAutoDraw(
    activeDrawMode === 'auto' &&
      status === 'playing' &&
      isOnline &&
      !isChangingStatus &&
      !pendingBingoChecks,
    autoIntervalSec,
    draw.drawAsync,
  );

  const changeStatus = async (nextStatus: RoomStatus) => {
    setStatusError(null);
    setIsChangingStatus(true);
    try {
      await setRoomStatus(roomId, nextStatus);
      await onRefreshSnapshot();
    } catch (error) {
      setStatusError(error);
      if (mapError(error).tipo === 'timeout') {
        await onRefreshSnapshot().catch(reportConnectionFailure);
      }
    } finally {
      setIsChangingStatus(false);
    }
  };

  const startNewRound = async () => {
    if (
      !window.confirm(
        'Iniciar uma nova rodada? O histórico e as cartelas desta rodada serão encerrados.',
      )
    ) {
      return;
    }

    setResetError(null);
    setIsChangingStatus(true);
    try {
      await resetRound(roomId);
      await onRefreshSnapshot();
    } catch (error) {
      setResetError(error);
      if (mapError(error).tipo === 'timeout') {
        await onRefreshSnapshot().catch(reportConnectionFailure);
      }
    } finally {
      setIsChangingStatus(false);
    }
  };

  const activeError = statusError ?? resetError ?? autoError ?? draw.error;
  const isTooSoon = isDrawTooSoon(activeError);

  return (
    <section className="status-card host-controls" aria-labelledby="host-controls-title">
      <p className="eyebrow">Controles exclusivos</p>
      <h2 id="host-controls-title">Host</h2>
      <div className="draw-mode-controls" aria-label="Modo de sorteio">
        <span>Modo:</span>
        <button
          aria-pressed={activeDrawMode === 'manual'}
          className="secondary-button"
          onClick={() => setActiveDrawMode('manual')}
          type="button"
        >
          Manual
        </button>
        <button
          aria-pressed={activeDrawMode === 'auto'}
          className="secondary-button"
          onClick={() => setActiveDrawMode('auto')}
          type="button"
        >
          Automático
        </button>
      </div>
      <div className="host-control-actions">
        {status === 'lobby' && (
          <button
            className="action-button"
            disabled={isChangingStatus}
            onClick={() => void changeStatus('playing')}
            type="button"
          >
            Iniciar rodada
          </button>
        )}
        {status === 'playing' && (
          <>
            <button
              className="secondary-button"
              disabled={isChangingStatus}
              onClick={() => void changeStatus('paused')}
              type="button"
            >
              Pausar
            </button>
            <button
              className="text-button finish-round-button"
              disabled={isChangingStatus}
              onClick={() => void changeStatus('finished')}
              type="button"
            >
              Encerrar rodada
            </button>
          </>
        )}
        {status === 'paused' && (
          <>
            <button
              className="action-button"
              disabled={isChangingStatus}
              onClick={() => void changeStatus('playing')}
              type="button"
            >
              Retomar
            </button>
            <button
              className="text-button finish-round-button"
              disabled={isChangingStatus}
              onClick={() => void changeStatus('finished')}
              type="button"
            >
              Encerrar rodada
            </button>
          </>
        )}
        {status !== 'lobby' && (
          <button
            className="action-button"
            disabled={isChangingStatus}
            onClick={() => void startNewRound()}
            type="button"
          >
            {isChangingStatus ? 'Criando rodada…' : 'Nova rodada'}
          </button>
        )}
      </div>

      {status === 'playing' && activeDrawMode === 'manual' && (
        <button
          className="action-button draw-button"
          disabled={
            !isOnline ||
            draw.isDrawing ||
            isChangingStatus ||
            pendingBingoChecks
          }
          onClick={draw.requestDraw}
          type="button"
        >
          {pendingBingoChecks
            ? 'Aguardando conferência…'
            : draw.isDrawing
              ? 'Sorteando…'
              : `Sortear próxima pedra (${mode})`}
        </button>
      )}
      {status === 'playing' && activeDrawMode === 'auto' && (
        <p className="helper-copy" role="status">
          {!isOnline
            ? 'Sorteio automático pausado até a conexão e a sincronização voltarem.'
            : pendingBingoChecks
            ? 'Sorteio automático pausado durante a conferência.'
            : `Sorteio automático: próxima pedra em até ${autoIntervalSec} segundos.`}
        </p>
      )}
      {activeError && (
        <p
          className={`form-message${isTooSoon ? ' form-message--pending' : ' form-message--error'}`}
          role={isTooSoon ? 'status' : 'alert'}
        >
          {getDrawErrorMessage(activeError)}
        </p>
      )}
    </section>
  );
});
