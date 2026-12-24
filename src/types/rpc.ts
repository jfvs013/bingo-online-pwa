import type { Json, WinMode } from './domain';

export interface RpcContracts {
  create_room: {
    Args: { payload: Json };
    Returns: Json;
  };
  join_room_by_code: {
    Args: { code: string };
    Returns: Json;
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
}
