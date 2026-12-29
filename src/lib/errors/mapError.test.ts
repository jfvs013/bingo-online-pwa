import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mapError } from './mapError';

describe('mapError', () => {
  beforeEach(() => vi.stubGlobal('navigator', { onLine: true }));
  afterEach(() => vi.unstubAllGlobals());

  it('classifies by HTTP status without exposing the server message', () => {
    expect(mapError({ status: 429, message: 'internal detail', headers: { 'Retry-After': '12' } })).toEqual({
      tipo: 'limite',
      mensagem: 'Muitas tentativas em pouco tempo. Aguarde antes de tentar novamente.',
      acao: 'aguardar',
      retryAfterSeconds: 12,
    });
    expect(mapError({ status: 401, message: 'sensitive backend details' })).toMatchObject({
      tipo: 'sessao-expirada',
      acao: 'entrar',
    });
  });

  it('maps stable RPC rule codes and keeps unknown errors friendly', () => {
    expect(mapError({ code: 'P0001', message: 'room_full' })).toMatchObject({
      tipo: 'regra',
      mensagem: 'Esta sala está cheia e não aceita mais jogadores.',
    });
    expect(mapError(new Error('database connection: private detail')).mensagem).toBe(
      'Não foi possível concluir a solicitação. Tente novamente.',
    );
  });

  it('classifies timeout errors without parsing their messages', () => {
    const error = new Error('request took too long');
    error.name = 'TimeoutError';
    expect(mapError(error)).toMatchObject({ tipo: 'timeout', acao: 'tentar-novamente' });
  });
});
