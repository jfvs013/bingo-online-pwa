import { beforeEach, describe, expect, it } from 'vitest';
import type {
  BingoCheckingEvent,
  BingoResultEvent,
} from '../../types/realtime';
import type { RoomSnapshot } from '../../types/rpc';
import { shouldApplySnapshot, useRoomStore } from './roomStore';

const checking: BingoCheckingEvent = {
  claim_id: 'claim-1',
  user_id: 'user-1',
  nickname: 'Jogador',
  card_index: 1,
  claimed_mode: 'line',
};

const result: BingoResultEvent = {
  claim_id: 'claim-1',
  user_id: 'user-1',
  card_index: 1,
  claimed_mode: 'line',
  valid: true,
  prize_id: null,
};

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

describe('room BINGO notice queue', () => {
  beforeEach(() => {
    useRoomStore.setState({
      bingoQueue: [],
      pendingBingoChecks: [],
    });
  });

  it('holds the pending check until a result and deduplicates events', () => {
    const state = useRoomStore.getState();
    state.receiveBingoChecking(checking);
    state.receiveBingoResult(result);
    state.receiveBingoChecking(checking);

    const updatedState = useRoomStore.getState();
    expect(updatedState.pendingBingoChecks).toEqual([]);
    expect(updatedState.bingoQueue).toHaveLength(1);
    expect(updatedState.bingoQueue[0]?.result).toEqual(result);
  });

  it('queues independent claims and dismisses only the active one', () => {
    const state = useRoomStore.getState();
    state.receiveBingoChecking(checking);
    state.receiveBingoChecking({
      ...checking,
      claim_id: 'claim-2',
      user_id: 'user-2',
    });

    useRoomStore.getState().dismissBingoNotice('claim-1');

    expect(useRoomStore.getState().bingoQueue).toHaveLength(1);
    expect(useRoomStore.getState().bingoQueue[0]?.checking.claim_id).toBe(
      'claim-2',
    );
    expect(useRoomStore.getState().pendingBingoChecks).toEqual([
      'claim-1',
      'claim-2',
    ]);
  });
});

describe('room snapshot ordering', () => {
  it('rejects older rounds and lower draw counts but accepts newer state', () => {
    const current = {
      currentRoundId: 'round-2',
      currentRoundNumber: 2,
      totalDrawn: 7,
    };

    expect(shouldApplySnapshot(current, snapshot(1, 50))).toBe(false);
    expect(shouldApplySnapshot(current, snapshot(2, 6))).toBe(false);
    expect(shouldApplySnapshot(current, snapshot(2, 8))).toBe(true);
    expect(shouldApplySnapshot(current, snapshot(3, 0))).toBe(true);
  });
});
