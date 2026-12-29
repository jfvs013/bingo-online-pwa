import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { mapError } from '../../lib/errors/mapError';
import { reportConnectionFailure } from '../../lib/network/connectionStore';
import { requestPasswordReset, updatePassword } from './authService';

interface ResetPasswordScreenProps {
  session: Session | null;
  initialized: boolean;
  onNavigate: (path: string, replace?: boolean) => void;
}

function getRecoveryLinkIssue(): string {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const code = [
    searchParams.get('error_code'),
    searchParams.get('error'),
    hashParams.get('error_code'),
    hashParams.get('error'),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const description = [
    searchParams.get('error_description'),
    hashParams.get('error_description'),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    code.includes('expired') ||
    code.includes('invalid') ||
    code.includes('access_denied') ||
    description.includes('expired') ||
    description.includes('invalid')
  ) {
    return 'Este link de recuperação é inválido ou expirou. Solicite um novo link abaixo.';
  }
  return '';
}

export function ResetPasswordScreen({
  session,
  initialized,
  onNavigate,
}: ResetPasswordScreenProps) {
  const [recoveryIssue, setRecoveryIssue] = useState(getRecoveryLinkIssue);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [rateLimitCooldown, setRateLimitCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const handleUrlChange = () => setRecoveryIssue(getRecoveryLinkIssue());
    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('popstate', handleUrlChange);
    return () => {
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  useEffect(() => {
    if (rateLimitCooldown === 0) return;
    const timer = window.setTimeout(
      () => setRateLimitCooldown((remaining) => remaining - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [rateLimitCooldown]);

  async function handleRequestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage('');
    setNotice('');
    try {
      await requestPasswordReset(email);
      setNotice(
        'Se houver uma conta que possa receber recuperação neste endereço, enviaremos um link. Confira também o spam.',
      );
    } catch (error) {
      reportConnectionFailure(error);
      const mapped = mapError(error);
      if (mapped.tipo === 'limite') {
        setRateLimitCooldown(mapped.retryAfterSeconds);
      }
      setErrorMessage(mapped.mensagem);
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');

    if (password.length < 8) {
      setErrorMessage('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== passwordConfirmation) {
      setErrorMessage('As senhas não correspondem.');
      return;
    }

    setBusy(true);
    try {
      await updatePassword(password);
      setNotice('Senha atualizada. Você já pode entrar com sua nova senha.');
      setPassword('');
      setPasswordConfirmation('');
      setRecoveryIssue('');
    } catch (error) {
      reportConnectionFailure(error);
      if (mapError(error).tipo === 'sessao-expirada') {
        setRecoveryIssue(
          'Este link de recuperação é inválido ou expirou. Solicite um novo link abaixo.',
        );
      } else {
        setErrorMessage(
          'Não foi possível atualizar a senha. Verifique a conexão e tente novamente.',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (!initialized && !recoveryIssue) {
    return (
      <main className="page-shell">
        <p role="status">Verificando o link de recuperação…</p>
      </main>
    );
  }

  const showRequestForm = Boolean(recoveryIssue) || !session;

  return (
    <main className="page-shell">
      <section className="status-card auth-card" aria-labelledby="reset-title">
        <p className="eyebrow">Bingo Online</p>
        <h1 id="reset-title">
          {showRequestForm ? 'Recuperar senha' : 'Criar nova senha'}
        </h1>
        <p className="intro-copy">
          {showRequestForm
            ? 'Informe seu e-mail para receber um link seguro de recuperação.'
            : 'Escolha uma senha nova para sua conta.'}
        </p>

        {recoveryIssue && (
          <p className="form-message form-message--error" role="alert">
            {recoveryIssue}
          </p>
        )}

        {showRequestForm ? (
          <form
            className="auth-form"
            onSubmit={(event) => void handleRequestReset(event)}
          >
            <label className="form-field">
              <span>E-mail</span>
              <input
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            {errorMessage && (
              <p className="form-message form-message--error" role="alert">
                {errorMessage}
              </p>
            )}
            {notice && (
              <p className="form-message" role="status">
                {notice}
              </p>
            )}
            <button
              className="action-button auth-submit"
              disabled={busy || rateLimitCooldown > 0}
              type="submit"
            >
              {rateLimitCooldown > 0
                ? `Aguarde ${rateLimitCooldown}s`
                : busy
                  ? 'Enviando…'
                  : 'Enviar link de recuperação'}
            </button>
          </form>
        ) : (
          <form
            className="auth-form"
            onSubmit={(event) => void handleUpdatePassword(event)}
          >
            <label className="form-field">
              <span>Nova senha</span>
              <input
                autoComplete="new-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            <label className="form-field">
              <span>Confirme a nova senha</span>
              <input
                autoComplete="new-password"
                minLength={8}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                required
                type="password"
                value={passwordConfirmation}
              />
            </label>
            {errorMessage && (
              <p className="form-message form-message--error" role="alert">
                {errorMessage}
              </p>
            )}
            {notice && (
              <p className="form-message" role="status">
                {notice}
              </p>
            )}
            <button className="action-button auth-submit" disabled={busy} type="submit">
              {busy ? 'Atualizando…' : 'Atualizar senha'}
            </button>
          </form>
        )}

        <button
          className="text-button"
          onClick={() => onNavigate('/login', true)}
          type="button"
        >
          Voltar ao login
        </button>
      </section>
    </main>
  );
}
