import { getSupabaseClient } from '../../lib/supabase/client';
import { mapError } from '../../lib/errors/mapError';
import { withTimeout } from '../../lib/errors/retry';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from '../../lib/network/connectionStore';
import type { CardGrid } from '../../types/domain';
import type { GeneratedCard } from '../../types/rpc';
import { validateGrid } from './lib/validateGrid';

export type MyCard = {
  id: string;
  round_id: string;
  card_index: number;
  grid: CardGrid;
  marked_numbers: number[];
};

function toMyCard(card: GeneratedCard): MyCard {
  return {
    id: card.id,
    round_id: card.round_id,
    card_index: card.card_index,
    grid: validateGrid(card.grid),
    marked_numbers: card.marked_numbers,
  };
}

export async function getMyCard(roundId: string): Promise<MyCard | null> {
  const { data, error } = await getSupabaseClient()
    .from('cards')
    .select('id,round_id,card_index,grid,marked_numbers')
    .eq('round_id', roundId)
    .eq('card_index', 1)
    .maybeSingle();

  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
  if (!data) return null;

  return {
    id: data.id,
    round_id: data.round_id,
    card_index: data.card_index,
    grid: validateGrid(data.grid),
    marked_numbers: data.marked_numbers,
  };
}

export async function generateCard(roundId: string): Promise<MyCard> {
  const data = await withTimeout(async (signal) => {
    const { data: result, error } = await getSupabaseClient()
      .rpc('generate_card', { round_id: roundId })
      .abortSignal(signal);

    if (error) throw error;
    return result;
  });
  reportConnectionSuccess();
  return toMyCard(data);
}

export async function updateCardMarks(
  cardId: string,
  markedNumbers: number[],
): Promise<MyCard> {
  const { data, error } = await withTimeout(async (signal) =>
    await getSupabaseClient()
      .from('cards')
      .update({ marked_numbers: markedNumbers })
      .eq('id', cardId)
      .select('id,round_id,card_index,grid,marked_numbers')
      .abortSignal(signal)
      .maybeSingle()
  );

  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  if (!data) {
    throw new Error(
      'O servidor não confirmou a atualização da cartela; verifique sua permissão na sala.',
    );
  }
  reportConnectionSuccess();
  return {
    id: data.id,
    round_id: data.round_id,
    card_index: data.card_index,
    grid: validateGrid(data.grid),
    marked_numbers: data.marked_numbers,
  };
}

export function getCardErrorMessage(error: unknown): string {
  return mapError(error).mensagem;
}
