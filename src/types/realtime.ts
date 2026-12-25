import type {
  ClaimedMode,
  PlayerRole,
  RoomStatus,
} from './domain';

export type PresenceState = {
  user_id: string;
  role: PlayerRole;
  nickname: string;
  avatar_url: string | null;
  online_at: string;
};

export interface StoneDrawnEvent {
  round_id: string;
  number: number;
  drawn_at_server_ms: number;
  total_drawn: number;
}

export interface RoomStatusChangedEvent {
  status: RoomStatus;
  reason?: 'host_disconnected' | 'host_returned' | 'manual';
}

export interface BingoCheckingEvent {
  claim_id: string;
  user_id: string;
  nickname: string;
  card_index: number;
  claimed_mode: ClaimedMode;
}

export interface BingoResultEvent {
  claim_id: string;
  user_id: string;
  card_index: number;
  claimed_mode: ClaimedMode;
  valid: boolean;
  prize_id?: string | null;
}

export interface ReactionSentEvent {
  user_id: string;
  nickname: string;
  emoji: 'Quase!' | 'Boa!' | 'BINGO!';
}

export interface ChatMessageEvent {
  id: string;
  user_id: string;
  nickname: string;
  content: string;
  created_at: string;
}

export interface PlayerModeratedEvent {
  target_user_id: string;
  action: 'kick' | 'mute' | 'unmute' | 'reset_round' | 'reset_stats';
}

export interface RoomEventMap {
  STONE_DRAWN: StoneDrawnEvent;
  ROOM_STATUS_CHANGED: RoomStatusChangedEvent;
  BINGO_CHECKING: BingoCheckingEvent;
  BINGO_RESULT: BingoResultEvent;
  REACTION_SENT: ReactionSentEvent;
  CHAT_MESSAGE: ChatMessageEvent;
  PLAYER_MODERATED: PlayerModeratedEvent;
}
