import { describe, expect, it } from 'vitest';
import { toggleMark } from './marks';

describe('toggleMark', () => {
  it('adds and sorts a number', () => {
    expect(toggleMark([25, 4], 13)).toEqual([4, 13, 25]);
  });

  it('removes an existing number without changing other marks', () => {
    expect(toggleMark([4, 13, 25], 13)).toEqual([4, 25]);
  });
});
