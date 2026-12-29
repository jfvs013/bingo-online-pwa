import { create } from 'zustand';
import type { RoomStatus } from '../../types/domain';
import type {
  BingoCheckingEvent,
  BingoResultEvent,
  StoneDrawnEvent,
} from '../../types/realtime';
import type { RoomSnapshot } from '../../types/rpc';

export interface QueuedBingoNotice {
  checking: BingoCheckingEvent;
  result: BingoResultEvent | null;
  queuedAtMs: number;
}

export type RoomConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

interface RoomState {
  onlineUserIds: string[];
  connectionStatus: RoomConnectionStatus;
  currentRoundId: string | null;
  currentRoundNumber: number;
  roomSnapshot: RoomSnapshot | null;
  roundStatus: RoomStatus;
  currentNumber: number | null;
  totalDrawn: number;
  recentNumbers: number[];
  drawnNumbers: number[] | null;
  serverOffsetMs: number;
  isMuted: boolean;
  volume: number;
  audioReady: boolean;
  soundError: string | null;
  bingoQueue: QueuedBingoNotice[];
  pendingBingoChecks: string[];
  setOnlineUserIds: (userIds: string[]) => void;
  setConnectionStatus: (status: RoomConnectionStatus) => void;
  setSnapshot: (snapshot: RoomSnapshot, serverOffsetMs: number) => void;
  applyStone: (event: StoneDrawnEvent, historyCount: number) => void;
  resetDrawState: () => void;
  setRoundStatus: (status: RoomStatus) => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  setAudioReady: (ready: boolean) => void;
  setSoundError: (message: string | null) => void;
  receiveBingoChecking: (event: BingoCheckingEvent) => void;
  receiveBingoResult: (event: BingoResultEvent) => void;
  dismissBingoNotice: (claimId: string) => void;
}

export function shouldApplySnapshot(
  current: Pick<RoomState, 'currentRoundId' | 'currentRoundNumber' | 'totalDrawn'>,
  incoming: RoomSnapshot,
): boolean {
  if (current.currentRoundId === null) return true;
  if (incoming.round.round_number !== current.currentRoundNumber) {
    return incoming.round.round_number > current.currentRoundNumber;
  }
  if (incoming.round.id !== current.currentRoundId) return false;
  return incoming.total_drawn >= current.totalDrawn;
}

export const useRoomStore = create<RoomState>((set) => ({
  onlineUserIds: [],
  connectionStatus: 'disconnected',
  currentRoundId: null,
  currentRoundNumber: 0,
  roomSnapshot: null,
  roundStatus: 'lobby',
  currentNumber: null,
  totalDrawn: 0,
  recentNumbers: [],
  drawnNumbers: null,
  serverOffsetMs: 0,
  isMuted: false,
  volume: 0.6,
  audioReady: false,
  soundError: null,
  bingoQueue: [],
  pendingBingoChecks: [],
  setOnlineUserIds: (onlineUserIds) => set({ onlineUserIds }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setSnapshot: (snapshot, serverOffsetMs) =>
    set((state) => {
      if (!shouldApplySnapshot(state, snapshot)) return state;
      const roundChanged =
        state.currentRoundId !== null &&
        state.currentRoundId !== snapshot.round.id;
      return {
        currentRoundId: snapshot.round.id,
        currentRoundNumber: snapshot.round.round_number,
        roomSnapshot: snapshot,
        roundStatus: snapshot.round.status,
        currentNumber: snapshot.recent_numbers[0] ?? null,
        totalDrawn: snapshot.total_drawn,
        recentNumbers: snapshot.recent_numbers,
        drawnNumbers: snapshot.drawn_numbers,
        serverOffsetMs,
        ...(roundChanged
          ? { bingoQueue: [], pendingBingoChecks: [] }
          : {}),
      };
    }),
  applyStone: (event, historyCount) =>
    set((state) => {
      if (state.currentRoundId !== event.round_id) return state;
      return {
        currentNumber: event.number,
        totalDrawn: event.total_drawn,
        recentNumbers: [event.number, ...state.recentNumbers].slice(
          0,
          historyCount,
        ),
        drawnNumbers: state.drawnNumbers
          ? [...state.drawnNumbers, event.number]
          : null,
      };
    }),
  resetDrawState: () =>
    set({
      currentRoundId: null,
      currentRoundNumber: 0,
      roomSnapshot: null,
      roundStatus: 'lobby',
      currentNumber: null,
      totalDrawn: 0,
      recentNumbers: [],
      drawnNumbers: null,
      serverOffsetMs: 0,
      bingoQueue: [],
      pendingBingoChecks: [],
    }),
  setRoundStatus: (roundStatus) => set({ roundStatus }),
  setMuted: (isMuted) => set({ isMuted }),
  setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
  setAudioReady: (audioReady) => set({ audioReady }),
  setSoundError: (soundError) => set({ soundError }),
  receiveBingoChecking: (event) =>
    set((state) => {
      const existing = state.bingoQueue.find(
        (notice) => notice.checking.claim_id === event.claim_id,
      );
      const bingoQueue = existing
        ? state.bingoQueue.map((notice) =>
            notice.checking.claim_id === event.claim_id
              ? { ...notice, checking: event }
              : notice,
          )
        : [
            ...state.bingoQueue,
            {
              checking: event,
              result: null,
              queuedAtMs: Date.now(),
            },
          ];
      const alreadyReceivedResult = existing?.result !== null && existing !== undefined;
      return {
        bingoQueue,
        pendingBingoChecks: alreadyReceivedResult
          ? state.pendingBingoChecks.filter(
              (claimId) => claimId !== event.claim_id,
            )
          : state.pendingBingoChecks.includes(event.claim_id)
            ? state.pendingBingoChecks
            : [...state.pendingBingoChecks, event.claim_id],
      };
    }),
  receiveBingoResult: (event) =>
    set((state) => {
      const existing = state.bingoQueue.some(
        (notice) => notice.checking.claim_id === event.claim_id,
      );
      const bingoQueue = existing
        ? state.bingoQueue.map((notice) =>
            notice.checking.claim_id === event.claim_id
              ? { ...notice, result: event }
              : notice,
          )
        : [
            ...state.bingoQueue,
            {
              checking: {
                claim_id: event.claim_id,
                user_id: event.user_id,
                nickname: 'Jogador',
                card_index: event.card_index,
                claimed_mode: event.claimed_mode,
              },
              result: event,
              queuedAtMs: Date.now(),
            },
          ];
      return {
        bingoQueue,
        pendingBingoChecks: state.pendingBingoChecks.filter(
          (claimId) => claimId !== event.claim_id,
        ),
      };
    }),
  dismissBingoNotice: (claimId) =>
    set((state) => ({
      bingoQueue: state.bingoQueue.filter(
        (notice) => notice.checking.claim_id !== claimId,
      ),
    })),
}));
