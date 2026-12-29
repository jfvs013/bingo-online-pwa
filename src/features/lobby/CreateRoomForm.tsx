import { useRef, useState, type FormEvent } from 'react';
import type { CreateRoomPayload } from '../../types/rpc';
import { ErrorNotice } from '../../app/ErrorNotice';
import { createRoom, getRoomErrorMessage } from './lobbyService';

interface CreateRoomFormProps {
  onCreated: (code: string) => void;
}

const initialConfig: CreateRoomPayload = {
  mode: '75',
  draw_mode: 'manual',
  max_players: 50,
  auto_interval_sec: 8,
  min_delay_sec: 5,
  history_count: 5,
  auto_mark: false,
};

export function CreateRoomForm({ onCreated }: CreateRoomFormProps) {
  const [config, setConfig] = useState(initialConfig);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [requestError, setRequestError] = useState<unknown>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setRequestError(null);

    if (
      config.max_players < 2 ||
      config.max_players > 50 ||
      config.min_delay_sec < 5 ||
      config.min_delay_sec > 60 ||
      config.auto_interval_sec < config.min_delay_sec ||
      config.auto_interval_sec > 120 ||
      config.history_count < 1 ||
      config.history_count > 6
    ) {
      setErrorMessage(
        'Revise a configuração: 2–50 jogadores, atraso de 5–60 s, intervalo igual ou maior que o atraso (até 120 s) e histórico de 1–6 pedras.',
      );
      return;
    }

    setBusy(true);
    try {
      const room = await createRoom(config);
      onCreated(room.code);
    } catch (error) {
      setRequestError(error);
    } finally {
      setBusy(false);
    }
  }

  function setNumber(
    field: 'max_players' | 'auto_interval_sec' | 'min_delay_sec' | 'history_count',
    value: string,
  ) {
    setConfig((current) => ({ ...current, [field]: Number(value) }));
  }

  return (
    <form
      className="room-form"
      onSubmit={(event) => void handleSubmit(event)}
      ref={formRef}
    >
      <h2>Criar uma sala</h2>
      <label className="form-field">
        <span>Modo</span>
        <select
          onChange={(event) =>
            setConfig((current) => ({
              ...current,
              mode: event.target.value === '90' ? '90' : '75',
            }))
          }
          value={config.mode}
        >
          <option value="75">Bingo 75</option>
          <option value="90">Bingo 90</option>
        </select>
      </label>
      <label className="form-field">
        <span>Sorteio</span>
        <select
          onChange={(event) =>
            setConfig((current) => ({
              ...current,
              draw_mode: event.target.value === 'auto' ? 'auto' : 'manual',
            }))
          }
          value={config.draw_mode}
        >
          <option value="manual">Manual</option>
          <option value="auto">Automático</option>
        </select>
      </label>
      <label className="form-field">
        <span>Máximo de jogadores (2–50)</span>
        <input
          max={50}
          min={2}
          onChange={(event) => setNumber('max_players', event.target.value)}
          required
          type="number"
          value={config.max_players}
        />
      </label>
      <div className="room-form-grid">
        <label className="form-field">
          <span>Atraso mínimo (5–60 s)</span>
          <input
            max={60}
            min={5}
            onChange={(event) => setNumber('min_delay_sec', event.target.value)}
            required
            type="number"
            value={config.min_delay_sec}
          />
        </label>
        <label className="form-field">
          <span>Intervalo automático (até 120 s)</span>
          <input
            max={120}
            min={config.min_delay_sec}
            onChange={(event) =>
              setNumber('auto_interval_sec', event.target.value)
            }
            required
            type="number"
            value={config.auto_interval_sec}
          />
        </label>
      </div>
      <label className="form-field">
        <span>Histórico recente (1–6)</span>
        <input
          max={6}
          min={1}
          onChange={(event) => setNumber('history_count', event.target.value)}
          required
          type="number"
          value={config.history_count}
        />
      </label>
      <label className="room-checkbox">
        <input
          checked={config.auto_mark}
          onChange={(event) =>
            setConfig((current) => ({
              ...current,
              auto_mark: event.target.checked,
            }))
          }
          type="checkbox"
        />
        <span>Marcar pedras automaticamente</span>
      </label>
      {errorMessage && (
        <p className="form-message form-message--error" role="alert">
          {errorMessage}
        </p>
      )}
      {requestError !== null && (
        <ErrorNotice
          error={requestError}
          message={getRoomErrorMessage(requestError, 'create')}
          onRateLimitChange={setRateLimited}
          onRetry={() => formRef.current?.requestSubmit()}
        />
      )}
      <button className="action-button" disabled={busy || rateLimited} type="submit">
        {busy ? 'Criando…' : 'Criar sala'}
      </button>
    </form>
  );
}
