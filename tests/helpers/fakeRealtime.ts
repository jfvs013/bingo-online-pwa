import type {
  RealtimeChannel,
  SupabaseClient,
} from '@supabase/supabase-js';

type ChannelStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED';
type RealtimeCallback = (message: { payload: unknown }) => void;
type SubscriptionCallback = (status: ChannelStatus) => void;

export class FakeRealtimeChannel {
  readonly topic: string;
  active = true;
  private subscriptionCallback: SubscriptionCallback | null = null;
  private readonly callbacks = new Map<string, RealtimeCallback>();

  constructor(topic: string) {
    this.topic = topic;
  }

  on(
    type: 'presence' | 'broadcast',
    filter: { event: string },
    callback: RealtimeCallback,
  ): this {
    this.callbacks.set(`${type}:${filter.event}`, callback);
    return this;
  }

  subscribe(callback: SubscriptionCallback): this {
    this.subscriptionCallback = callback;
    return this;
  }

  track(): Promise<string> {
    return Promise.resolve('ok');
  }

  presenceState<T>(): Record<string, T[]> {
    return {};
  }

  setStatus(status: ChannelStatus): void {
    this.subscriptionCallback?.(status);
  }

  emit(event: string, payload: unknown): void {
    this.callbacks.get(`broadcast:${event}`)?.({ payload });
  }

  remove(): void {
    this.active = false;
  }

  asRealtimeChannel(): RealtimeChannel {
    return this as unknown as RealtimeChannel;
  }
}

export interface FakeRealtime {
  client: SupabaseClient;
  channels: FakeRealtimeChannel[];
  removedChannels: FakeRealtimeChannel[];
  activeChannels(): FakeRealtimeChannel[];
}

export function createFakeRealtime(): FakeRealtime {
  const channels: FakeRealtimeChannel[] = [];
  const removedChannels: FakeRealtimeChannel[] = [];
  const client = {
    realtime: {
      setAuth: () => Promise.resolve(),
    },
    channel: (topic: string) => {
      const channel = new FakeRealtimeChannel(topic);
      channels.push(channel);
      return channel.asRealtimeChannel();
    },
    removeChannel: (candidate: RealtimeChannel) => {
      const channel = channels.find(
        (item) => item.asRealtimeChannel() === candidate,
      );
      if (channel) {
        channel.remove();
        removedChannels.push(channel);
      }
      return Promise.resolve('ok');
    },
  } as unknown as SupabaseClient;

  return {
    client,
    channels,
    removedChannels,
    activeChannels: () => channels.filter((channel) => channel.active),
  };
}
