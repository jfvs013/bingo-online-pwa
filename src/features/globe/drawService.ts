import { getSupabaseClient } from '../../lib/supabase/client';
import {
  reportConnectionFailure,
  reportConnectionSuccess,
} from '../../lib/network/connectionStore';
import { estimateServerOffset } from '../../lib/tts/lag';
import type { RoomStatus } from '../../types/domain';
import type { StoneDrawnEvent } from '../../types/realtime';
import type { ResetRoundResult, RoomSnapshot } from '../../types/rpc';

export interface RoomSyncData {
  snapshot: RoomSnapshot;
  serverOffsetMs: number;
}

async function getServerTimeSample(): Promise<{
  serverNowMs: number;
  clientStartMs: number;
  clientEndMs: number;
}> {
  const clientStartMs = Date.now();
  const { data: serverNowMs, error } = await getSupabaseClient().rpc(
    'get_server_time_ms',
  );
  const clientEndMs = Date.now();
  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
  if (typeof serverNowMs !== 'number' || !Number.isFinite(serverNowMs)) {
    throw new Error('O servidor retornou um horário inválido.');
  }

  return { serverNowMs, clientStartMs, clientEndMs };
}

export async function drawNextStone(
  roomId: string,
  roundId: string,
): Promise<StoneDrawnEvent> {
  const { data, error } = await getSupabaseClient().rpc('draw_next_stone', {
    room_id: roomId,
    round_id: roundId,
  });
  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
  if (!data) throw new Error('O servidor não retornou a pedra sorteada.');
  return data;
}

export async function setRoomStatus(
  roomId: string,
  status: RoomStatus,
): Promise<void> {
  const { error } = await getSupabaseClient().rpc('set_room_status', {
    room_id: roomId,
    status,
  });
  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
}

export async function resetRound(roomId: string): Promise<ResetRoundResult> {
  const { data, error } = await getSupabaseClient().rpc('reset_round', {
    room_id: roomId,
  });
  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
  if (!data) throw new Error('O servidor não retornou a nova rodada.');
  return data;
}

export async function getRoomSnapshot(roomId: string): Promise<RoomSnapshot> {
  const { data, error } = await getSupabaseClient().rpc('get_room_snapshot', {
    room_id: roomId,
  });
  if (error) {
    reportConnectionFailure(error);
    throw error;
  }
  reportConnectionSuccess();
  if (!data) throw new Error('O servidor não retornou o estado da rodada.');
  return data;
}

export async function getRoomSyncData(
  roomId: string,
): Promise<RoomSyncData> {
  const [snapshot, timeSample] = await Promise.all([
    getRoomSnapshot(roomId),
    getServerTimeSample(),
  ]);

  return {
    snapshot,
    serverOffsetMs: estimateServerOffset(
      timeSample.serverNowMs,
      timeSample.clientStartMs,
      timeSample.clientEndMs,
    ),
  };
}

export function getDrawErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('not_authenticated')) {
    return 'Entre novamente para controlar esta rodada.';
  }
  if (message.includes('not_host')) {
    return 'Somente o host pode controlar esta rodada.';
  }
  if (message.includes('draw_too_soon')) {
    return 'Aguarde o intervalo mínimo antes do próximo sorteio.';
  }
  if (message.includes('round_not_playing')) {
    return 'A rodada não está em andamento.';
  }
  if (message.includes('no_numbers_left')) {
    return 'Todos os números desta modalidade já foram sorteados.';
  }
  if (message.includes('invalid_status_transition')) {
    return 'Essa mudança de estado não é permitida.';
  }
  if (message.includes('round_not_found') || message.includes('room_not_found')) {
    return 'Não foi possível localizar a rodada ou sala atual.';
  }
  if (message.includes('fetch') || error instanceof TypeError) {
    return 'Falha de conexão. Verifique a internet e tente novamente.';
  }
  return 'Não foi possível atualizar a rodada. Tente novamente.';
}
