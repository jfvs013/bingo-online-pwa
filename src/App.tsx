import { useCallback, useEffect, useState } from 'react';
import { checkSupabaseHealth } from './lib/supabase/health';
import { readSupabaseConfig } from './lib/supabase/client';
import { useRouter } from './app/router';

type HealthStatus = 'checking' | 'online' | 'offline' | 'missing-config';

const supabaseConfig = readSupabaseConfig();

export default function App() {
  const { route } = useRouter();
  const [status, setStatus] = useState<HealthStatus>(
    supabaseConfig ? 'checking' : 'missing-config',
  );
  const [errorMessage, setErrorMessage] = useState('');

  const refreshHealth = useCallback(async () => {
    if (!supabaseConfig) {
      setStatus('missing-config');
      setErrorMessage('');
      return;
    }

    setStatus('checking');
    setErrorMessage('');

    try {
      await checkSupabaseHealth(supabaseConfig);
      setStatus('online');
    } catch (error) {
      setStatus('offline');
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Falha inesperada ao verificar a conexão com o Supabase.',
      );
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  if (route.name === 'not-found') {
    return (
      <main className="page-shell">
        <section className="status-card" aria-labelledby="not-found-title">
          <p className="eyebrow">Bingo Online</p>
          <h1 id="not-found-title">Página não encontrada</h1>
          <p>O endereço acessado não corresponde a uma página disponível.</p>
          <a className="action-button" href="/">
            Voltar ao início
          </a>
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
            <p className="helper-copy">{errorMessage}</p>
            <button
              className="action-button"
              type="button"
              onClick={() => void refreshHealth()}
            >
              Tentar novamente
            </button>
          </>
        )}
      </section>
    </main>
  );
}
