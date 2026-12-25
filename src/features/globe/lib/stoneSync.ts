import type { StoneDrawnEvent } from '../../../types/realtime';

export type StoneSyncAction = 'apply' | 'ignore' | 'refresh';

export function decodeStoneDrawnEvent(value: unknown): StoneDrawnEvent | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }

  const event = value as Record<string, unknown>;
  if (
    typeof event.round_id !== 'string' ||
    !Number.isInteger(event.number) ||
    typeof event.number !== 'number' ||
    event.number < 1 ||
    event.number > 90 ||
    !Number.isInteger(event.drawn_at_server_ms) ||
    typeof event.drawn_at_server_ms !== 'number' ||
    event.drawn_at_server_ms <= 0 ||
    !Number.isInteger(event.total_drawn) ||
    typeof event.total_drawn !== 'number' ||
    event.total_drawn < 1
  ) {
    return null;
  }

  return {
    round_id: event.round_id,
    number: event.number,
    drawn_at_server_ms: event.drawn_at_server_ms,
    total_drawn: event.total_drawn,
  };
}

export function classifyStoneEvent(
  event: StoneDrawnEvent,
  currentRoundId: string | null,
  currentTotalDrawn: number,
): StoneSyncAction {
  if (!currentRoundId) return 'refresh';
  if (event.round_id !== currentRoundId) return 'ignore';
  if (event.total_drawn <= currentTotalDrawn) return 'ignore';
  if (event.total_drawn > currentTotalDrawn + 1) return 'refresh';
  return 'apply';
}
