import { useEffect, useState, type FormEvent } from 'react';
import { mapError } from '../../lib/errors/mapError';
import { reportConnectionFailure } from '../../lib/network/connectionStore';
import {
  getAuthErrorMessage,
  isEmailConfirmationPending,
  resendConfirmationEmail,
  signInWithPassword,
  signUp,
} from './authService';

interface EmailAuthFormProps {
  onAuthenticated: () => void;
  onNavigate: (path: string, replace?: boolean) => void;
}

const CONFIRMATION_RESEND_COOLDOWN_SECONDS = 60;

export function EmailAuthForm({
  onAuthenticated,
  onNavigate,
}: EmailAuthFormProps) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [rateLimitCooldown, setRateLimitCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (resendCooldown === 0) return;
    const timer = window.setTimeout(
      () => setResendCooldown((remaining) => remaining - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (rateLimitCooldown === 0) return;
    const timer = window.setTimeout(
      () => setRateLimitCooldown((remaining) => remaining - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [rateLimitCooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');
    setResendFeedback('');

    const trimmedNickname = nickname.trim();
    if (mode === 'sign-up' && (trimmedNickname.length < 2 || trimmedNickname.length > 20)) {
      setErrorMessage('O apelido deve ter entre 2 e 20 caracteres.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'sign-up') {
        const session = await signUp(email, password, trimmedNickname);
        if (!session) {
          setConfirmationPending(true);
          setResendFeedback('');
          setNotice(
            'Conta criada. Confirme seu e-mail pelo link enviado antes de entrar. Se não encontrar a mensagem, confira o spam ou reenvie a confirmação.',
          );
          setMode('sign-in');
          return;
        }
      } else {
        await signInWithPassword(email, password);
      }
      onAuthenticated();
    } catch (error) {
      reportConnectionFailure(error);
      const mapped = mapError(error);
      if (mapped.tipo === 'limite') {
        setRateLimitCooldown(mapped.retryAfterSeconds);
      }
      if (isEmailConfirmationPending(error)) {
        setConfirmationPending(true);
        setResendFeedback('');
        setErrorMessage(
          'Seu e-mail ainda não foi confirmado. Use o link enviado para concluir a confirmação ou solicite outro.',
        );
      } else {
        setErrorMessage(mapped.tipo === 'desconhecido'
          ? getAuthErrorMessage(error, 'email')
          : mapped.mensagem);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleResendConfirmation() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || resendCooldown > 0) return;

    setResending(true);
    setResendFeedback('');
    setErrorMessage('');
    try {
      await resendConfirmationEmail(trimmedEmail);
      setResendFeedback(
        'Se este endereço tiver uma confirmação pendente, enviaremos outro e-mail. Confira também o spam.',
      );
      setResendCooldown(CONFIRMATION_RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      reportConnectionFailure(error);
      const mapped = mapError(error);
      if (mapped.tipo === 'limite') {
        setRateLimitCooldown(mapped.retryAfterSeconds);
      }
      setResendFeedback(mapped.mensagem);
    } finally {
      setResending(false);
    }
  }

  const signingUp = mode === 'sign-up';

  return (
    <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
      {signingUp && (
        <label className="form-field">
          <span>Apelido</span>
          <input
            autoComplete="nickname"
            maxLength={20}
            minLength={2}
            onChange={(event) => setNickname(event.target.value)}
            required
            value={nickname}
          />
        </label>
      )}
      <label className="form-field">
        <span>E-mail</span>
        <input
          autoComplete="email"
          onChange={(event) => {
            setEmail(event.target.value);
            setResendFeedback('');
          }}
          required
          type="email"
          value={email}
        />
      </label>
      <label className="form-field">
        <span>Senha</span>
        <input
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          minLength={signingUp ? 6 : undefined}
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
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
      {resendFeedback && (
        <p className="form-message" role="status">
          {resendFeedback}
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
          ? 'Aguarde…'
          : signingUp
            ? 'Criar conta'
            : 'Entrar com e-mail'}
      </button>
      <button
        className="text-button"
        disabled={busy}
        onClick={() => {
          setMode(signingUp ? 'sign-in' : 'sign-up');
          setErrorMessage('');
          setNotice('');
        }}
        type="button"
      >
        {signingUp ? 'Já tenho uma conta' : 'Criar conta com e-mail'}
      </button>
      {!signingUp && (
        <button
          className="text-button"
          disabled={busy || resending}
          onClick={() => onNavigate('/reset-password')}
          type="button"
        >
          Esqueci minha senha
        </button>
      )}
      {confirmationPending && !signingUp && (
        <button
          className="secondary-button"
          disabled={
            busy ||
            resending ||
            resendCooldown > 0 ||
            rateLimitCooldown > 0 ||
            !email.trim()
          }
          onClick={() => void handleResendConfirmation()}
          type="button"
        >
          {resending
            ? 'Reenviando…'
            : rateLimitCooldown > 0
              ? `Aguarde ${rateLimitCooldown}s`
              : resendCooldown > 0
              ? `Reenviar em ${resendCooldown}s`
              : 'Reenviar e-mail de confirmação'}
        </button>
      )}
    </form>
  );
}
