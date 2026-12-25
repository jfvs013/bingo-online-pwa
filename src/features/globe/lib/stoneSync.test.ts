import { describe, expect, it } from 'vitest';
import {
  classifyStoneEvent,
  decodeStoneDrawnEvent,
} from './stoneSync';
import type { StoneDrawnEvent } from '../../../types/realtime';

const event: StoneDrawnEvent = {
  round_id: 'round-1',
  number: 42,
  drawn_at_server_ms: 1000,
  total_drawn: 3,
};

describe('stone synchronization', () => {
  it('applies only the next event for the current round', () => {
    expect(classifyStoneEvent(event, 'round-1', 2)).toBe('apply');
  });

  it('ignores duplicates and events from a different round', () => {
    expect(classifyStoneEvent(event, 'round-1', 3)).toBe('ignore');
    expect(classifyStoneEvent(event, 'round-2', 2)).toBe('ignore');
  });

  it('requests a snapshot when the event sequence has a gap', () => {
    expect(classifyStoneEvent(event, 'round-1', 1)).toBe('refresh');
    expect(classifyStoneEvent(event, null, 0)).toBe('refresh');
  });

  it('rejects malformed server event payloads', () => {
    expect(decodeStoneDrawnEvent(event)).toEqual(event);
    expect(decodeStoneDrawnEvent({ ...event, total_drawn: 0 })).toBeNull();
    expect(decodeStoneDrawnEvent({ ...event, number: '42' })).toBeNull();
  });
});
