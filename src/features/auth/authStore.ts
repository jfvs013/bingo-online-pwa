import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  initialized: boolean;
  initializationError: string | null;
  anonymousSessionLost: boolean;
  setSession: (session: Session | null) => void;
  setInitializationError: (message: string | null) => void;
  setAnonymousSessionLost: (lost: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  initialized: false,
  initializationError: null,
  anonymousSessionLost: false,
  setSession: (session) =>
    set((state) => ({
      session,
      initialized: true,
      anonymousSessionLost: session ? false : state.anonymousSessionLost,
    })),
  setInitializationError: (initializationError) =>
    set({ initializationError, initialized: true }),
  setAnonymousSessionLost: (anonymousSessionLost) =>
    set({ anonymousSessionLost }),
}));
