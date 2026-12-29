import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import type { RoomSnapshot } from '../../types/rpc';
import { classifyStoneEvent, decodeStoneDrawnEvent } from '../globe/lib/stoneSync';
import { getRoomSyncData } from '../globe/drawService';
import { getLobbyRoom, joinRoomByCode } from '../lobby/lobbyService';
import { shouldApplySnapshot, useRoomStore } from './roomStore';
import { useRoomChannel } from './useRoomChannel';
import { useRoomResync } from './useRoomResync';
import { markQueue } from '../../lib/offline/markQueue';
import { usePreferencesStore } from '../../app/preferences/preferencesStore';
import { vibrate } from '../../lib/haptics';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from '../../lib/network/connectionStore';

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
  if (
    usePreferencesStore.getState().isMuted ||
    !state.audioReady ||
    !audio.isReady()
  ) {
    return;
  }

  if (
    'speechSynthesis' in window &&
    (window.speechSynthesis.speaking || window.speechSynthesis.pending)
  ) {
    return;
  }
  audio.beep();
}

function addQueuedMarksToSnapshot(
  snapshot: RoomSnapshot,
  userId: string,
): RoomSnapshot {
  if (snapshot.room.auto_mark) return snapshot;
  return {
    ...snapshot,
    my_cards: snapshot.my_cards.map((card) => {
      const queued = markQueue.get(userId, snapshot.round.id, card.id);
      return queued
        ? { ...card, marked_numbers: queued.markedNumbers }
        : card;
    }),
  };
}

export function useRoom(code: string, userId: string) {
  const queryClient = useQueryClient();
  const [onlineAt] = useState(() => new Date().toISOString());
  const setSnapshot = useRoomStore((state) => state.setSnapshot);
  const roomSnapshot = useRoomStore((state) => state.roomSnapshot);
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
      try {
        const joinedRoom = await joinRoomByCode(code);
        const room = await getLobbyRoom(joinedRoom.room_id);
        reportConnectionSuccess();
        return room;
      } catch (error) {
        reportConnectionFailure(error);
        throw error;
      }
    },
    enabled: Boolean(code && userId),
    retry: false,
  });
  const roomId = roomQuery.data?.id ?? null;
  const snapshotQuery = useQuery({
    queryKey: ['room-snapshot', roomId, userId],
    queryFn: ({ signal }) => {
      if (!roomId) throw new Error('A sala não está disponível.');
      return getRoomSyncData(roomId, signal)
        .then((data) => {
          reportConnectionSuccess();
          return data;
        })
        .catch((error: unknown) => {
          reportConnectionFailure(error);
          throw error;
        });
    },
    enabled: Boolean(roomId),
  });
  const snapshotData = snapshotQuery.data;
  const refetchSnapshot = snapshotQuery.refetch;
  const snapshotRefreshRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    cancelPendingSpeech();
    resetDrawState();
  }, [resetDrawState, roomId]);

  useEffect(() => {
    if (snapshotData) {
      const current = useRoomStore.getState();
      if (!shouldApplySnapshot(current, snapshotData.snapshot)) return;
      if (
        current.currentRoundId !== null &&
        current.currentRoundId !== snapshotData.snapshot.round.id
      ) {
        cancelPendingSpeech();
      }
      setSnapshot(
        addQueuedMarksToSnapshot(snapshotData.snapshot, userId),
        snapshotData.serverOffsetMs,
      );
      if (
        current.currentRoundId === snapshotData.snapshot.round.id &&
        snapshotData.snapshot.total_drawn > current.totalDrawn
      ) {
        const latestNumber = snapshotData.snapshot.recent_numbers[0];
        const drawnAtMs = snapshotData.snapshot.round.last_drawn_at
          ? Date.parse(snapshotData.snapshot.round.last_drawn_at)
          : Number.NaN;
        const roomState = useRoomStore.getState();
        const preferences = usePreferencesStore.getState();
        const maySpeak =
          latestNumber !== undefined &&
          !preferences.isMuted &&
          preferences.volume > 0 &&
          roomState.audioReady &&
          shouldSpeakStone(
            drawnAtMs,
            snapshotData.serverOffsetMs,
            snapshotData.snapshot.room.min_delay_sec,
          );
        cancelPendingSpeech();
        if (maySpeak) {
          void speakStone(
            latestNumber,
            snapshotData.snapshot.room.mode,
            preferences.volume,
          ).catch(() => {
            audio.beep();
            setSoundError('A locução falhou; foi usado o bipe como alternativa.');
          });
        } else {
          cancelPendingSpeech();
        }
      }
    }
  }, [setSnapshot, setSoundError, snapshotData, userId]);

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
    if (snapshotRefreshRef.current) return snapshotRefreshRef.current;
    const request = (async () => {
      const result = await refetchSnapshot();
      if (result.error) {
        reportConnectionFailure(result.error);
        throw result.error;
      }
      if (result.data) {
        setSnapshot(
          addQueuedMarksToSnapshot(result.data.snapshot, userId),
          result.data.serverOffsetMs,
        );
      }
    })();
    snapshotRefreshRef.current = request;
    try {
      await request;
    } finally {
      snapshotRefreshRef.current = null;
    }
  }, [refetchSnapshot, setSnapshot, userId]);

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
        void refreshSnapshot().catch(reportConnectionFailure);
        return;
      }

      drawState.applyStone(event, roomSnapshot.room.history_count);
      vibrate(
        'stone',
        usePreferencesStore.getState().vibrationEnabled,
      );
      if (roomSnapshot.room.auto_mark) {
        void queryClient.invalidateQueries({
          queryKey: ['my-card', userId, event.round_id],
        });
      }
      const updatedState = useRoomStore.getState();
      const preferences = usePreferencesStore.getState();
      const shouldSpeak =
        !preferences.isMuted &&
        preferences.volume > 0 &&
        updatedState.audioReady &&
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
        preferences.volume,
      ).catch(() => {
        audio.beep();
        setSoundError('A locução falhou; foi usado o bipe como alternativa.');
      });
    },
    [
      queryClient,
      refreshSnapshot,
      setSoundError,
      snapshotData,
      userId,
    ],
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
      void refreshSnapshot().catch(reportConnectionFailure);
      void refreshRoom();
    },
    [refreshRoom, refreshSnapshot, setRoundStatus],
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
      const previous = useRoomStore
        .getState()
        .bingoQueue.find(
          (notice) => notice.checking.claim_id === event.claim_id,
        );
      receiveBingoResult(event);
      if (!previous?.result) {
        vibrate(
          'bingo',
          usePreferencesStore.getState().vibrationEnabled,
        );
        if (event.valid) playBingoFeedback();
      }
    },
    [receiveBingoResult],
  );
  const handlers = useMemo(
    () => ({
      onBingoChecking: onBingoCheckingPayload,
      onBingoResult: onBingoResultPayload,
      onStoneDrawn: onStonePayload,
      onRoomStatusChanged: onStatusPayload,
      onSubscribed: refreshSnapshot,
    }),
    [
      onBingoCheckingPayload,
      onBingoResultPayload,
      onStatusPayload,
      onStonePayload,
      refreshSnapshot,
    ],
  );

  useRoomChannel(roomId, presence, refreshMembers, handlers);
  useRoomResync(roomId, refreshSnapshot);

  return {
    roomQuery,
    snapshot: roomSnapshot ?? snapshotData?.snapshot ?? null,
    snapshotError: snapshotQuery.error,
    snapshotLoading: snapshotQuery.isPending,
    refreshSnapshot,
    applyStone,
  };
}
