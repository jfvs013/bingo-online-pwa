export type HapticEvent = 'mark' | 'stone' | 'bingo';

const patterns: Record<HapticEvent, number | number[]> = {
  mark: 12,
  stone: [18, 30, 18],
  bingo: [35, 40, 35, 40, 70],
};

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function vibrate(event: HapticEvent, enabled: boolean): boolean {
  if (!enabled || !isHapticsSupported()) return false;
  try {
    return navigator.vibrate(patterns[event]);
  } catch {
    return false;
  }
}
