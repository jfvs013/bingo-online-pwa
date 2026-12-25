import type { LobbyRoom } from '../lobby/lobbyService';
import type { RoomConnectionStatus } from './roomStore';
import { InvitePanel } from '../lobby/InvitePanel';
import { PlayerList } from './PlayerList';

interface LobbyProps {
  room: LobbyRoom;
  currentUserId: string;
  onlineUserIds: string[];
  connectionStatus: RoomConnectionStatus;
  onLeave: () => void;
}

const connectionLabel: Record<RoomConnectionStatus, string> = {
  disconnected: 'Desconectado',
  connecting: 'Conectando…',
  connected: 'Online',
  reconnecting: 'Reconectando…',
};

export function Lobby({
  room,
  currentUserId,
  onlineUserIds,
  connectionStatus,
  onLeave,
}: LobbyProps) {
  const isHost = room.host_id === currentUserId;

  return (
    <section className="status-card room-card" aria-labelledby="room-title">
      <p className="eyebrow">{isHost ? 'Lobby do host' : 'Lobby da sala'}</p>
      <h1 id="room-title">Sala {room.code}</h1>
      <div className="room-summary">
        <span>Bingo {room.mode}</span>
        <span>
          {room.players.length} / {room.max_players} jogadores
        </span>
      </div>
      <p className="room-connection" role="status" aria-live="polite">
        Realtime: {connectionLabel[connectionStatus]}
      </p>
      <div className="room-columns">
        <PlayerList
          hostId={room.host_id}
          onlineUserIds={onlineUserIds}
          players={room.players}
        />
        {isHost && <InvitePanel code={room.code} />}
      </div>
      <button className="text-button profile-signout" onClick={onLeave} type="button">
        Sair do lobby
      </button>
    </section>
  );
}
