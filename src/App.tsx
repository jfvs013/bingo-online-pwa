import { useCallback, useEffect, useState } from 'react';
import {
  AuthScreen,
  ProtectedRoute,
  ResetPasswordScreen,
  useSession,
} from './features/auth';
import { useAuthStore } from './features/auth/authStore';
import { ProfileSetup } from './features/profile';
import { checkSupabaseHealth } from './lib/supabase/health';
import { readSupabaseConfig } from './lib/supabase/client';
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
      setStatus('online');
    } catch (error) {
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
        <ProtectedRoute onLogin={() => loginFor('/profile')}>
          {session && (
            <ProfileSetup
              isAnonymous={session.user.is_anonymous ?? false}
              onNavigate={navigate}
              userId={session.user.id}
            />
          )}
        </ProtectedRoute>
      </main>
    );
  }

  if (route.name === 'room') {
    const destination = `/room/${route.code}`;
    return (
      <main className="page-shell">
        <ProtectedRoute onLogin={() => loginFor(destination)}>
          <section className="status-card" aria-labelledby="room-placeholder-title">
            <p className="eyebrow">Bingo Online</p>
            <h1 id="room-placeholder-title">Sala {route.code}</h1>
            <p>Esta sala será disponibilizada em uma próxima etapa.</p>
            <button
              className="action-button"
              onClick={() => navigate('/profile')}
              type="button"
            >
              Voltar ao perfil
            </button>
          </section>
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

  const statusText: Record<HealthStatus, string> = {
    checking: 'Verificando conexão…',
    online: 'online',
    offline: 'sem conexão',
    'missing-config': 'configuração necessária',
  };

  return (
    <main className="page-shell">
      <section className="status-card" aria-labelledby="welcome-title">
        <p className="eyebrow">Bingo Online</p>
        <h1 id="welcome-title">Sua próxima rodada começa aqui.</h1>
        <p className="intro-copy">
          Uma experiência de bingo para jogar com amigos, no celular ou na
          tela grande.
        </p>
        <div
          className={`connection-status connection-status--${status}`}
          role="status"
          aria-live="polite"
        >
          <span className="status-indicator" aria-hidden="true" />
          <span>Supabase: {statusText[status]}</span>
        </div>
        {status === 'missing-config' && (
          <p className="helper-copy">
            Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo
            .env.local e reinicie o servidor.
          </p>
        )}
        {status === 'offline' && (
          <>
            <p className="helper-copy">{healthError}</p>
            <button
              className="action-button"
              onClick={() => void refreshHealth()}
              type="button"
            >
              Tentar novamente
            </button>
          </>
        )}
        {session ? (
          <button
            className="action-button home-action"
            onClick={() => navigate('/profile')}
            type="button"
          >
            Abrir meu perfil
          </button>
        ) : (
          <button
            className="action-button home-action"
            onClick={() => navigate('/login?next=%2Fprofile')}
            type="button"
          >
            Entrar ou criar conta
          </button>
        )}
      </section>
    </main>
  );
}
