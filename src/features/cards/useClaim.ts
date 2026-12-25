import { useCallback, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ClaimedMode } from '../../types/domain';
import type { ClaimBingoResult } from '../../types/rpc';
import { claimBingo } from './claimsService';
import { createIdempotencyKey } from './lib/idempotency';

type ClaimAttempt = {
  mode: ClaimedMode;
  key: string;
};

export function useClaim(
  roundId: string,
  cardId: string,
  onSuccess: (result: ClaimBingoResult, mode: ClaimedMode) => void,
) {
  const attemptRef = useRef<ClaimAttempt | null>(null);
  const [keyError, setKeyError] = useState<Error | null>(null);
  const mutation = useMutation({
    mutationFn: (attempt: ClaimAttempt) =>
      claimBingo(roundId, cardId, attempt.mode, attempt.key),
    onSuccess: (result, attempt) => {
      attemptRef.current = null;
      setKeyError(null);
      onSuccess(result, attempt.mode);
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
            : { mode, key: createIdempotencyKey() };
        attemptRef.current = attempt;
        mutate(attempt);
      } catch (error) {
        setKeyError(
          error instanceof Error
            ? error
            : new Error('Não foi possível criar uma chave segura.'),
        );
      }
    },
    [mutate],
  );

  const retry = useCallback(() => {
    if (attemptRef.current) mutate(attemptRef.current);
  }, [mutate]);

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
