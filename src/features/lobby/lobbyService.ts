import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  BingoMode,
  PlayerRole,
  RoomStatus,
} from '../../types/domain';
import type {
  CreateRoomPayload,
  CreateRoomResult,
  JoinRoomResult,
} from '../../types/rpc';

export interface LobbyPlayer {
  user_id: string;
  role: PlayerRole;
  nickname: string;
  avatar_url: string | null;
}

export interface LobbyRoom {
  id: string;
  code: string;
  host_id: string;
  max_players: number;
  mode: BingoMode;
  status: RoomStatus;
  players: LobbyPlayer[];
}

export async function createRoom(
  payload: CreateRoomPayload,
): Promise<CreateRoomResult> {
  const { data, error } = await getSupabaseClient().rpc('create_room', {
    payload,
  });
  if (error) throw error;
  return data;
}

export async function joinRoomByCode(code: string): Promise<JoinRoomResult> {
  const { data, error } = await getSupabaseClient().rpc('join_room_by_code', {
    code,
  });
  if (error) throw error;
  return data;
}

export async function getLobbyRoom(roomId: string): Promise<LobbyRoom> {
  const supabase = getSupabaseClient();
  const { data: room, error: roomError } = await supabase
    .from('rooms')
    .select('id,code,host_id,max_players,mode,status')
    .eq('id', roomId)
    .single();

  if (roomError) throw roomError;

  const { data: roomPlayers, error: playersError } = await supabase
    .from('room_players')
    .select('user_id,role')
    .eq('room_id', roomId)
    .eq('is_banned', false);

  if (playersError) throw playersError;

  const userIds = roomPlayers.map((player) => player.user_id);
  const profilesById = new Map<
    string,
    { nickname: string; avatar_url: string | null }
  >();

  if (userIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id,nickname,avatar_url')
      .in('id', userIds);

    if (profilesError) throw profilesError;
    for (const profile of profiles) {
      profilesById.set(profile.id, {
        nickname: profile.nickname,
        avatar_url: profile.avatar_url,
      });
    }
  }

  const players = roomPlayers.map((player) => {
    const profile = profilesById.get(player.user_id);
    if (!profile) {
      throw new Error('Não foi possível carregar todos os perfis da sala.');
    }
    return {
      user_id: player.user_id,
      role: player.role,
      ...profile,
    };
  });

  return { ...room, players };
}

export function getRoomErrorMessage(
  error: unknown,
  action: 'create' | 'join',
): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('not_authenticated')) {
    return 'Entre na sua conta antes de continuar.';
  }
  if (message.includes('invalid_config')) {
    return 'A configuração da sala é inválida. Revise os limites e tente novamente.';
  }
  if (message.includes('invalid_code')) {
    return 'O código deve ter 6 caracteres válidos.';
  }
  if (message.includes('room_not_found')) {
    return 'Não encontramos uma sala com esse código.';
  }
  if (message.includes('room_full')) {
    return 'Esta sala está cheia e não aceita mais jogadores.';
  }
  if (message.includes('player_banned')) {
    return 'Você não pode entrar nesta sala.';
  }
  if (message.includes('fetch') || error instanceof TypeError) {
    return 'Falha de conexão. Verifique a internet e tente novamente.';
  }
  return action === 'create'
    ? 'Não foi possível criar a sala agora. Tente novamente.'
    : 'Não foi possível entrar na sala agora. Tente novamente.';
}
