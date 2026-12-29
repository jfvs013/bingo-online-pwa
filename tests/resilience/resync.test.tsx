// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shouldApplySnapshot, useRoomStore } from '../../src/features/room/roomStore';
import { useRoomResync } from '../../src/features/room/useRoomResync';
import type { RoomSnapshot } from '../../src/types/rpc';
import { resetFakeNetwork, setNetworkOnline, setPageVisible } from '../helpers/fakeNetwork';

afterEach(() => {
  cleanup();
  resetFakeNetwork();
  vi.restoreAllMocks();
});

function snapshot(roundNumber: number, totalDrawn: number): RoomSnapshot {
  return {
    server_now_ms: 1,
    room: {
      id: 'room-1',
      host_id: 'host-1',
      mode: '75',
      draw_mode: 'manual',
      auto_interval_sec: 8,
      min_delay_sec: 5,
      history_count: 5,
      auto_mark: false,
      status: 'playing',
    },
    round: {
      id: `round-${roundNumber}`,
      round_number: roundNumber,
      status: 'playing',
      last_drawn_at: null,
    },
    my_cards: [],
    recent_numbers: [],
    total_drawn: totalDrawn,
    drawn_numbers: null,
    public_prizes: [],
  };
}

describe('ressincronização ao voltar à rede ou ao app', () => {
  it('coalesce eventos online e visibilitychange enquanto um resync está pendente', async () => {
    let finishResync: (() => void) | null = null;
    const resync = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishResync = resolve;
        }),
    );
    renderHook(() => useRoomResync('room-1', resync));

    act(() => {
      setNetworkOnline(true);
      setPageVisible(false);
      setPageVisible(true);
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(resync).toHaveBeenCalledTimes(1);

    await act(async () => {
      finishResync?.();
      await Promise.resolve();
    });
    act(() => {
      window.dispatchEvent(new Event('online'));
      setPageVisible(true);
    });
    expect(resync).toHaveBeenCalledTimes(2);
  });

  it('ignora um snapshot antigo que chega depois do novo', () => {
    const state = useRoomStore.getState();
    state.resetDrawState();
    state.setSnapshot(snapshot(3, 5), 10);
    const olderSnapshot = snapshot(2, 70);

    expect(
      shouldApplySnapshot(useRoomStore.getState(), olderSnapshot),
    ).toBe(false);
    useRoomStore.getState().setSnapshot(olderSnapshot, 0);
    expect(useRoomStore.getState().currentRoundId).toBe('round-3');
    expect(useRoomStore.getState().totalDrawn).toBe(5);
  });
});
