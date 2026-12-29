// @vitest-environment jsdom

import { StrictMode, createElement } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { useRoomChannel } from '../../src/features/room/useRoomChannel';
import { useClaim } from '../../src/features/cards/useClaim';
import { useConnectionStore } from '../../src/lib/network/connectionStore';
import { createFakeRealtime, type FakeRealtime } from '../helpers/fakeRealtime';
import { resetFakeNetwork } from '../helpers/fakeNetwork';
import type { PresenceState } from '../../src/types/realtime';

const mocks = vi.hoisted(() => ({
  getClient: vi.fn(),
  claimBingo: vi.fn(),
}));

vi.mock('../../src/lib/supabase/client', () => ({
  getSupabaseClient: mocks.getClient,
}));

vi.mock('../../src/features/cards/claimsService', () => ({
  claimBingo: mocks.claimBingo,
}));

const presence: PresenceState = {
  user_id: 'user-1',
  role: 'player',
  nickname: 'Jogador',
  avatar_url: null,
  online_at: '2026-12-29T00:00:00.000Z',
};

const handlers = {
  onStoneDrawn: vi.fn(),
  onRoomStatusChanged: vi.fn(),
  onBingoChecking: vi.fn(),
  onBingoResult: vi.fn(),
  onSubscribed: vi.fn(),
};

let realtime: FakeRealtime;

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  realtime = createFakeRealtime();
  mocks.getClient.mockReturnValue(realtime.client);
  mocks.claimBingo.mockReset();
  useConnectionStore.setState({
    status: 'online',
    browserOnline: true,
    realtime: 'inactive',
    serviceReachable: null,
  });
  resetFakeNetwork();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetFakeNetwork();
  window.localStorage.clear();
});

async function settleConnection(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('reconexão Realtime', () => {
  it('reconecta após CHANNEL_ERROR e volta ao estado SUBSCRIBED', async () => {
    const onPresenceChange = vi.fn();
    renderHook(() =>
      useRoomChannel('room-1', presence, onPresenceChange, handlers),
    );
    await settleConnection();
    expect(realtime.channels).toHaveLength(1);

    act(() => realtime.channels[0]?.setStatus('SUBSCRIBED'));
    await settleConnection();
    expect(handlers.onSubscribed).toHaveBeenCalledTimes(1);

    act(() => realtime.channels[0]?.setStatus('CHANNEL_ERROR'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    await settleConnection();
    expect(realtime.channels).toHaveLength(2);
    act(() => realtime.channels[1]?.setStatus('SUBSCRIBED'));
    await settleConnection();

    expect(handlers.onSubscribed).toHaveBeenCalledTimes(2);
    expect(realtime.activeChannels()).toHaveLength(1);
  });

  it('mantém somente um canal ativo no StrictMode', async () => {
    const onPresenceChange = vi.fn();
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      createElement(StrictMode, null, children);
    renderHook(
      () => useRoomChannel('room-strict', presence, onPresenceChange, handlers),
      { wrapper },
    );
    await settleConnection();

    expect(realtime.activeChannels()).toHaveLength(1);
    expect(realtime.channels.every((channel) => channel.topic === 'room:room-strict')).toBe(true);
  });

  it('repete uma reivindicação sem resposta usando a mesma chave idempotente', async () => {
    vi.useRealTimers();
    mocks.claimBingo
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({
        claim_id: 'claim-1',
        valid: true,
        reason: null,
        claimed_mode: 'line',
        prize_id: null,
        duplicate: true,
      });
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    const { result } = renderHook(
      () => useClaim('round-1', 'card-1', 'user-1', vi.fn()),
      { wrapper },
    );

    act(() => result.current.submit('line'));
    await waitFor(() => expect(mocks.claimBingo).toHaveBeenCalledTimes(1));
    act(() => result.current.retry());
    await waitFor(() => expect(mocks.claimBingo).toHaveBeenCalledTimes(2));
    expect(mocks.claimBingo.mock.calls[0]?.[3]).toBe(
      mocks.claimBingo.mock.calls[1]?.[3],
    );
    expect(window.localStorage.length).toBe(0);
  });
});
