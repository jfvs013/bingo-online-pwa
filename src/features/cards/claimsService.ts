import { getSupabaseClient } from '../../lib/supabase/client';
import { mapError } from '../../lib/errors/mapError';
import { withTimeout } from '../../lib/errors/retry';
import type { ClaimedMode } from '../../types/domain';
import type { ClaimBingoResult } from '../../types/rpc';

export async function claimBingo(
  roundId: string,
  cardId: string,
  claimedMode: ClaimedMode,
  idempotencyKey: string,
): Promise<ClaimBingoResult> {
  const data = await withTimeout(async (signal) => {
    const { data: result, error } = await getSupabaseClient()
      .rpc('claim_bingo', {
        round_id: roundId,
        card_id: cardId,
        claimed_mode: claimedMode,
        idempotency_key: idempotencyKey,
      })
      .abortSignal(signal);

    if (error) throw error;
    return result;
  });
  if (!data) throw new Error('O servidor não retornou o resultado do BINGO.');
  return data;
}

export function getClaimErrorMessage(error: unknown): string {
  return mapError(error).mensagem;
}

export function getClaimResultMessage(result: ClaimBingoResult): string {
  if (result.valid) return 'BINGO confirmado!';
  if (result.reason === 'no_slot_left') {
    return 'Esta rodada já atingiu o limite de vencedores deste tipo.';
  }
  return 'Cartela incompleta. Continue jogando e tente novamente.';
}
