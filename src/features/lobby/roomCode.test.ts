import { describe, expect, it } from 'vitest';
import {
  createRoomInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
} from './roomCode';

describe('room codes', () => {
  it('uses the six-character alphabet and normalizes user input', () => {
    expect(ROOM_CODE_ALPHABET).toBe('ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    expect(normalizeRoomCode('  abc234 ')).toBe('ABC234');
    expect(isValidRoomCode('abc234')).toBe(true);
  });

  it('rejects invalid codes and creates an internal invite URL', () => {
    expect(isValidRoomCode('ABC01O')).toBe(false);
    expect(isValidRoomCode('ABC23')).toBe(false);
    expect(createRoomInviteUrl('abc234', 'https://bingo.example')).toBe(
      'https://bingo.example/room/ABC234',
    );
    expect(() => createRoomInviteUrl('bad-code', 'https://bingo.example'))
      .toThrow('Código de sala inválido.');
  });
});
