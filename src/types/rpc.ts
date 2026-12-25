import type { CardGrid, Json, WinMode } from './domain';

export type CreateRoomPayload = {
  mode: '75' | '90';
  draw_mode: 'manual' | 'auto';
  max_players: number;
  auto_interval_sec: number;
  min_delay_sec: number;
  history_count: number;
  auto_mark: boolean;
};

export type CreateRoomResult = {
  room_id: string;
  code: string;
  round_id: string;
};

export type JoinRoomResult = {
  room_id: string;
  role: 'host' | 'player';
  already_member: boolean;
};

export type GeneratedCard = {
  id: string;
  round_id: string;
  user_id: string;
  card_index: number;
  grid: CardGrid;
  marked_numbers: number[];
};

export type RpcContracts = {
  create_room: {
    Args: { payload: CreateRoomPayload };
    Returns: CreateRoomResult;
  };
  join_room_by_code: {
    Args: { code: string };
    Returns: JoinRoomResult;
  };
  generate_card: {
    Args: { round_id: string };
    Returns: GeneratedCard;
  };
  draw_next_stone: {
    Args: { room_id: string; round_id: string };
    Returns: Json;
  };
  claim_bingo: {
    Args: {
      round_id: string;
      card_id: string;
      claimed_mode: WinMode;
      idempotency_key: string;
    };
    Returns: Json;
  };
  get_room_snapshot: {
    Args: { room_id: string };
    Returns: Json;
  };
  get_prize_signed_url: {
    Args: { prize_id: string };
    Returns: string;
  };
  reset_round: {
    Args: { room_id: string };
    Returns: boolean;
  };
  reset_room_stats: {
    Args: { room_id: string };
    Returns: boolean;
  };
};
