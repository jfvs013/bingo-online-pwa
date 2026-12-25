export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidRoomCode(value: string): boolean {
  return ROOM_CODE_PATTERN.test(normalizeRoomCode(value));
}

export function createRoomInviteUrl(code: string, origin: string): string {
  const normalizedCode = normalizeRoomCode(code);
  if (!isValidRoomCode(normalizedCode)) {
    throw new Error('Código de sala inválido.');
  }
  const baseUrl = new URL(origin);
  return new URL(`/room/${normalizedCode}`, baseUrl.origin).toString();
}
