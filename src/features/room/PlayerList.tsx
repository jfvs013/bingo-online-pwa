import type { LobbyPlayer } from '../lobby/lobbyService';

interface PlayerListProps {
  players: LobbyPlayer[];
  onlineUserIds: string[];
  hostId: string;
}

export function PlayerList({
  players,
  onlineUserIds,
  hostId,
}: PlayerListProps) {
  const onlineSet = new Set(onlineUserIds);

  return (
    <section className="player-list-panel" aria-labelledby="player-list-title">
      <h2 id="player-list-title">Jogadores ({players.length})</h2>
      <ul className="player-list">
        {players.map((player) => {
          const online = onlineSet.has(player.user_id);
          const isHost = player.user_id === hostId;
          return (
            <li className="player-list-item" key={player.user_id}>
              {player.avatar_url ? (
                <img
                  className="player-avatar"
                  src={player.avatar_url}
                  alt=""
                />
              ) : (
                <span className="player-avatar player-avatar-placeholder" aria-hidden="true">
                  {player.nickname.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="player-name">
                {player.nickname}
                {isHost && <span className="host-label">Host</span>}
              </span>
              <span
                className={`player-presence ${online ? 'is-online' : ''}`}
                aria-label={online ? 'Online' : 'Offline'}
                title={online ? 'Online' : 'Offline'}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
