import type {
  CardGrid,
  ClaimedMode,
  DrawMode,
  RoomStatus,
  WinMode,
} from './domain';
import type { StoneDrawnEvent } from './realtime';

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

export type ClaimBingoResult = {
  claim_id: string;
  valid: boolean;
  reason: 'not_complete' | 'no_slot_left' | null;
  claimed_mode: ClaimedMode;
  prize_id: string | null;
  duplicate: boolean;
};

export type ResetRoundResult = {
  round_id: string;
  round_number: number;
};

export type RoomSnapshot = {
  server_now_ms: number;
  room: {
    id: string;
    host_id: string;
    mode: '75' | '90';
    draw_mode: DrawMode;
    auto_interval_sec: number;
    min_delay_sec: number;
    history_count: number;
    auto_mark: boolean;
    status: RoomStatus;
  };
  round: {
    id: string;
    round_number: number;
    status: RoomStatus;
    last_drawn_at: string | null;
  };
  my_cards: GeneratedCard[];
  recent_numbers: number[];
  total_drawn: number;
  drawn_numbers: number[] | null;
  public_prizes: Array<{
    id: string;
    room_id: string;
    round_id: string;
    win_mode: WinMode;
    slot_index: number;
    prize_type: 'physical' | 'cash';
    title: string;
    cash_amount: number | null;
    reveal_mode: 'on_click' | 'on_win';
    is_revealed: boolean;
    winner_user_id: string | null;
  }>;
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
    Returns: StoneDrawnEvent;
  };
  set_room_status: {
    Args: { room_id: string; status: RoomStatus };
    Returns: undefined;
  };
  get_server_time_ms: {
    Args: Record<string, never>;
    Returns: number;
  };
  claim_bingo: {
    Args: {
      round_id: string;
      card_id: string;
      claimed_mode: ClaimedMode;
      idempotency_key: string;
    };
    Returns: ClaimBingoResult;
  };
  get_room_snapshot: {
    Args: { room_id: string };
    Returns: RoomSnapshot;
  };
  get_prize_signed_url: {
    Args: { prize_id: string };
    Returns: string;
  };
  reset_round: {
    Args: { room_id: string };
    Returns: ResetRoundResult;
  };
  reset_room_stats: {
    Args: { room_id: string };
    Returns: boolean;
  };
};
