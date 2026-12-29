import { useEffect, useState } from 'react';
import { mapError } from '../lib/errors/mapError';

interface ErrorNoticeProps {
  error: unknown;
  message?: string;
  onRetry?: () => void;
  onLogin?: () => void;
  onRateLimitChange?: (blocked: boolean) => void;
}

export function ErrorNotice({
  error,
  message,
  onRetry,
  onLogin,
  onRateLimitChange,
}: ErrorNoticeProps) {
  const mapped = mapError(error);
  const retryAfterSeconds =
    mapped.tipo === 'limite' ? mapped.retryAfterSeconds : 0;
  const [remaining, setRemaining] = useState(retryAfterSeconds);

  useEffect(() => {
    setRemaining(retryAfterSeconds);
  }, [error, mapped.tipo, retryAfterSeconds]);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const retryDisabled = mapped.tipo === 'limite' && remaining > 0;
  useEffect(() => {
    onRateLimitChange?.(retryDisabled);
  }, [onRateLimitChange, retryDisabled]);
  const recovery =
    mapped.acao === 'entrar' ? onLogin : onRetry;
  const actionLabel =
    mapped.acao === 'entrar'
      ? 'Entrar novamente'
      : retryDisabled
        ? `Tente novamente em ${remaining}s`
        : 'Tentar novamente';

  return (
    <div className="error-notice">
      <p className="form-message form-message--error" role="alert">
        {message ?? mapped.mensagem}
      </p>
      {recovery && mapped.acao !== 'nenhuma' && (
        <button
          className="secondary-button"
          disabled={retryDisabled}
          onClick={recovery}
          type="button"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
