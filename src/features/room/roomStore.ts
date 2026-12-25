import { create } from 'zustand';

export type RoomConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

interface RoomState {
  onlineUserIds: string[];
  connectionStatus: RoomConnectionStatus;
  setOnlineUserIds: (userIds: string[]) => void;
  setConnectionStatus: (status: RoomConnectionStatus) => void;
}

export const useRoomStore = create<RoomState>((set) => ({
  onlineUserIds: [],
  connectionStatus: 'disconnected',
  setOnlineUserIds: (onlineUserIds) => set({ onlineUserIds }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
}));
