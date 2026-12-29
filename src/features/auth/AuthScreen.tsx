import { useEffect, useState } from 'react';
import { getAuthErrorMessage, signInAnonymously, signInWithGoogle } from './authService';
import { getSafeRedirect } from './redirect';
import { useAuthStore } from './authStore';
import { EmailAuthForm } from './EmailAuthForm';
import { PreferencesPanel } from '../../app/preferences/PreferencesPanel';
import { reportConnectionFailure } from '../../lib/network/connectionStore';

interface AuthScreenProps {
  nextPath: string;
  onNavigate: (path: string, replace?: boolean) => void;
}

export function AuthScreen({ nextPath, onNavigate }: AuthScreenProps) {
  const session = useAuthStore((state) => state.session);
  const anonymousSessionLost = useAuthStore(
    (state) => state.anonymousSessionLost,
  );
  const [busy, setBusy] = useState<'google' | 'anonymous' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const destination = getSafeRedirect(nextPath, '/profile');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError =
      params.get('error_description') ?? params.get('error');
    if (oauthError) {
      setErrorMessage('O login com Google foi cancelado ou não pôde ser concluído.');
    }
  }, []);

  useEffect(() => {
    if (session) onNavigate(destination, true);
  }, [destination, onNavigate, session]);

  async function handleGoogle() {
    setBusy('google');
    setErrorMessage('');
    try {
      await signInWithGoogle(destination);
    } catch (error) {
      reportConnectionFailure(error);
      setErrorMessage(getAuthErrorMessage(error, 'google'));
      setBusy(null);
    }
  }

  async function handleAnonymous() {
    if (session) {
      onNavigate(destination, true);
      return;
    }
    setBusy('anonymous');
    setErrorMessage('');
    try {
      const newSession = await signInAnonymously();
      if (!newSession) {
        throw new Error('A sessão de convidado não foi retornada.');
      }
      onNavigate(destination, true);
    } catch (error) {
      reportConnectionFailure(error);
      setErrorMessage(getAuthErrorMessage(error, 'anonymous'));
      setBusy(null);
    }
  }

  return (
    <main className="page-shell">
      <section className="status-card auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">Bingo Online</p>
        <details className="preferences-panel">
          <summary>Preferências</summary>
          <PreferencesPanel />
        </details>
        <h1 id="auth-title">Entre para jogar</h1>
        <p className="intro-copy">
          Use sua conta, continue com o Google ou entre como convidado.
        </p>
        {anonymousSessionLost && nextPath.startsWith('/room/') && (
          <p className="form-message" role="status">
            A sessão de convidado anterior expirou e não pode ser recuperada.
            Entre com uma conta ou crie um novo convidado para voltar à sala.
          </p>
        )}
        <EmailAuthForm
          onAuthenticated={() => onNavigate(destination, true)}
          onNavigate={onNavigate}
        />
        <div className="auth-divider"><span>ou</span></div>
        {errorMessage && (
          <p className="form-message form-message--error" role="alert">
            {errorMessage}
          </p>
        )}
        <button
          className="secondary-button"
          disabled={busy !== null}
          onClick={() => void handleGoogle()}
          type="button"
        >
          {busy === 'google' ? 'Abrindo Google…' : 'Continuar com Google'}
        </button>
        <button
          className="secondary-button"
          disabled={busy !== null || Boolean(session)}
          onClick={() => void handleAnonymous()}
          type="button"
        >
          {busy === 'anonymous' ? 'Criando sessão…' : 'Entrar como convidado'}
        </button>
        <p className="helper-copy">
          Se o Google não abrir dentro de outro aplicativo, abra esta página no
          Safari ou Chrome.
        </p>
      </section>
    </main>
  );
}
