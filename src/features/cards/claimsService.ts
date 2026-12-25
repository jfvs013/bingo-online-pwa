import { getSupabaseClient } from '../../lib/supabase/client';
import type { ClaimedMode } from '../../types/domain';
import type { ClaimBingoResult } from '../../types/rpc';

export async function claimBingo(
  roundId: string,
  cardId: string,
  claimedMode: ClaimedMode,
  idempotencyKey: string,
): Promise<ClaimBingoResult> {
  const { data, error } = await getSupabaseClient().rpc('claim_bingo', {
    round_id: roundId,
    card_id: cardId,
    claimed_mode: claimedMode,
    idempotency_key: idempotencyKey,
  });

  if (error) throw error;
  if (!data) throw new Error('O servidor não retornou o resultado do BINGO.');
  return data;
}

export function getClaimErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('not_authenticated')) {
    return 'Entre novamente para conferir sua cartela.';
  }
  if (message.includes('not_room_member') || message.includes('player_banned')) {
    return 'Você não tem mais acesso a esta sala.';
  }
  if (message.includes('card_not_owned')) {
    return 'Esta cartela não pertence a você ou não é desta rodada.';
  }
  if (message.includes('mode_disabled')) {
    return 'Este tipo de BINGO não está habilitado nesta sala.';
  }
  if (message.includes('round_not_current')) {
    return 'A rodada mudou. Atualize a sala antes de tentar novamente.';
  }
  if (message.includes('round_not_claimable')) {
    return 'Esta rodada não está aceitando conferências.';
  }
  if (message.includes('too_many_claims')) {
    return 'Aguarde alguns segundos antes de conferir novamente.';
  }
  if (message.includes('fetch') || error instanceof TypeError) {
    return 'Falha de conexão. Tente novamente; o mesmo envio será reutilizado.';
  }
  return 'Não foi possível conferir o BINGO. Tente novamente.';
}

export function getClaimResultMessage(result: ClaimBingoResult): string {
  if (result.valid) return 'BINGO confirmado!';
  if (result.reason === 'no_slot_left') {
    return 'Esta rodada já atingiu o limite de vencedores deste tipo.';
  }
  return 'Cartela incompleta. Continue jogando e tente novamente.';
}
