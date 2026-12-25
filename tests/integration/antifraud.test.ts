import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { GeneratedCard } from '../../src/types/rpc';
import { createIdempotencyKey } from '../../src/features/cards/lib/idempotency';
import {
  createAnonymousTestUser,
  getLocalSupabaseCredentials,
  type AnonymousTestUser,
} from './helpers';

const credentials = getLocalSupabaseCredentials();
if (!credentials) {
  process.stderr.write(
    'SKIP Supabase integration: defina SUPABASE_TEST_URL e SUPABASE_TEST_ANON_KEY para testar contra o Supabase local.\n',
  );
}

const integrationDescribe = credentials ? describe : describe.skip;

integrationDescribe('local Supabase anti-fraud integration', () => {
  let host: AnonymousTestUser;
  let player: AnonymousTestUser;
  let thirdPlayer: AnonymousTestUser;
  let roomId: string;
  let roomCode: string;
  let roundId: string;
  let hostCard: GeneratedCard;

  beforeAll(async () => {
    if (!credentials) throw new Error('Credenciais locais não configuradas.');

    [host, player, thirdPlayer] = await Promise.all([
      createAnonymousTestUser(credentials),
      createAnonymousTestUser(credentials),
      createAnonymousTestUser(credentials),
    ]);

    const { data: createdRoom, error: createError } = await host.client.rpc(
      'create_room',
      {
        payload: {
          mode: '75',
          draw_mode: 'manual',
          max_players: 2,
          auto_interval_sec: 8,
          min_delay_sec: 5,
          history_count: 5,
          auto_mark: false,
        },
      },
    );
    if (createError) throw createError;
    roomId = createdRoom.room_id;
    roomCode = createdRoom.code;
    roundId = createdRoom.round_id;

    const { error: joinError } = await player.client.rpc('join_room_by_code', {
      code: roomCode,
    });
    if (joinError) throw joinError;

    const { error: startError } = await host.client.rpc('set_room_status', {
      room_id: roomId,
      status: 'playing',
    });
    if (startError) throw startError;

    const { data: card, error: cardError } = await host.client.rpc(
      'generate_card',
      { round_id: roundId },
    );
    if (cardError) throw cardError;
    hostCard = card;

    const { error: drawError } = await host.client.rpc('draw_next_stone', {
      room_id: roomId,
      round_id: roundId,
    });
    if (drawError) throw drawError;
  }, 60_000);

  afterAll(async () => {
    await Promise.all(
      [host, player, thirdPlayer]
        .filter((user): user is AnonymousTestUser => Boolean(user))
        .map(async (user) => {
          const { error } = await user.client.auth.signOut();
          if (error) throw error;
        }),
    );
  });

  it('rejects direct writes to authoritative data and private prize reads', async () => {
    const [roundUpdate, drawnNumbersRead, cardInsert, claimInsert, prizeRead] =
      await Promise.all([
        player.client
          .from('rounds')
          .update({ drawn_numbers: [1, 2, 3] })
          .eq('id', roundId),
        player.client.from('rounds').select('drawn_numbers').eq('id', roundId),
        player.client.from('cards').insert({
          round_id: roundId,
          user_id: player.userId,
          card_index: 2,
          grid: hostCard.grid,
        }),
        player.client.from('claims').insert({
          round_id: roundId,
          card_id: hostCard.id,
          user_id: player.userId,
          claimed_mode: 'line',
          idempotency_key: 'direct-insert-must-fail',
        }),
        player.client.from('prizes').select('*').eq('room_id', roomId),
      ]);

    expect(roundUpdate.error).not.toBeNull();
    expect(drawnNumbersRead.error).not.toBeNull();
    expect(cardInsert.error).not.toBeNull();
    expect(claimInsert.error).not.toBeNull();
    expect(prizeRead.error).not.toBeNull();

    const gridUpdate = await host.client
      .from('cards')
      .update({ grid: hostCard.grid })
      .eq('id', hostCard.id);
    expect(gridUpdate.error).not.toBeNull();
  });

  it('denies draw, status, and reset RPCs to a room player', async () => {
    const [draw, status, reset] = await Promise.all([
      player.client.rpc('draw_next_stone', {
        room_id: roomId,
        round_id: roundId,
      }),
      player.client.rpc('set_room_status', {
        room_id: roomId,
        status: 'paused',
      }),
      player.client.rpc('reset_round', { room_id: roomId }),
    ]);

    expect(draw.error?.message).toContain('not_host');
    expect(status.error?.message).toContain('not_host');
    expect(reset.error?.message).toContain('not_host');
  });

  it('enforces room capacity for a third anonymous account', async () => {
    const { error } = await thirdPlayer.client.rpc('join_room_by_code', {
      code: roomCode,
    });

    expect(error?.message).toContain('room_full');
  });

  it('makes card generation idempotent and records an invalid BINGO without finishing the round', async () => {
    const { data: repeatedCard, error: repeatedCardError } =
      await host.client.rpc('generate_card', { round_id: roundId });
    if (repeatedCardError) throw repeatedCardError;
    expect(repeatedCard.id).toBe(hostCard.id);

    const idempotencyKey = createIdempotencyKey();
    const firstClaim = await host.client.rpc('claim_bingo', {
      round_id: roundId,
      card_id: hostCard.id,
      claimed_mode: 'line',
      idempotency_key: idempotencyKey,
    });
    if (firstClaim.error) throw firstClaim.error;
    if (!firstClaim.data) throw new Error('RPC não retornou o claim inicial.');
    expect(firstClaim.data.valid).toBe(false);
    expect(firstClaim.data.reason).toBe('not_complete');

    const retry = await host.client.rpc('claim_bingo', {
      round_id: roundId,
      card_id: hostCard.id,
      claimed_mode: 'line',
      idempotency_key: idempotencyKey,
    });
    if (retry.error) throw retry.error;
    if (!retry.data) throw new Error('RPC não retornou o retry do claim.');
    expect(retry.data.duplicate).toBe(true);
    expect(retry.data.claim_id).toBe(firstClaim.data.claim_id);

    const [savedClaims, currentRound] = await Promise.all([
      host.client
        .from('claims')
        .select('id')
        .eq('round_id', roundId)
        .eq('user_id', host.userId)
        .eq('idempotency_key', idempotencyKey),
      host.client.from('rounds').select('status').eq('id', roundId).single(),
    ]);
    expect(savedClaims.error).toBeNull();
    expect(savedClaims.data).toHaveLength(1);
    if (currentRound.error) throw currentRound.error;
    expect(currentRound.data.status).toBe('playing');
  });

  it('never exposes the full drawn-number array in a player snapshot', async () => {
    const { data, error } = await player.client.rpc('get_room_snapshot', {
      room_id: roomId,
    });

    if (error) throw error;
    if (!data) throw new Error('RPC não retornou o snapshot da sala.');
    expect(data.drawn_numbers).toBeNull();
  });
});
