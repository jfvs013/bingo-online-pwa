import { useCallback, useRef, useState } from 'react';
import { useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ClaimedMode } from '../../types/domain';
import type { ClaimBingoResult } from '../../types/rpc';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from '../../lib/network/connectionStore';
import { useConnectionStatus } from '../../lib/network/useConnectionStatus';
import { claimBingo } from './claimsService';
import { createIdempotencyKey } from './lib/idempotency';
import { mapError } from '../../lib/errors/mapError';

type ClaimAttempt = {
  mode: ClaimedMode;
  key: string;
};

function attemptStorageKey(
  userId: string,
  roundId: string,
  cardId: string,
  mode: ClaimedMode,
): string {
  return `bingo:claim:${userId}:${roundId}:${cardId}:${mode}`;
}

function readAttempt(
  userId: string,
  roundId: string,
  cardId: string,
  mode: ClaimedMode,
): ClaimAttempt | null {
  try {
    const key = window.localStorage.getItem(
      attemptStorageKey(userId, roundId, cardId, mode),
    );
    return key ? { mode, key } : null;
  } catch {
    return null;
  }
}

function saveAttempt(
  userId: string,
  roundId: string,
  cardId: string,
  attempt: ClaimAttempt,
): void {
  try {
    window.localStorage.setItem(
      attemptStorageKey(userId, roundId, cardId, attempt.mode),
      attempt.key,
    );
  } catch {
    return;
  }
}

function clearAttempt(
  userId: string,
  roundId: string,
  cardId: string,
  mode: ClaimedMode,
): void {
  try {
    window.localStorage.removeItem(
      attemptStorageKey(userId, roundId, cardId, mode),
    );
  } catch {
    return;
  }
}

export function useClaim(
  roundId: string,
  cardId: string,
  userId: string,
  onSuccess: (result: ClaimBingoResult, mode: ClaimedMode) => void,
) {
  const attemptRef = useRef<ClaimAttempt | null>(null);
  const [keyError, setKeyError] = useState<Error | null>(null);
  const [retryOnReconnect, setRetryOnReconnect] = useState(false);
  const connectionStatus = useConnectionStatus();
  useEffect(() => {
    if (attemptRef.current) return;
    attemptRef.current =
      readAttempt(userId, roundId, cardId, 'line') ??
      readAttempt(userId, roundId, cardId, 'full_card');
    if (attemptRef.current) setRetryOnReconnect(true);
  }, [cardId, roundId, userId]);
  const mutation = useMutation({
    mutationFn: (attempt: ClaimAttempt) =>
      claimBingo(roundId, cardId, attempt.mode, attempt.key),
    onSuccess: (result, attempt) => {
      attemptRef.current = null;
      clearAttempt(userId, roundId, cardId, attempt.mode);
      reportConnectionSuccess();
      setKeyError(null);
      setRetryOnReconnect(false);
      onSuccess(result, attempt.mode);
    },
    onError: (error) => {
      reportConnectionFailure(error);
      const errorType = mapError(error).tipo;
      if (errorType === 'offline' || errorType === 'timeout') {
        setRetryOnReconnect(true);
      }
    },
  });
  const { mutate } = mutation;

  const submit = useCallback(
    (mode: ClaimedMode) => {
      setKeyError(null);
      try {
        const existing = attemptRef.current;
        const attempt =
          existing?.mode === mode
            ? existing
            : readAttempt(userId, roundId, cardId, mode) ?? {
                mode,
                key: createIdempotencyKey(),
              };
        attemptRef.current = attempt;
        saveAttempt(userId, roundId, cardId, attempt);
        mutate(attempt);
      } catch (error) {
        setKeyError(
          error instanceof Error
            ? error
            : new Error('Não foi possível criar uma chave segura.'),
        );
      }
    },
    [cardId, mutate, roundId, userId],
  );

  const retry = useCallback(() => {
    if (attemptRef.current) mutate(attemptRef.current);
  }, [mutate]);

  useEffect(() => {
    if (
      connectionStatus === 'online' &&
      retryOnReconnect &&
      attemptRef.current
    ) {
      setRetryOnReconnect(false);
      mutate(attemptRef.current);
    }
  }, [connectionStatus, mutate, retryOnReconnect]);

  return {
    canRetry: attemptRef.current !== null,
    data: mutation.data,
    error: keyError ?? mutation.error,
    isError: mutation.isError || keyError !== null,
    isPending: mutation.isPending,
    retry,
    submit,
  };
}
