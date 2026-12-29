import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuthStore } from './features/auth/authStore';
import { useSession } from './features/auth/useSession';
import { checkSupabaseHealth } from './lib/supabase/health';
import { readSupabaseConfig } from './lib/supabase/client';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from './lib/network/connectionStore';
import { useRouter } from './app/router';
import { getSafeRedirect } from './features/auth/redirect';
import { usePreferencesStore } from './app/preferences/preferencesStore';
import { audio } from './lib/audio';
import { tts } from './lib/tts';
import { useRoomStore } from './features/room/roomStore';
import { useConnectionStatus } from './lib/network/useConnectionStatus';
import { OfflineFallback } from './app/pwa/OfflineFallback';
import { UpdateToast } from './app/pwa/UpdateToast';

type HealthStatus = 'checking' | 'online' | 'offline' | 'missing-config';

const supabaseConfig = readSupabaseConfig();

const AuthScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((module) => ({
    default: module.AuthScreen,
  })),
);
const ProtectedRoute = lazy(() =>
  import('./features/auth/ProtectedRoute').then((module) => ({
    default: module.ProtectedRoute,
  })),
);
const ResetPasswordScreen = lazy(() =>
  import('./features/auth/ResetPasswordScreen').then((module) => ({
    default: module.ResetPasswordScreen,
  })),
);
const HomePage = lazy(() =>
  import('./features/home/HomePage').then((module) => ({
    default: module.HomePage,
  })),
);
const HomeScreen = lazy(() =>
  import('./features/lobby/HomeScreen').then((module) => ({
    default: module.HomeScreen,
  })),
);
const ProfileSetup = lazy(() =>
  import('./features/profile/ProfileSetup').then((module) => ({
    default: module.ProfileSetup,
  })),
);
const RoomScreen = lazy(() =>
  import('./features/room/RoomScreen').then((module) => ({
    default: module.RoomScreen,
  })),
);

