import { useRoom } from './useRoom';
import { useRoomStore } from './roomStore';
import { Lobby } from './Lobby';
import { getRoomErrorMessage } from '../lobby/lobbyService';
import { CardPanel } from '../cards/CardPanel';
import { BingoOverlay } from './BingoOverlay';
import {
  FullBoard,
  Globe,
  HostControls,
  StoneHistory,
} from '../globe';
import { ConnectionBadge } from '../../app/ConnectionBadge';
import { PreferencesPanel } from '../../app/preferences/PreferencesPanel';
import { usePreferencesStore } from '../../app/preferences/preferencesStore';
import { useWakeLock } from '../../lib/wakeLock/useWakeLock';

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
      <BingoOverlay />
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
          <Globe
            mode={mode}
            number={currentNumber}
            roundId={roundId}
            totalDrawn={totalDrawn}
          />
          <StoneHistory mode={mode} numbers={recentNumbers} />
          {isHost && drawnNumbers !== null && (
            <FullBoard drawnNumbers={drawnNumbers} mode={mode} />
          )}
        </div>
        <CardPanel
          autoMark={snapshot?.room.auto_mark ?? room.auto_mark}
          key={`${userId}:${roundId}`}
          roundId={roundId}
          roundNumber={roundNumber}
          roundStatus={roundStatus}
          userId={userId}
          currentNumber={currentNumber}
          nickname={currentPlayer?.nickname ?? 'Jogador'}
          winRules={room.win_rules}
        />
      </div>
      {isHost && snapshot && (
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
      )}
      <Lobby
        currentUserId={userId}
        onLeave={() => onNavigate('/')}
        onlineUserIds={onlineUserIds}
        room={room}
      />
    </div>
  );
}
