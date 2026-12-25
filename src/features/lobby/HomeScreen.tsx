import type { Session } from '@supabase/supabase-js';
import { CreateRoomForm } from './CreateRoomForm';
import { JoinRoomForm } from './JoinRoomForm';

type ConnectionStatus = 'checking' | 'online' | 'offline' | 'missing-config';

interface HomeScreenProps {
  session: Session | null;
  connectionStatus: ConnectionStatus;
  connectionError: string;
  onRetryConnection: () => void;
  onNavigate: (path: string, replace?: boolean) => void;
}

const connectionLabels: Record<ConnectionStatus, string> = {
  checking: 'Verificando conexão…',
  online: 'online',
  offline: 'sem conexão',
  'missing-config': 'configuração necessária',
};

export function HomeScreen({
  session,
  connectionStatus,
  connectionError,
  onRetryConnection,
  onNavigate,
}: HomeScreenProps) {
  return (
    <main className="page-shell">
      <section className="status-card home-card" aria-labelledby="welcome-title">
        <p className="eyebrow">Bingo Online</p>
        <h1 id="welcome-title">Sua próxima rodada começa aqui.</h1>
        <p className="intro-copy">
          Crie uma sala privada ou entre em uma sala usando seu código de
          convite.
        </p>
        <div
          className={`connection-status connection-status--${connectionStatus}`}
          role="status"
          aria-live="polite"
        >
          <span className="status-indicator" aria-hidden="true" />
          <span>Supabase: {connectionLabels[connectionStatus]}</span>
        </div>
        {connectionStatus === 'missing-config' && (
          <p className="helper-copy">
            Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo
            .env.local e reinicie o servidor.
          </p>
        )}
        {connectionStatus === 'offline' && (
          <>
            <p className="helper-copy">{connectionError}</p>
            <button
              className="secondary-button"
              onClick={onRetryConnection}
              type="button"
            >
              Tentar novamente
            </button>
          </>
        )}

        {session ? (
          <>
            <button
              className="text-button profile-link"
              onClick={() => onNavigate('/profile')}
              type="button"
            >
              Abrir meu perfil
            </button>
            <CreateRoomForm
              onCreated={(code) => onNavigate(`/room/${code}`)}
            />
          </>
        ) : (
          <div className="home-auth-prompt">
            <p>Entre para criar uma sala. Você também pode informar o código abaixo.</p>
            <button
              className="action-button"
              onClick={() => onNavigate('/login?next=%2F')}
              type="button"
            >
              Entrar ou criar conta
            </button>
          </div>
        )}
        <JoinRoomForm
          isAuthenticated={Boolean(session)}
          onNavigate={onNavigate}
        />
      </section>
    </main>
  );
}
