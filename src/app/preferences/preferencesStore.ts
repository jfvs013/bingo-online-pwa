import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface PreferencesState {
  vibrationEnabled: boolean;
  highContrastEnabled: boolean;
  keepScreenAwake: boolean;
  isMuted: boolean;
  volume: number;
  setVibrationEnabled: (enabled: boolean) => void;
  setHighContrastEnabled: (enabled: boolean) => void;
  setKeepScreenAwake: (enabled: boolean) => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      vibrationEnabled: true,
      highContrastEnabled: false,
      keepScreenAwake: false,
      isMuted: false,
      volume: 0.6,
      setVibrationEnabled: (vibrationEnabled) => set({ vibrationEnabled }),
      setHighContrastEnabled: (highContrastEnabled) =>
        set({ highContrastEnabled }),
      setKeepScreenAwake: (keepScreenAwake) => set({ keepScreenAwake }),
      setMuted: (isMuted) => set({ isMuted }),
      setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)) }),
    }),
    {
      name: 'bingo-preferences-v1',
      storage: createJSONStorage(() => window.localStorage),
      partialize: (state) => ({
        vibrationEnabled: state.vibrationEnabled,
        highContrastEnabled: state.highContrastEnabled,
        keepScreenAwake: state.keepScreenAwake,
        isMuted: state.isMuted,
        volume: state.volume,
      }),
    },
  ),
);
