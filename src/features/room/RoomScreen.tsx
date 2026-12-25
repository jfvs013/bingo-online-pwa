import { useRoom } from './useRoom';
import { useRoomStore } from './roomStore';
import { Lobby } from './Lobby';
import { getRoomErrorMessage } from '../lobby/lobbyService';
import { CardPanel } from '../cards/CardPanel';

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
  const roomQuery = useRoom(code, userId);
  const onlineUserIds = useRoomStore((state) => state.onlineUserIds);
  const connectionStatus = useRoomStore((state) => state.connectionStatus);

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
  return (
    <div className="room-screen-content">
      <Lobby
        connectionStatus={connectionStatus}
        currentUserId={userId}
        onLeave={() => onNavigate('/')}
        onlineUserIds={onlineUserIds}
        room={room}
      />
      <CardPanel
        autoMark={room.auto_mark}
        key={`${userId}:${room.currentRound.id}`}
        roundId={room.currentRound.id}
        roundNumber={room.currentRound.round_number}
        roundStatus={room.currentRound.status}
        userId={userId}
      />
    </div>
  );
}
