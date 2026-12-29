import type { LobbyRoom } from '../lobby/lobbyService';
import { InvitePanel } from '../lobby/InvitePanel';
import { PlayerList } from './PlayerList';

interface LobbyProps {
  room: LobbyRoom;
  currentUserId: string;
  onlineUserIds: string[];
  onLeave: () => void;
}

export function Lobby({
  room,
  currentUserId,
  onlineUserIds,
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
