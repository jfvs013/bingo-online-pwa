import { useCallback, useEffect, useState } from 'react';
import {
  AuthScreen,
  ProtectedRoute,
  ResetPasswordScreen,
  useSession,
} from './features/auth';
import { useAuthStore } from './features/auth/authStore';
import { HomePage } from './features/home';
import { HomeScreen } from './features/lobby';
import { ProfileSetup } from './features/profile';
import { RoomScreen } from './features/room';
import { checkSupabaseHealth } from './lib/supabase/health';
import { readSupabaseConfig } from './lib/supabase/client';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from './lib/network/connectionStore';
import { useRouter } from './app/router';
import { getSafeRedirect } from './features/auth/redirect';

type HealthStatus = 'checking' | 'online' | 'offline' | 'missing-config';

const supabaseConfig = readSupabaseConfig();

export default function App() {
  const { route, navigate } = useRouter();
  const { initialized, initializationError, refreshSession } = useSession();
  const session = useAuthStore((state) => state.session);
  const [status, setStatus] = useState<HealthStatus>(
    supabaseConfig ? 'checking' : 'missing-config',
  );
  const [healthError, setHealthError] = useState('');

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

  if (route.name === 'reset-password') {
    return (
      <ResetPasswordScreen
        initialized={initialized}
        onNavigate={navigate}
        session={session}
      />
    );
  }

  if (!initialized) {
    return (
      <main className="page-shell">
        <p role="status">Verificando sua sessão…</p>
      </main>
    );
  }

  if (initializationError) {
    return (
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
  }

  if (route.name === 'login') {
    const search = new URLSearchParams(window.location.search);
    const nextPath = getSafeRedirect(search.get('next'), '/profile');
    return <AuthScreen nextPath={nextPath} onNavigate={navigate} />;
  }

  if (route.name === 'profile') {
    return (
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
  }

  if (route.name === 'rooms') {
    return (
      <HomeScreen
        connectionError={healthError}
        connectionStatus={status}
        onNavigate={navigate}
        onRetryConnection={() => void refreshHealth()}
        session={session}
      />
    );
  }

  if (route.name === 'room') {
    const destination = `/room/${route.code}`;
    return (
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
  }

  if (route.name === 'not-found') {
    return (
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
  }

  return <HomePage onNavigate={navigate} session={session} />;
}
