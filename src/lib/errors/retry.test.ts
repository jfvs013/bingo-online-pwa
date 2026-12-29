import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryIdempotent, withTimeout } from './retry';

describe('retry utilities', () => {
  beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries an idempotent operation after a temporary network failure', async () => {
    const operation = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce('snapshot');

    await expect(retryIdempotent(operation, { timeoutMs: 1000 })).resolves.toBe(
      'snapshot',
    );
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('does not retry a rule failure', async () => {
    const operation = vi.fn<(signal: AbortSignal) => Promise<never>>().mockRejectedValue({
      code: 'P0001',
      message: 'room_full',
    });

    await expect(retryIdempotent(operation)).rejects.toMatchObject({
      message: 'room_full',
    });
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('aborts an operation when its timeout expires', async () => {
    vi.useFakeTimers();
    const operation = vi.fn(
      (signal: AbortSignal) =>
        new Promise<string>((_, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = withTimeout(operation, 50);
    const assertion = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
    expect(operation.mock.calls[0][0].aborted).toBe(true);
  });
});
