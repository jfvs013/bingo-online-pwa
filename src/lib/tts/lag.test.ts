import { describe, expect, it } from 'vitest';
import { estimateServerOffset, shouldSpeakStone } from './lag';

describe('TTS timing', () => {
  it('estimates the server clock offset from the request midpoint', () => {
    expect(estimateServerOffset(1200, 1000, 1100)).toBe(150);
  });

  it('skips speech when a stone arrived too late', () => {
    expect(shouldSpeakStone(1000, 0, 10, 8001)).toBe(false);
    expect(shouldSpeakStone(1000, 0, 10, 7000)).toBe(true);
  });

  it('accounts for the server offset when deciding whether to speak', () => {
    expect(shouldSpeakStone(1000, 2000, 10, 6001)).toBe(false);
  });

  it('rejects a non-finite timing sample and accepts the exact lag threshold', () => {
    expect(shouldSpeakStone(1000, 0, 10, Number.NaN)).toBe(false);
    expect(shouldSpeakStone(1000, 0, 10, 8000)).toBe(true);
  });
});
