import { getSupabaseClient } from '../../lib/supabase/client';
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
  const { data, error } = await getSupabaseClient().rpc('generate_card', {
    round_id: roundId,
  });

  if (error) throw error;
  reportConnectionSuccess();
  return toMyCard(data);
}

export async function updateCardMarks(
  cardId: string,
  markedNumbers: number[],
): Promise<MyCard> {
  const { data, error } = await getSupabaseClient()
    .from('cards')
    .update({ marked_numbers: markedNumbers })
    .eq('id', cardId)
    .select('id,round_id,card_index,grid,marked_numbers')
    .maybeSingle();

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
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('not_authenticated')) {
    return 'Entre na sua conta novamente para carregar a cartela.';
  }
  if (message.includes('room_not_member') || message.includes('player_banned')) {
    return 'Você não tem mais acesso à cartela desta sala.';
  }
  if (message.includes('round_finished') || message.includes('round_not_current')) {
    return 'Esta rodada não está mais aceitando cartelas.';
  }
  if (message.includes('card_generation_failed')) {
    return 'Não foi possível gerar uma cartela única. Tente novamente.';
  }
  if (message.includes('fetch') || error instanceof TypeError) {
    return 'Falha de conexão. Verifique a internet e tente novamente.';
  }
  return 'Não foi possível carregar ou salvar a cartela. Tente novamente.';
}
