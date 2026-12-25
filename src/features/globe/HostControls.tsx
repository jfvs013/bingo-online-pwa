import { useState } from 'react';
import type { RoomStatus } from '../../types/domain';
import type { StoneDrawnEvent } from '../../types/realtime';
import { getDrawErrorMessage, setRoomStatus } from './drawService';
import { useAutoDraw } from './useAutoDraw';
import { useDraw } from './useDraw';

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

export function HostControls({
  roomId,
  roundId,
  status,
  mode,
  drawMode,
  autoIntervalSec,
  onStoneDrawn,
  onRefreshSnapshot,
}: HostControlsProps) {
  const draw = useDraw(roomId, roundId, onStoneDrawn);
  const autoError = useAutoDraw(
    drawMode === 'auto' && status === 'playing',
    autoIntervalSec,
    draw.drawAsync,
  );
  const [statusError, setStatusError] = useState<unknown>(null);
  const [isChangingStatus, setIsChangingStatus] = useState(false);

  const changeStatus = async (nextStatus: RoomStatus) => {
    setStatusError(null);
    setIsChangingStatus(true);
    try {
      await setRoomStatus(roomId, nextStatus);
      await onRefreshSnapshot();
    } catch (error) {
      setStatusError(error);
    } finally {
      setIsChangingStatus(false);
    }
  };

  const activeError = statusError ?? autoError ?? draw.error;
  const isTooSoon = isDrawTooSoon(activeError);

  return (
    <section className="status-card host-controls" aria-labelledby="host-controls-title">
      <p className="eyebrow">Controles exclusivos</p>
      <h2 id="host-controls-title">Host</h2>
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
        {status === 'finished' && (
          <p className="helper-copy">Rodada encerrada.</p>
        )}
      </div>

      {status === 'playing' && drawMode === 'manual' && (
        <button
          className="action-button draw-button"
          disabled={draw.isDrawing}
          onClick={draw.requestDraw}
          type="button"
        >
          {draw.isDrawing ? 'Sorteando…' : `Sortear próxima pedra (${mode})`}
        </button>
      )}
      {status === 'playing' && drawMode === 'auto' && (
        <p className="helper-copy" role="status">
          Sorteio automático: próxima pedra em até {autoIntervalSec} segundos.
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
}
