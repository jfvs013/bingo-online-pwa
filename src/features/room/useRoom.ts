import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { PresenceState } from '../../types/realtime';
import { getLobbyRoom, joinRoomByCode } from '../lobby/lobbyService';
import { useRoomChannel } from './useRoomChannel';

export function useRoom(code: string, userId: string) {
  const query = useQuery({
    queryKey: ['room-lobby', code, userId],
    queryFn: async () => {
      const joinedRoom = await joinRoomByCode(code);
      return getLobbyRoom(joinedRoom.room_id);
    },
    enabled: Boolean(code && userId),
  });

  const currentPlayer = query.data?.players.find(
    (player) => player.user_id === userId,
  );
  const presenceUserId = currentPlayer?.user_id;
  const presenceRole = currentPlayer?.role;
  const presenceNickname = currentPlayer?.nickname;
  const presenceAvatarUrl = currentPlayer?.avatar_url ?? null;
  const [onlineAt] = useState(() => new Date().toISOString());
  const presence = useMemo<PresenceState | null>(() => {
    if (!presenceUserId || !presenceRole || !presenceNickname) return null;
    return {
      user_id: presenceUserId,
      role: presenceRole,
      nickname: presenceNickname,
      avatar_url: presenceAvatarUrl,
      online_at: onlineAt,
    };
  }, [
    onlineAt,
    presenceAvatarUrl,
    presenceNickname,
    presenceRole,
    presenceUserId,
  ]);
  const refetchRoom = query.refetch;
  const refreshMembers = useCallback(() => {
    void refetchRoom();
  }, [refetchRoom]);

  useRoomChannel(query.data?.id ?? null, presence, refreshMembers);

  return query;
}
