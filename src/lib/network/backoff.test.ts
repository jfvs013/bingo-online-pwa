import { describe, expect, it } from 'vitest';
import { getReconnectDelay } from './backoff';

describe('reconnect backoff', () => {
  it('uses exponential delays with deterministic jitter', () => {
    expect(getReconnectDelay(0, () => 0.5)).toBe(1_000);
    expect(getReconnectDelay(1, () => 0.5)).toBe(2_000);
    expect(getReconnectDelay(3, () => 0.5)).toBe(8_000);
  });

  it('applies jitter without exceeding the 30-second ceiling', () => {
    expect(getReconnectDelay(0, () => 0)).toBe(500);
    expect(getReconnectDelay(0, () => 1)).toBe(1_500);
    expect(getReconnectDelay(20, () => 1)).toBe(30_000);
  });
});
