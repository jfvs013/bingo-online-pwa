import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ROOM_STATUSES,
  type ClaimedMode,
  type RoomStatus,
} from '../../types/domain';
import { audio } from '../../lib/audio';
import { cancelPendingSpeech, speakStone } from '../../lib/tts';
import { shouldSpeakStone } from '../../lib/tts/lag';
import type {
  BingoCheckingEvent,
  BingoResultEvent,
  PresenceState,
  StoneDrawnEvent,
} from '../../types/realtime';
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

function isClaimedMode(value: unknown): value is ClaimedMode {
  return value === 'line' || value === 'full_card';
}

function decodeBingoChecking(payload: unknown): BingoCheckingEvent | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const event = payload as Record<string, unknown>;
  if (
    typeof event.claim_id !== 'string' ||
    typeof event.user_id !== 'string' ||
    typeof event.nickname !== 'string' ||
    typeof event.card_index !== 'number' ||
    !isClaimedMode(event.claimed_mode)
  ) {
    return null;
  }
  return {
    claim_id: event.claim_id,
    user_id: event.user_id,
    nickname: event.nickname,
    card_index: event.card_index,
    claimed_mode: event.claimed_mode,
  };
}

function decodeBingoResult(payload: unknown): BingoResultEvent | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const event = payload as Record<string, unknown>;
  if (
    typeof event.claim_id !== 'string' ||
    typeof event.user_id !== 'string' ||
    typeof event.card_index !== 'number' ||
    !isClaimedMode(event.claimed_mode) ||
    typeof event.valid !== 'boolean' ||
    (event.prize_id !== undefined &&
      event.prize_id !== null &&
      typeof event.prize_id !== 'string')
  ) {
    return null;
  }
  return {
    claim_id: event.claim_id,
    user_id: event.user_id,
    card_index: event.card_index,
    claimed_mode: event.claimed_mode,
    valid: event.valid,
    prize_id: event.prize_id as string | null | undefined,
  };
}

function playBingoFeedback(): void {
  const state = useRoomStore.getState();
  if (state.isMuted || !state.audioReady || !audio.isReady()) return;

  if (
    'speechSynthesis' in window &&
    (window.speechSynthesis.speaking || window.speechSynthesis.pending)
  ) {
    return;
  }
  audio.beep();
}

export function useRoom(code: string, userId: string) {
  const queryClient = useQueryClient();
  const [onlineAt] = useState(() => new Date().toISOString());
  const setSnapshot = useRoomStore((state) => state.setSnapshot);
  const resetDrawState = useRoomStore((state) => state.resetDrawState);
  const setRoundStatus = useRoomStore((state) => state.setRoundStatus);
  const setSoundError = useRoomStore((state) => state.setSoundError);
  const receiveBingoChecking = useRoomStore(
    (state) => state.receiveBingoChecking,
  );
  const receiveBingoResult = useRoomStore(
    (state) => state.receiveBingoResult,
  );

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
      void refreshRoom();
    },
    [refreshRoom, refetchSnapshot, setRoundStatus],
  );
  const onBingoCheckingPayload = useCallback(
    (payload: unknown) => {
      const event = decodeBingoChecking(payload);
      if (!event) return;
      receiveBingoChecking(event);
      playBingoFeedback();
    },
    [receiveBingoChecking],
  );
  const onBingoResultPayload = useCallback(
    (payload: unknown) => {
      const event = decodeBingoResult(payload);
      if (!event) return;
      receiveBingoResult(event);
      if (event.valid) playBingoFeedback();
    },
    [receiveBingoResult],
  );
  const handlers = useMemo(
    () => ({
      onBingoChecking: onBingoCheckingPayload,
      onBingoResult: onBingoResultPayload,
      onStoneDrawn: onStonePayload,
      onRoomStatusChanged: onStatusPayload,
      onSubscribed: () => {
        void refetchSnapshot();
      },
    }),
    [
      onBingoCheckingPayload,
      onBingoResultPayload,
      onStatusPayload,
      onStonePayload,
      refetchSnapshot,
    ],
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
