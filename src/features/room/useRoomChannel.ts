import { useEffect } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { PresenceState } from '../../types/realtime';
import { useRoomStore } from './roomStore';

const PRESENCE_REFETCH_DEBOUNCE_MS = 250;
const INITIAL_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 10_000;

export function useRoomChannel(
  roomId: string | null,
  presence: PresenceState | null,
  onPresenceChange: () => void,
) {
  const setOnlineUserIds = useRoomStore((state) => state.setOnlineUserIds);
  const setConnectionStatus = useRoomStore(
    (state) => state.setConnectionStatus,
  );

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
          .subscribe((status) => {
            if (!active || channel !== nextChannel) return;

            if (status === 'SUBSCRIBED') {
              retryDelay = INITIAL_RETRY_DELAY_MS;
              setConnectionStatus('connected');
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
