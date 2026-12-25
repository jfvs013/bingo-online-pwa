import { useRoom } from './useRoom';
import { useRoomStore } from './roomStore';
import { Lobby } from './Lobby';
import { getRoomErrorMessage } from '../lobby/lobbyService';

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

  return (
    <Lobby
      connectionStatus={connectionStatus}
      currentUserId={userId}
      onLeave={() => onNavigate('/')}
      onlineUserIds={onlineUserIds}
      room={roomQuery.data}
    />
  );
}
