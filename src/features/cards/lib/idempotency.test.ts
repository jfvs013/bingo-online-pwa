import { describe, expect, it } from 'vitest';
import { createIdempotencyKey } from './idempotency';

describe('claim idempotency keys', () => {
  it('creates a random 128-bit hexadecimal key without randomUUID', () => {
    const first = createIdempotencyKey();
    const second = createIdempotencyKey();

    expect(first).toMatch(/^[a-f0-9]{32}$/);
    expect(second).toMatch(/^[a-f0-9]{32}$/);
    expect(second).not.toBe(first);
  });
});
