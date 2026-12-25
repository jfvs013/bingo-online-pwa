export type RoomStatus = 'lobby' | 'playing' | 'paused' | 'finished';
export const ROOM_STATUSES = [
  'lobby',
  'playing',
  'paused',
  'finished',
] as const satisfies readonly RoomStatus[];

export type RoundStatus = RoomStatus;
export type ClaimStatus = 'pending' | 'valid' | 'invalid';
export type PrizeType = 'physical' | 'cash';
export type RevealMode = 'on_click' | 'on_win';
export type BingoMode = '75' | '90';
export type DrawMode = 'manual' | 'auto';
export type PlayerRole = 'host' | 'player';
export type WinMode =
  | 'line'
  | 'column'
  | 'diagonal'
  | 'four_corners'
  | 'quadra'
  | 'quina'
  | 'full_card';
export type ClaimedMode = Extract<WinMode, 'line' | 'full_card'>;
export type WinRules = Partial<
  Record<WinMode, { enabled: boolean; max_winners: number }>
>;
export type CardGrid =
  | { mode: '75'; cells: (number | 'FREE')[][] }
  | { mode: '90'; cells: (number | null)[][] };

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
