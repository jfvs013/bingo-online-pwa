import { getSupabaseClient } from '../../lib/supabase/client';
import { mapError } from '../../lib/errors/mapError';
import { retryIdempotent, withTimeout } from '../../lib/errors/retry';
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

async function getServerTimeSample(signal?: AbortSignal): Promise<{
  serverNowMs: number;
  clientStartMs: number;
  clientEndMs: number;
}> {
  const clientStartMs = Date.now();
  let query = getSupabaseClient().rpc('get_server_time_ms');
  if (signal) query = query.abortSignal(signal);
  const { data: serverNowMs, error } = await query;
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
  try {
    const data = await withTimeout(async (signal) => {
      const { data: result, error } = await getSupabaseClient()
        .rpc('draw_next_stone', { room_id: roomId, round_id: roundId })
        .abortSignal(signal);
      if (error) throw error;
      if (!result) throw new Error('O servidor não retornou a pedra sorteada.');
      return result;
    });
    reportConnectionSuccess();
    return data;
  } catch (error) {
    reportConnectionFailure(error);
    throw error;
  }
}

export async function setRoomStatus(
  roomId: string,
  status: RoomStatus,
): Promise<void> {
  try {
    await withTimeout(async (signal) => {
      const { error } = await getSupabaseClient()
        .rpc('set_room_status', { room_id: roomId, status })
        .abortSignal(signal);
      if (error) throw error;
    });
    reportConnectionSuccess();
  } catch (error) {
    reportConnectionFailure(error);
    throw error;
  }
}

export async function resetRound(roomId: string): Promise<ResetRoundResult> {
  try {
    const data = await withTimeout(async (signal) => {
      const { data: result, error } = await getSupabaseClient()
        .rpc('reset_round', { room_id: roomId })
        .abortSignal(signal);
      if (error) throw error;
      if (!result) throw new Error('O servidor não retornou a nova rodada.');
      return result;
    });
    reportConnectionSuccess();
    return data;
  } catch (error) {
    reportConnectionFailure(error);
    throw error;
  }
}

export async function getRoomSnapshot(
  roomId: string,
  signal?: AbortSignal,
): Promise<RoomSnapshot> {
  let query = getSupabaseClient().rpc('get_room_snapshot', {
    room_id: roomId,
  });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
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
  signal?: AbortSignal,
): Promise<RoomSyncData> {
  return retryIdempotent(
    async (attemptSignal) => {
      const [snapshot, timeSample] = await Promise.all([
        getRoomSnapshot(roomId, attemptSignal),
        getServerTimeSample(attemptSignal),
      ]);
      return {
        snapshot,
        serverOffsetMs: estimateServerOffset(
          timeSample.serverNowMs,
          timeSample.clientStartMs,
          timeSample.clientEndMs,
        ),
      };
    },
    { attempts: 2, signal },
  );
}

export function getDrawErrorMessage(error: unknown): string {
  return mapError(error).mensagem;
}