export default function App() {
  const { route, navigate } = useRouter();
  const { initialized, initializationError, refreshSession } = useSession();
  const session = useAuthStore((state) => state.session);
  const connectionStatus = useConnectionStatus();
  const highContrastEnabled = usePreferencesStore(
    (state) => state.highContrastEnabled,
  );
  const [status, setStatus] = useState<HealthStatus>(
    supabaseConfig ? 'checking' : 'missing-config',
  );
  const [healthError, setHealthError] = useState('');

  useEffect(() => {
    document.documentElement.dataset.contrast = highContrastEnabled
      ? 'high'
      : 'standard';
  }, [highContrastEnabled]);

  useEffect(() => {
    let active = true;
    let attempting = false;
    const gestureEvents: Array<keyof WindowEventMap> = [
      'pointerup',
      'click',
      'keydown',
    ];
    const removeListeners = () => {
      gestureEvents.forEach((eventName) =>
        window.removeEventListener(eventName, activateFromGesture),
      );
    };
    const activateFromGesture = () => {
      if (attempting) return;
      attempting = true;
      audio.setVolume(
        usePreferencesStore.getState().isMuted
          ? 0
          : usePreferencesStore.getState().volume,
      );
      let audioUnlock: Promise<void>;
      let speechUnlock: Promise<void>;
      try {
        audioUnlock = audio.unlock();
      } catch (error) {
        audioUnlock = Promise.reject(error);
      }
      try {
        speechUnlock = tts.unlock();
      } catch (error) {
        speechUnlock = Promise.reject(error);
      }
      void Promise.allSettled([audioUnlock, speechUnlock]).then((results) => {
        if (!active) return;
        const audioReady = audio.isReady();
        const speechReady = tts.isReady();
        useRoomStore.getState().setAudioReady(audioReady || speechReady);
        if (audioReady || speechReady) {
          useRoomStore.getState().setSoundError(
            results[1].status === 'rejected' && audioReady
              ? 'A locução não está disponível; os efeitos sonoros continuam ativos.'
              : null,
          );
          removeListeners();
        } else {
          useRoomStore
            .getState()
            .setSoundError('Toque em “Reativar som” para permitir o áudio.');
        }
        attempting = false;
      });
    };

    gestureEvents.forEach((eventName) =>
      window.addEventListener(eventName, activateFromGesture),
    );
    return () => {
      active = false;
      removeListeners();
    };
  }, []);

  const refreshHealth = useCallback(async () => {
    if (!supabaseConfig) {
      setStatus('missing-config');
      setHealthError('');
      return;
    }

    setStatus('checking');
    setHealthError('');
    try {
      await checkSupabaseHealth(supabaseConfig);
      reportConnectionSuccess();
      setStatus('online');
    } catch (error) {
      reportConnectionFailure(error);
      setStatus('offline');
      setHealthError(
        error instanceof Error
          ? error.message
          : 'Falha inesperada ao verificar a conexão com o Supabase.',
      );
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth, route.name]);

  useEffect(() => {
    window.addEventListener('online', refreshHealth);
    window.addEventListener('pageshow', refreshHealth);
    return () => {
      window.removeEventListener('online', refreshHealth);
      window.removeEventListener('pageshow', refreshHealth);
    };
  }, [refreshHealth]);

  const loginFor = useCallback(
    (destination: string) => {
      const next = getSafeRedirect(destination, '/profile');
      navigate(`/login?next=${encodeURIComponent(next)}`, true);
    },
    [navigate],
  );

  let content: ReactNode;

  if (route.name === 'reset-password') {
    content = (
      <ResetPasswordScreen
        initialized={initialized}
        onNavigate={navigate}
        session={session}
      />
    );
  } else if (!initialized) {
    content = (
      <main className="page-shell">
        <p role="status">Verificando sua sessão…</p>
      </main>
    );
  } else if (initializationError) {
    content = (
      <main className="page-shell">
        <section className="status-card" aria-labelledby="session-error-title">
          <p className="eyebrow">Bingo Online</p>
          <h1 id="session-error-title">Não foi possível iniciar a sessão</h1>
          <p className="helper-copy">{initializationError}</p>
          {!supabaseConfig && (
            <p className="helper-copy">
              Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo
              .env.local e reinicie o servidor.
            </p>
          )}
          <button
            className="action-button"
            onClick={() => void refreshSession()}
            type="button"
          >
            Tentar novamente
          </button>
        </section>
      </main>
    );
  } else if (route.name === 'login') {
    const search = new URLSearchParams(window.location.search);
    const nextPath = getSafeRedirect(search.get('next'), '/profile');
    content = <AuthScreen nextPath={nextPath} onNavigate={navigate} />;
  } else if (route.name === 'profile') {
    content = (
      <main className="page-shell">
        <div className="profile-page">
          <button
            aria-label="Voltar ao início"
            className="secondary-button profile-back"
            onClick={() => navigate('/')}
            type="button"
          >
            <span aria-hidden="true">←</span>
            Voltar ao início
          </button>
          <ProtectedRoute onLogin={() => loginFor('/profile')}>
            {session && (
              <ProfileSetup
                isAnonymous={session.user.is_anonymous ?? false}
                onNavigate={navigate}
                userId={session.user.id}
              />
            )}
          </ProtectedRoute>
        </div>
      </main>
    );
  } else if (route.name === 'rooms') {
    content = (
      <HomeScreen
        connectionError={healthError}
        connectionStatus={status}
        onNavigate={navigate}
        onRetryConnection={() => void refreshHealth()}
        session={session}
      />
    );
  } else if (route.name === 'room' && connectionStatus === 'offline') {
    content = <OfflineFallback onNavigate={navigate} />;
  } else if (route.name === 'room') {
    const destination = `/room/${route.code}`;
    content = (
      <main className="page-shell">
        <ProtectedRoute onLogin={() => loginFor(destination)}>
          {session && (
            <RoomScreen
              code={route.code}
              onNavigate={navigate}
              userId={session.user.id}
            />
          )}
        </ProtectedRoute>
      </main>
    );
  } else if (route.name === 'not-found') {
    content = (
      <main className="page-shell">
        <section className="status-card" aria-labelledby="not-found-title">
          <p className="eyebrow">Bingo Online</p>
          <h1 id="not-found-title">Página não encontrada</h1>
          <p>O endereço acessado não corresponde a uma página disponível.</p>
          <button
            className="action-button"
            onClick={() => navigate('/')}
            type="button"
          >
            Voltar ao início
          </button>
        </section>
      </main>
    );
  } else {
    content = <HomePage onNavigate={navigate} session={session} />;
  }

  return (
    <>
      <Suspense
        fallback={
          <main className="page-shell">
            <p role="status">Carregando tela…</p>
          </main>
        }
      >
        {content}
      </Suspense>
      <UpdateToast isInRoom={route.name === 'room'} />
    </>
  );
}
