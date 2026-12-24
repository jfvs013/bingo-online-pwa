import { describe, expect, it } from 'vitest';
import { getSafeRedirect } from './redirect';

describe('getSafeRedirect', () => {
  it('preserves an internal room destination and its query', () => {
    expect(getSafeRedirect('/room/ABC234?round=2')).toBe(
      '/room/ABC234?round=2',
    );
  });

  it.each([
    'https://evil.example/steal',
    '//evil.example/steal',
    '/\\evil.example',
    'javascript:alert(1)',
    '',
  ])('uses the fallback for an unsafe destination: %s', (value) => {
    expect(getSafeRedirect(value, '/profile')).toBe('/profile');
  });
});
