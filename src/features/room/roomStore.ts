import { create } from 'zustand';
import type { RoomStatus } from '../../types/domain';
import type { StoneDrawnEvent } from '../../types/realtime';
import type { RoomSnapshot } from '../../types/rpc';

export type RoomConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

interface RoomState {
  onlineUserIds: string[];
  connectionStatus: RoomConnectionStatus;
  currentRoundId: string | null;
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
}

export const useRoomStore = create<RoomState>((set) => ({
  onlineUserIds: [],
  connectionStatus: 'disconnected',
  currentRoundId: null,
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
  setOnlineUserIds: (onlineUserIds) => set({ onlineUserIds }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setSnapshot: (snapshot, serverOffsetMs) =>
    set({
      currentRoundId: snapshot.round.id,
      roundStatus: snapshot.round.status,
      currentNumber: snapshot.recent_numbers[0] ?? null,
      totalDrawn: snapshot.total_drawn,
      recentNumbers: snapshot.recent_numbers,
      drawnNumbers: snapshot.drawn_numbers,
      serverOffsetMs,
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
      roundStatus: 'lobby',
      currentNumber: null,
      totalDrawn: 0,
      recentNumbers: [],
      drawnNumbers: null,
      serverOffsetMs: 0,
    }),
  setRoundStatus: (roundStatus) => set({ roundStatus }),
  setMuted: (isMuted) => set({ isMuted }),
  setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
  setAudioReady: (audioReady) => set({ audioReady }),
  setSoundError: (soundError) => set({ soundError }),
}));
