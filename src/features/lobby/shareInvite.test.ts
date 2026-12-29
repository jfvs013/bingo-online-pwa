import { describe, expect, it, vi } from 'vitest';
import { getInviteShareData, shareInvite } from './shareInvite';

describe('convite compartilhado', () => {
  it('inclui o PNG somente quando o navegador aceita compartilhar arquivos', () => {
    const file = new File(['imagem'], 'convite.png', { type: 'image/png' });
    const api = { canShare: vi.fn(() => true) };
    const result = getInviteShareData('ABC234', 'https://bingo.test/room/ABC234', file, api);

    expect(api.canShare).toHaveBeenCalledWith(
      expect.objectContaining({ files: [file] }),
    );
    expect(result.files).toEqual([file]);
  });

  it('compartilha apenas o link se arquivos não forem aceitos', () => {
    const file = new File(['imagem'], 'convite.png', { type: 'image/png' });
    const result = getInviteShareData(
      'ABC234',
      'https://bingo.test/room/ABC234',
      file,
      { canShare: () => false },
    );

    expect(result.files).toBeUndefined();
    expect(result.url).toBe('https://bingo.test/room/ABC234');
  });

  it('trata o cancelamento pelo usuário como resultado normal', async () => {
    const share = vi.fn().mockRejectedValue(
      Object.assign(new Error('cancelled'), { name: 'AbortError' }),
    );

    await expect(
      shareInvite('ABC234', 'https://bingo.test/room/ABC234', null, { share }),
    ).resolves.toBe('cancelled');
  });
});
