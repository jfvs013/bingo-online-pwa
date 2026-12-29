import { useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient } from '../../lib/supabase/client';
import { getAuthErrorMessage } from './authService';
import { useAuthStore } from './authStore';
import { markQueue } from '../../lib/offline/markQueue';

export function useSession() {
  const queryClient = useQueryClient();
  const session = useAuthStore((state) => state.session);
  const initialized = useAuthStore((state) => state.initialized);
  const initializationError = useAuthStore(
    (state) => state.initializationError,
  );
  const setSession = useAuthStore((state) => state.setSession);
  const setInitializationError = useAuthStore(
    (state) => state.setInitializationError,
  );

  const refreshSession = useCallback(async () => {
    try {
      const { data, error } = await getSupabaseClient().auth.getSession();
      if (error) {
        setInitializationError(getAuthErrorMessage(error, 'session'));
        return;
      }
      const currentSession = useAuthStore.getState().session;
      if (currentSession?.user.id !== data.session?.user.id) {
        if (currentSession && !data.session) {
          markQueue.clearUser(currentSession.user.id);
          if (currentSession.user.is_anonymous) {
            useAuthStore.getState().setAnonymousSessionLost(true);
          }
        }
        queryClient.clear();
      }
      setSession(data.session);
      setInitializationError(null);
    } catch (error) {
      setInitializationError(getAuthErrorMessage(error, 'session'));
    }
  }, [queryClient, setInitializationError, setSession]);

  useEffect(() => {
    try {
      const supabase = getSupabaseClient();
      const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        const currentSession = useAuthStore.getState().session;
        if (currentSession?.user.id !== nextSession?.user.id) {
          if (currentSession && !nextSession) {
            markQueue.clearUser(currentSession.user.id);
            if (currentSession.user.is_anonymous) {
              useAuthStore.getState().setAnonymousSessionLost(true);
            }
          }
          queryClient.clear();
        }
        setSession(nextSession);
        setInitializationError(null);
      });

      void refreshSession();

      return () => {
        data.subscription.unsubscribe();
      };
    } catch (error) {
      setInitializationError(getAuthErrorMessage(error, 'session'));
      return undefined;
    }
  }, [queryClient, refreshSession, setInitializationError, setSession]);

  return { session, initialized, initializationError, refreshSession };
}
