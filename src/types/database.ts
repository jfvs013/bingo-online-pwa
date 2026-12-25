import type {
  BingoMode,
  CardGrid,
  ClaimedMode,
  ClaimStatus,
  DrawMode,
  Json,
  PlayerRole,
  PrizeType,
  RevealMode,
  RoomStatus,
  RoundStatus,
  WinMode,
  WinRules,
} from './domain';
import type { RpcContracts } from './rpc';

type TableDefinition<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

type ProfileRow = {
  id: string;
  nickname: string;
  bio: string | null;
  avatar_url: string | null;
  is_guest: boolean;
  games_played: number;
  quinas_won: number;
  quadras_won: number;
  lines_won: number;
  full_cards_won: number;
  current_streak: number;
  best_streak: number;
  theme_pref: string;
  created_at: string;
};

type HostPresetRow = {
  id: string;
  host_id: string;
  name: string;
  config: Json;
  created_at: string;
};

type RoomRow = {
  id: string;
  code: string;
  host_id: string;
  is_public: boolean;
  max_players: number;
  mode: BingoMode;
  draw_mode: DrawMode;
  auto_interval_sec: number;
  min_delay_sec: number;
  history_count: number;
  auto_mark: boolean;
  near_win_alert: boolean;
  allow_diagonal_quina: boolean;
  win_rules: WinRules;
  status: RoomStatus;
  created_at: string;
};

type RoomPlayerRow = {
  room_id: string;
  user_id: string;
  role: PlayerRole;
  is_muted: boolean;
  is_banned: boolean;
  joined_at: string;
};

type RoundRow = {
  id: string;
  room_id: string;
  round_number: number;
  drawn_numbers: number[];
  last_drawn_at: string | null;
  status: RoundStatus;
};

type CardRow = {
  id: string;
  round_id: string;
  user_id: string;
  card_index: number;
  grid: CardGrid;
  marked_numbers: number[];
};

type PrizeRow = {
  id: string;
  room_id: string;
  round_id: string;
  win_mode: WinMode;
  slot_index: number;
  prize_type: PrizeType;
  title: string;
  cash_amount: number | null;
  storage_path: string | null;
  reveal_mode: RevealMode;
  is_revealed: boolean;
  winner_user_id: string | null;
};

type ClaimRow = {
  id: string;
  round_id: string;
  card_id: string;
  user_id: string;
  claimed_mode: ClaimedMode;
  idempotency_key: string;
  status: ClaimStatus;
  reason: string | null;
  prize_id: string | null;
  created_at: string;
};

type AchievementRow = {
  id: string;
  title: string;
  description: string;
  icon: string;
};

type UserAchievementRow = {
  user_id: string;
  achievement_id: string;
  unlocked_at: string;
};

type RoomMessageRow = {
  id: string;
  room_id: string;
  user_id: string;
  kind: 'chat' | 'reaction';
  content: string;
  created_at: string;
};

type PublicPrizeRow = {
  id: string;
  room_id: string;
  round_id: string;
  win_mode: WinMode;
  slot_index: number;
  prize_type: PrizeType;
  title: string;
  cash_amount: number | null;
  reveal_mode: RevealMode;
  is_revealed: boolean;
  winner_user_id: string | null;
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<ProfileRow>;
      host_presets: TableDefinition<HostPresetRow>;
      rooms: TableDefinition<RoomRow>;
      room_players: TableDefinition<RoomPlayerRow>;
      rounds: TableDefinition<RoundRow>;
      cards: TableDefinition<CardRow>;
      prizes: TableDefinition<PrizeRow>;
      claims: TableDefinition<ClaimRow>;
      achievements: TableDefinition<AchievementRow>;
      user_achievements: TableDefinition<UserAchievementRow>;
      room_messages: TableDefinition<RoomMessageRow>;
    };
    Views: {
      public_prizes: {
        Row: PublicPrizeRow;
        Relationships: [];
      };
    };
    Functions: RpcContracts;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
