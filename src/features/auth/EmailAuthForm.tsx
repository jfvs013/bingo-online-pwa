import { useState, type FormEvent } from 'react';
import {
  getAuthErrorMessage,
  signInWithPassword,
  signUp,
} from './authService';

interface EmailAuthFormProps {
  onAuthenticated: () => void;
}

export function EmailAuthForm({ onAuthenticated }: EmailAuthFormProps) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setNotice('');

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
          setNotice('Conta criada. Confira seu e-mail para confirmar o cadastro e depois entre.');
          setMode('sign-in');
          return;
        }
      } else {
        await signInWithPassword(email, password);
      }
      onAuthenticated();
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, 'email'));
    } finally {
      setBusy(false);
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
          onChange={(event) => setEmail(event.target.value)}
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
      <button className="action-button auth-submit" disabled={busy} type="submit">
        {busy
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
    </form>
  );
}
