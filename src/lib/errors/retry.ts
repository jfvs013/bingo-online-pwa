import { isRetryableErrorType, mapError } from './mapError';

const DEFAULT_TIMEOUT_MS = 10_000;

export interface RetryOptions {
  attempts?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function abortError(): Error {
  const error = new Error('A solicitação foi cancelada.');
  error.name = 'AbortError';
  return error;
}

export async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  parentSignal?: AbortSignal,
): Promise<T> {
  if (parentSignal?.aborted) throw abortError();
  const controller = new AbortController();
  const abortFromParent = () => controller.abort();
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });

  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
      const error = new Error('A solicitação excedeu o tempo limite.');
      error.name = 'TimeoutError';
      reject(error);
    }, timeoutMs);
  });

  try {
    return await Promise.race([operation(controller.signal), timeout]);
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error('A solicitação excedeu o tempo limite.');
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
}

export async function retryIdempotent<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const attempts = Math.max(1, Math.floor(options.attempts ?? 2));
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (options.signal?.aborted) throw abortError();
    try {
      return await withTimeout(
        operation,
        options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        options.signal,
      );
    } catch (error) {
      lastError = error;
      const mapped = mapError(error);
      if (
        attempt === attempts ||
        !isRetryableErrorType(mapped.tipo) ||
        (mapped.tipo === 'offline' &&
          typeof navigator !== 'undefined' &&
          !navigator.onLine)
      ) {
        throw error;
      }
    }
  }

  throw lastError;
}
