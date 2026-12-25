import { beforeEach, describe, expect, it } from 'vitest';
import type {
  BingoCheckingEvent,
  BingoResultEvent,
} from '../../types/realtime';
import { useRoomStore } from './roomStore';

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
