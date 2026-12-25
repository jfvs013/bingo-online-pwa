import { useState, type FormEvent } from 'react';
import { audio } from '../../lib/audio';
import { tts } from '../../lib/tts';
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedCode = normalizeRoomCode(code);
    setErrorMessage('');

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
      setErrorMessage(getRoomErrorMessage(error, 'join'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="room-form" onSubmit={(event) => void handleSubmit(event)}>
      <h2>Entrar por código</h2>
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
      <button className="action-button" disabled={busy} type="submit">
        {busy ? 'Entrando…' : 'Entrar na sala'}
      </button>
    </form>
  );
}
