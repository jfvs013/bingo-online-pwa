import { describe, expect, it } from 'vitest';
import {
  MAX_AVATAR_BYTES,
  validateAvatarFile,
} from './avatarImage';

describe('validateAvatarFile', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp'])(
    'accepts %s',
    (type) => {
      expect(() => validateAvatarFile(new File(['image'], 'avatar', { type })))
        .not.toThrow();
    },
  );

  it('rejects unsupported image types including HEIC', () => {
    expect(() =>
      validateAvatarFile(new File(['image'], 'avatar.heic', { type: 'image/heic' })),
    ).toThrow('PNG, JPEG ou WebP');
  });

  it('rejects images larger than 2 MB', () => {
    const oversized = new File(
      [new Uint8Array(MAX_AVATAR_BYTES + 1)],
      'large.jpg',
      { type: 'image/jpeg' },
    );
    expect(() => validateAvatarFile(oversized)).toThrow('no máximo 2 MB');
  });
});
