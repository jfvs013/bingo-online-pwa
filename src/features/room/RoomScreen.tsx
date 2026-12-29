import { lazy, memo, Suspense, useCallback } from 'react';
import { useRoom } from './useRoom';
import { useRoomStore } from './roomStore';
import { Lobby } from './Lobby';
import { getRoomErrorMessage } from '../lobby/lobbyService';
import { ConnectionBadge } from '../../app/ConnectionBadge';
import { PreferencesPanel } from '../../app/preferences/PreferencesPanel';
import { usePreferencesStore } from '../../app/preferences/preferencesStore';
import { useWakeLock } from '../../lib/wakeLock/useWakeLock';

const CardPanel = lazy(() =>
  import('../cards/CardPanel').then((module) => ({
    default: module.CardPanel,
  })),
);
const BingoOverlay = lazy(() =>
  import('./BingoOverlay').then((module) => ({
    default: module.BingoOverlay,
  })),
);
const FullBoard = lazy(() =>
  import('../globe/FullBoard').then((module) => ({
    default: module.FullBoard,
  })),
);
const Globe = lazy(() =>
  import('../globe/Globe').then((module) => ({
    default: module.Globe,
  })),
);
const HostControls = lazy(() =>
  import('../globe/HostControls').then((module) => ({
    default: module.HostControls,
  })),
);
const StoneHistory = lazy(() =>
  import('../globe/StoneHistory').then((module) => ({
    default: module.StoneHistory,
  })),
);
const MemoizedLobby = memo(Lobby);

interface RoomScreenProps {
  code: string;
  userId: string;
  onNavigate: (path: string, replace?: boolean) => void;
}

export function RoomScreen({
  code,
  userId,
  onNavigate,
}: RoomScreenProps) {
  const {
    roomQuery,
    snapshot,
    snapshotError,
    refreshSnapshot,
    applyStone,
  } = useRoom(code, userId);
  const keepScreenAwake = usePreferencesStore(
    (state) => state.keepScreenAwake,
  );
  const wakeLockStatus = useWakeLock(
    keepScreenAwake,
    Boolean(roomQuery.data),
  );
  const leaveRoom = useCallback(() => onNavigate('/'), [onNavigate]);
  const onlineUserIds = useRoomStore((state) => state.onlineUserIds);
  const currentNumber = useRoomStore((state) => state.currentNumber);
  const totalDrawn = useRoomStore((state) => state.totalDrawn);
  const recentNumbers = useRoomStore((state) => state.recentNumbers);
  const drawnNumbers = useRoomStore((state) => state.drawnNumbers);

  if (roomQuery.isPending) {
    return <p role="status">Entrando na sala…</p>;
  }

  if (roomQuery.isError || !roomQuery.data) {
    return (
      <section className="status-card room-card" aria-labelledby="room-error-title">
        <p className="eyebrow">Bingo Online</p>
        <h1 id="room-error-title">Não foi possível abrir a sala</h1>
        <p className="form-message form-message--error" role="alert">
          {getRoomErrorMessage(roomQuery.error, 'join')}
        </p>
        <button
          className="action-button"
          onClick={() => void roomQuery.refetch()}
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
    );
  }

  const room = roomQuery.data;
  const currentPlayer = room.players.find((player) => player.user_id === userId);
  const isHost = room.host_id === userId;
  const roundId = snapshot?.round.id ?? room.currentRound.id;
  const roundNumber = snapshot?.round.round_number ?? room.currentRound.round_number;
  const roundStatus = snapshot?.round.status ?? room.currentRound.status;
  const mode = snapshot?.room.mode ?? room.mode;
  return (
    <div className="room-screen-content">
      <ConnectionBadge />
      <details className="preferences-panel">
        <summary>Preferências</summary>
        <PreferencesPanel />
      </details>
      {keepScreenAwake && (
        <p className="helper-copy wake-lock-hint" role="status">
          {wakeLockStatus === 'active'
            ? 'A tela está ativa enquanto você está nesta sala.'
            : wakeLockStatus === 'unsupported'
              ? 'Este navegador não oferece tela ativa. Ajuste o bloqueio automático do aparelho para manter a sala visível.'
              : wakeLockStatus === 'error'
                ? 'Não foi possível manter a tela ativa. Ajuste o bloqueio automático do aparelho.'
                : 'A tela pode ser suspensa quando o aparelho entra em economia de bateria.'}
        </p>
      )}
      <Suspense fallback={null}>
        <BingoOverlay />
      </Suspense>
      {snapshotError && (
        <section className="status-card snapshot-error" role="alert">
          <p>Não foi possível sincronizar a rodada.</p>
          <button
            className="secondary-button"
            onClick={() => void refreshSnapshot()}
            type="button"
          >
            Tentar sincronizar novamente
          </button>
        </section>
      )}
      <div className="room-game-layout">
        <div className="room-game-column">
          <Suspense
            fallback={
              <section className="status-card globe-panel" role="status">
                <h2>Sorteio</h2>
                <p>
                  {currentNumber === null
                    ? 'Aguardando a primeira pedra.'
                    : `Pedra atual: ${currentNumber}`}
                </p>
              </section>
            }
          >
            <Globe
              mode={mode}
              number={currentNumber}
              roundId={roundId}
              totalDrawn={totalDrawn}
            />
          </Suspense>
          <Suspense fallback={<p role="status">Carregando histórico…</p>}>
            <StoneHistory mode={mode} numbers={recentNumbers} />
          </Suspense>
          {isHost && drawnNumbers !== null && (
            <Suspense fallback={<p role="status">Carregando grade…</p>}>
              <FullBoard drawnNumbers={drawnNumbers} mode={mode} />
            </Suspense>
          )}
        </div>
        <Suspense
          fallback={
            <section className="status-card card-panel" role="status">
              <p>Carregando sua cartela…</p>
            </section>
          }
        >
          <CardPanel
            autoMark={snapshot?.room.auto_mark ?? room.auto_mark}
            key={`${userId}:${roundId}`}
            roundId={roundId}
            roundNumber={roundNumber}
            roundStatus={roundStatus}
            userId={userId}
            nickname={currentPlayer?.nickname ?? 'Jogador'}
            winRules={room.win_rules}
          />
        </Suspense>
      </div>
      {isHost && snapshot && (
        <Suspense fallback={<p role="status">Carregando controles do host…</p>}>
          <HostControls
            autoIntervalSec={snapshot.room.auto_interval_sec}
            drawMode={snapshot.room.draw_mode}
            mode={snapshot.room.mode}
            onRefreshSnapshot={refreshSnapshot}
            onStoneDrawn={applyStone}
            roomId={room.id}
            roundId={snapshot.round.id}
            status={snapshot.round.status}
          />
        </Suspense>
      )}
      <MemoizedLobby
        currentUserId={userId}
        onLeave={leaveRoom}
        onlineUserIds={onlineUserIds}
        room={room}
      />
    </div>
  );
}
