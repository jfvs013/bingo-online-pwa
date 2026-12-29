import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHapticsSupported, vibrate } from './index';

describe('haptics', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not request vibration when disabled', () => {
    const vibrateSpy = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', { vibrate: vibrateSpy });

    expect(vibrate('mark', false)).toBe(false);
    expect(vibrateSpy).not.toHaveBeenCalled();
  });

  it('uses the short marking pattern when supported', () => {
    const vibrateSpy = vi.fn().mockReturnValue(true);
    vi.stubGlobal('navigator', { vibrate: vibrateSpy });

    expect(isHapticsSupported()).toBe(true);
    expect(vibrate('mark', true)).toBe(true);
    expect(vibrateSpy).toHaveBeenCalledWith(12);
  });

  it('reports unsupported devices without throwing', () => {
    vi.stubGlobal('navigator', {});

    expect(isHapticsSupported()).toBe(false);
    expect(() => vibrate('stone', true)).not.toThrow();
    expect(vibrate('stone', true)).toBe(false);
  });
});
