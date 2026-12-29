import { useRef, useState, type FormEvent } from 'react';
import { audio } from '../../lib/audio';
import { tts } from '../../lib/tts';
import { ErrorNotice } from '../../app/ErrorNotice';
import { isValidRoomCode, normalizeRoomCode } from './roomCode';
import { getRoomErrorMessage, joinRoomByCode } from './lobbyService';

interface JoinRoomFormProps {
  isAuthenticated: boolean;
  onNavigate: (path: string, replace?: boolean) => void;
}

export function JoinRoomForm({
  isAuthenticated,
  onNavigate,
}: JoinRoomFormProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [requestError, setRequestError] = useState<unknown>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedCode = normalizeRoomCode(code);
    setErrorMessage('');
    setRequestError(null);

    if (!isValidRoomCode(normalizedCode)) {
      setErrorMessage('Informe um código de sala válido com 6 caracteres.');
      return;
    }

    if (!isAuthenticated) {
      onNavigate(`/login?next=${encodeURIComponent(`/room/${normalizedCode}`)}`);
      return;
    }

    void tts.unlock();
    void audio.unlock();
    setBusy(true);
    try {
      await joinRoomByCode(normalizedCode);
      onNavigate(`/room/${normalizedCode}`);
    } catch (error) {
      setRequestError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="room-form"
      onSubmit={(event) => void handleSubmit(event)}
      ref={formRef}
    >
      <h2>Entrar em sala</h2>
      <label className="form-field">
        <span>Código da sala</span>
        <input
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={6}
          onChange={(event) => setCode(event.target.value)}
          placeholder="ABC234"
          required
          value={code}
        />
      </label>
      {errorMessage && (
        <p className="form-message form-message--error" role="alert">
          {errorMessage}
        </p>
      )}
      {requestError !== null && (
        <ErrorNotice
          error={requestError}
          message={getRoomErrorMessage(requestError, 'join')}
          onRateLimitChange={setRateLimited}
          onRetry={() => formRef.current?.requestSubmit()}
        />
      )}
      <button className="action-button" disabled={busy || rateLimited} type="submit">
        {busy ? 'Entrando…' : 'Entrar na sala'}
      </button>
    </form>
  );
}
