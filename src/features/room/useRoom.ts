import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ROOM_STATUSES, type RoomStatus } from '../../types/domain';
import { audio } from '../../lib/audio';
import { cancelPendingSpeech, speakStone } from '../../lib/tts';
import { shouldSpeakStone } from '../../lib/tts/lag';
import type { PresenceState, StoneDrawnEvent } from '../../types/realtime';
import { classifyStoneEvent, decodeStoneDrawnEvent } from '../globe/lib/stoneSync';
import { getRoomSyncData } from '../globe/drawService';
import { getLobbyRoom, joinRoomByCode } from '../lobby/lobbyService';
import { useRoomStore } from './roomStore';
import { useRoomChannel } from './useRoomChannel';

function isRoomStatus(value: unknown): value is RoomStatus {
  return (
    typeof value === 'string' &&
    ROOM_STATUSES.some((status) => status === value)
  );
}

function decodeRoomStatus(payload: unknown): RoomStatus | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const status = (payload as Record<string, unknown>).status;
  return isRoomStatus(status) ? status : null;
}

export function useRoom(code: string, userId: string) {
  const queryClient = useQueryClient();
  const [onlineAt] = useState(() => new Date().toISOString());
  const setSnapshot = useRoomStore((state) => state.setSnapshot);
  const resetDrawState = useRoomStore((state) => state.resetDrawState);
  const setRoundStatus = useRoomStore((state) => state.setRoundStatus);
  const setSoundError = useRoomStore((state) => state.setSoundError);

  const roomQuery = useQuery({
    queryKey: ['room-lobby', code, userId],
    queryFn: async () => {
      const joinedRoom = await joinRoomByCode(code);
      return getLobbyRoom(joinedRoom.room_id);
    },
    enabled: Boolean(code && userId),
  });
  const roomId = roomQuery.data?.id ?? null;
  const snapshotQuery = useQuery({
    queryKey: ['room-snapshot', roomId, userId],
    queryFn: () => {
      if (!roomId) throw new Error('A sala não está disponível.');
      return getRoomSyncData(roomId);
    },
    enabled: Boolean(roomId),
  });
  const snapshotData = snapshotQuery.data;
  const refetchSnapshot = snapshotQuery.refetch;

  useEffect(() => {
    cancelPendingSpeech();
    resetDrawState();
  }, [resetDrawState, roomId]);

  useEffect(() => {
    if (snapshotData) {
      if (
        useRoomStore.getState().currentRoundId !== null &&
        useRoomStore.getState().currentRoundId !== snapshotData.snapshot.round.id
      ) {
        cancelPendingSpeech();
      }
      setSnapshot(
        snapshotData.snapshot,
        snapshotData.serverOffsetMs,
      );
    }
  }, [setSnapshot, snapshotData]);

  const currentPlayer = roomQuery.data?.players.find(
    (player) => player.user_id === userId,
  );
  const presenceUserId = currentPlayer?.user_id;
  const presenceRole = currentPlayer?.role;
  const presenceNickname = currentPlayer?.nickname;
  const presenceAvatarUrl = currentPlayer?.avatar_url ?? null;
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

  const refreshRoom = roomQuery.refetch;
  const refreshMembers = useCallback(() => {
    void refreshRoom();
  }, [refreshRoom]);
  const refreshSnapshot = useCallback(async () => {
    await refetchSnapshot();
  }, [refetchSnapshot]);

  const applyStone = useCallback(
    (event: StoneDrawnEvent) => {
      const roomSnapshot = snapshotData?.snapshot;
      const drawState = useRoomStore.getState();
      const action = classifyStoneEvent(
        event,
        drawState.currentRoundId,
        drawState.totalDrawn,
      );

      if (action === 'ignore') return;
      if (action === 'refresh' || !roomSnapshot) {
        void refetchSnapshot();
        return;
      }

      drawState.applyStone(event, roomSnapshot.room.history_count);
      if (roomSnapshot.room.auto_mark) {
        void queryClient.invalidateQueries({
          queryKey: ['my-card', userId, event.round_id],
        });
      }
      const updatedState = useRoomStore.getState();
      const shouldSpeak =
        !updatedState.isMuted &&
        shouldSpeakStone(
          event.drawn_at_server_ms,
          updatedState.serverOffsetMs,
          roomSnapshot.room.min_delay_sec,
        );
      if (!shouldSpeak) {
        cancelPendingSpeech();
        return;
      }

      void speakStone(
        event.number,
        roomSnapshot.room.mode,
        updatedState.volume,
      ).catch(() => {
        audio.beep();
        setSoundError('A locução falhou; foi usado o bipe como alternativa.');
      });
    },
    [queryClient, refetchSnapshot, setSoundError, snapshotData, userId],
  );

  const onStonePayload = useCallback(
    (payload: unknown) => {
      const event = decodeStoneDrawnEvent(payload);
      if (event) applyStone(event);
    },
    [applyStone],
  );
  const onStatusPayload = useCallback(
    (payload: unknown) => {
      const status = decodeRoomStatus(payload);
      if (!status) return;
      setRoundStatus(status);
      void refetchSnapshot();
    },
    [refetchSnapshot, setRoundStatus],
  );
  const handlers = useMemo(
    () => ({
      onStoneDrawn: onStonePayload,
      onRoomStatusChanged: onStatusPayload,
      onSubscribed: () => {
        void refetchSnapshot();
      },
    }),
    [onStatusPayload, onStonePayload, refetchSnapshot],
  );

  useRoomChannel(roomId, presence, refreshMembers, handlers);

  return {
    roomQuery,
    snapshot: snapshotData?.snapshot ?? null,
    snapshotError: snapshotQuery.error,
    snapshotLoading: snapshotQuery.isPending,
    refreshSnapshot,
    applyStone,
  };
}
