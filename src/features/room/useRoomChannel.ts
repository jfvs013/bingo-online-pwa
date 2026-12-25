import { useEffect, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { PresenceState } from '../../types/realtime';
import { useRoomStore } from './roomStore';

const PRESENCE_REFETCH_DEBOUNCE_MS = 250;
const INITIAL_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 10_000;

export interface RoomChannelHandlers {
  onStoneDrawn: (payload: unknown) => void;
  onRoomStatusChanged: (payload: unknown) => void;
  onBingoChecking: (payload: unknown) => void;
  onBingoResult: (payload: unknown) => void;
  onSubscribed: () => void;
}

export function useRoomChannel(
  roomId: string | null,
  presence: PresenceState | null,
  onPresenceChange: () => void,
  handlers: RoomChannelHandlers,
) {
  const setOnlineUserIds = useRoomStore((state) => state.setOnlineUserIds);
  const setConnectionStatus = useRoomStore(
    (state) => state.setConnectionStatus,
  );
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!roomId || !presence) {
      setOnlineUserIds([]);
      setConnectionStatus('disconnected');
      return;
    }
    const currentPresence = presence;

    let active = true;
    let channel: RealtimeChannel | null = null;
    let retryTimer: number | null = null;
    let refetchTimer: number | null = null;
    let retryDelay = INITIAL_RETRY_DELAY_MS;
    const supabase = getSupabaseClient();
    const topic = `room:${roomId}`;

    function schedulePresenceRefetch() {
      if (refetchTimer !== null) window.clearTimeout(refetchTimer);
      refetchTimer = window.setTimeout(() => {
        refetchTimer = null;
        if (active) onPresenceChange();
      }, PRESENCE_REFETCH_DEBOUNCE_MS);
    }

    function scheduleReconnect() {
      if (!active || retryTimer !== null) return;
      setConnectionStatus('reconnecting');
      const delay = retryDelay;
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY_MS);
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        const previousChannel = channel;
        channel = null;
        if (previousChannel) void supabase.removeChannel(previousChannel);
        void connect();
      }, delay);
    }

    async function connect() {
      if (!active) return;
      setConnectionStatus(retryDelay === INITIAL_RETRY_DELAY_MS ? 'connecting' : 'reconnecting');

      try {
        await supabase.realtime.setAuth();
        if (!active) return;

        const nextChannel = supabase.channel(topic, {
          config: {
            private: true,
            presence: { key: currentPresence.user_id },
          },
        });
        channel = nextChannel;
        nextChannel
          .on('presence', { event: 'sync' }, () => {
            if (!active || channel !== nextChannel) return;
            const presences = Object.values(
              nextChannel.presenceState<PresenceState>(),
            ).flat();
            setOnlineUserIds([
              ...new Set(presences.map((state) => state.user_id)),
            ]);
            schedulePresenceRefetch();
          })
          .on('broadcast', { event: 'STONE_DRAWN' }, (message) => {
            if (!active || channel !== nextChannel) return;
            const payload: unknown = message.payload;
            handlersRef.current.onStoneDrawn(payload);
          })
          .on('broadcast', { event: 'ROOM_STATUS_CHANGED' }, (message) => {
            if (!active || channel !== nextChannel) return;
            const payload: unknown = message.payload;
            handlersRef.current.onRoomStatusChanged(payload);
          })
          .on('broadcast', { event: 'BINGO_CHECKING' }, (message) => {
            if (!active || channel !== nextChannel) return;
            const payload: unknown = message.payload;
            handlersRef.current.onBingoChecking(payload);
          })
          .on('broadcast', { event: 'BINGO_RESULT' }, (message) => {
            if (!active || channel !== nextChannel) return;
            const payload: unknown = message.payload;
            handlersRef.current.onBingoResult(payload);
          })
          .subscribe((status) => {
            if (!active || channel !== nextChannel) return;

            if (status === 'SUBSCRIBED') {
              retryDelay = INITIAL_RETRY_DELAY_MS;
              setConnectionStatus('connected');
              handlersRef.current.onSubscribed();
              void nextChannel
                .track(currentPresence)
                .then(schedulePresenceRefetch)
                .catch(scheduleReconnect);
              return;
            }

            if (
              status === 'CHANNEL_ERROR' ||
              status === 'TIMED_OUT' ||
              status === 'CLOSED'
            ) {
              scheduleReconnect();
            }
          });
      } catch {
        scheduleReconnect();
      }
    }

    setConnectionStatus('connecting');
    void connect();

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (refetchTimer !== null) window.clearTimeout(refetchTimer);
      if (channel) void supabase.removeChannel(channel);
      setOnlineUserIds([]);
      setConnectionStatus('disconnected');
    };
  }, [
    onPresenceChange,
    presence,
    roomId,
    setConnectionStatus,
    setOnlineUserIds,
  ]);
}
