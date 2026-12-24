import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  initialized: boolean;
  initializationError: string | null;
  setSession: (session: Session | null) => void;
  setInitializationError: (message: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  initialized: false,
  initializationError: null,
  setSession: (session) => set({ session, initialized: true }),
  setInitializationError: (initializationError) =>
    set({ initializationError, initialized: true }),
}));
