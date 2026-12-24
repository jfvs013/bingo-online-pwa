import { describe, expect, it } from 'vitest';
import { ROOM_STATUSES } from './domain';

describe('domain contracts', () => {
  it('uses the unified room and round statuses', () => {
    expect(ROOM_STATUSES).toEqual(['lobby', 'playing', 'paused', 'finished']);
  });
});
