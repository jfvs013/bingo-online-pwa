import { useEffect, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { getReconnectDelay } from '../../lib/network/backoff';
import {
  reportConnectionFailure,
  setRealtimeConnection,
} from '../../lib/network/connectionStore';
import { reportFailureEvent } from '../../lib/observability/events';
import type { PresenceState } from '../../types/realtime';
import { useRoomStore } from './roomStore';

const PRESENCE_REFETCH_DEBOUNCE_MS = 250;
const channelRemovalByTopic = new Map<string, Promise<void>>();

export interface RoomChannelHandlers {
  onStoneDrawn: (payload: unknown) => void;
  onRoomStatusChanged: (payload: unknown) => void;
  onBingoChecking: (payload: unknown) => void;
  onBingoResult: (payload: unknown) => void;
  onSubscribed: () => void | Promise<void>;
}

export function useRoomChannel(
  roomId: string | null,
  presence: PresenceState | null,
  onPresenceChange: () => void,
  handlers: RoomChannelHandlers,
): void {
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
      setRealtimeConnection('inactive');
      return;
    }

    const currentPresence = presence;
    const supabase = getSupabaseClient();
    const topic = `room:${roomId}`;
    let active = true;
    let channel: RealtimeChannel | null = null;
    let reconnectTimer: number | null = null;
    let presenceTimer: number | null = null;
    let reconnectAttempt = 0;
    let generation = 0;
    let connecting = false;

    const setState = (status: 'connecting' | 'connected' | 'reconnecting') => {
      setConnectionStatus(status);
      setRealtimeConnection(
        status === 'connected' ? 'connected' : 'reconnecting',
      );
    };

    const removeChannel = (candidate: RealtimeChannel): Promise<void> => {
      const removal = supabase.removeChannel(candidate).then(() => undefined);
      channelRemovalByTopic.set(topic, removal);
      void removal.then(
        () => {
          if (channelRemovalByTopic.get(topic) === removal) {
            channelRemovalByTopic.delete(topic);
          }
        },
        () => {
          if (channelRemovalByTopic.get(topic) === removal) {
            channelRemovalByTopic.delete(topic);
          }
        },
      );
      return removal;
    };

    const schedulePresenceRefetch = () => {
      if (presenceTimer !== null) window.clearTimeout(presenceTimer);
      presenceTimer = window.setTimeout(() => {
        presenceTimer = null;
        if (active) onPresenceChange();
      }, PRESENCE_REFETCH_DEBOUNCE_MS);
    };

    const scheduleReconnect = () => {
      if (!active || reconnectTimer !== null) return;
      setState('reconnecting');
      const delay = getReconnectDelay(reconnectAttempt);
      reconnectAttempt += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        if (!navigator.onLine) return;
        const previous = channel;
        channel = null;
        generation += 1;
        const removal = previous ? removeChannel(previous) : Promise.resolve();
        void removal.then(connect).catch(() => {
          if (active) scheduleReconnect();
        });
      }, delay);
    };

    async function connect(): Promise<void> {
      if (!active || connecting) return;
      connecting = true;
      setState(reconnectAttempt === 0 ? 'connecting' : 'reconnecting');
      try {
        const previousRemoval = channelRemovalByTopic.get(topic);
        if (previousRemoval) await previousRemoval;
        if (!active) return;

        await supabase.realtime.setAuth();
        if (!active) return;

        const currentGeneration = ++generation;
        const nextChannel = supabase.channel(topic, {
          config: {
            private: true,
            presence: { key: currentPresence.user_id },
          },
        });
        channel = nextChannel;
        const isCurrent = () =>
          active &&
          generation === currentGeneration &&
          channel === nextChannel;

        nextChannel
          .on('presence', { event: 'sync' }, () => {
            if (!isCurrent()) return;
            const presences = Object.values(
              nextChannel.presenceState<PresenceState>(),
            ).flat();
            setOnlineUserIds([
              ...new Set(presences.map((state) => state.user_id)),
            ]);
            schedulePresenceRefetch();
          })
          .on('broadcast', { event: 'STONE_DRAWN' }, (message) => {
            if (isCurrent()) handlersRef.current.onStoneDrawn(message.payload);
          })
          .on('broadcast', { event: 'ROOM_STATUS_CHANGED' }, (message) => {
            if (isCurrent()) handlersRef.current.onRoomStatusChanged(message.payload);
          })
          .on('broadcast', { event: 'BINGO_CHECKING' }, (message) => {
            if (isCurrent()) handlersRef.current.onBingoChecking(message.payload);
          })
          .on('broadcast', { event: 'BINGO_RESULT' }, (message) => {
            if (isCurrent()) handlersRef.current.onBingoResult(message.payload);
          })
          .subscribe((status) => {
            if (!isCurrent()) return;

            if (status === 'SUBSCRIBED') {
              const subscribed = Promise.all([
                Promise.resolve(handlersRef.current.onSubscribed()),
                nextChannel.track(currentPresence),
              ]);
              void subscribed
                .then(() => {
                  if (!isCurrent()) return;
                  reconnectAttempt = 0;
                  setState('connected');
                  schedulePresenceRefetch();
                })
                .catch((error: unknown) => {
                  reportConnectionFailure(error);
                  scheduleReconnect();
                });
              return;
            }

            if (
              status === 'CHANNEL_ERROR' ||
              status === 'TIMED_OUT' ||
              status === 'CLOSED'
            ) {
              reportFailureEvent('realtime');
              scheduleReconnect();
            }
          });
      } catch (error) {
        reportConnectionFailure(error);
        scheduleReconnect();
      } finally {
        connecting = false;
      }
    }

    const onNetworkOffline = () => {
      setState('reconnecting');
    };
    const onNetworkOnline = () => {
      if (channel) scheduleReconnect();
      else void connect();
    };

    setState('connecting');
    void connect();
    window.addEventListener('offline', onNetworkOffline);
    window.addEventListener('online', onNetworkOnline);

    return () => {
      active = false;
      generation += 1;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (presenceTimer !== null) window.clearTimeout(presenceTimer);
      window.removeEventListener('offline', onNetworkOffline);
      window.removeEventListener('online', onNetworkOnline);
      if (channel) {
        void removeChannel(channel).catch(() => {
          setRealtimeConnection('reconnecting');
        });
      }
      setRealtimeConnection('inactive');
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
