begin;

do $$
declare
  host_id uuid := pg_catalog.gen_random_uuid();
  player_id uuid := pg_catalog.gen_random_uuid();
  room_id uuid := pg_catalog.gen_random_uuid();
  round_id uuid := pg_catalog.gen_random_uuid();
  full_room_id uuid := pg_catalog.gen_random_uuid();
  full_round_id uuid := pg_catalog.gen_random_uuid();
  room_90_id uuid := pg_catalog.gen_random_uuid();
  round_90_id uuid := pg_catalog.gen_random_uuid();
  card_90_id uuid := pg_catalog.gen_random_uuid();
  incomplete_card_id uuid := pg_catalog.gen_random_uuid();
  line_card_id uuid := pg_catalog.gen_random_uuid();
  host_card_id uuid := pg_catalog.gen_random_uuid();
  full_card_id uuid := pg_catalog.gen_random_uuid();
  line_prize_id uuid := pg_catalog.gen_random_uuid();
  later_prize_id uuid := pg_catalog.gen_random_uuid();
  room_code text;
  full_room_code text;
  room_90_code text;
  result jsonb;
  saved_round_id uuid;
  saved_round_number integer;
  caught_expected_error boolean;

  player_lines_won integer;
  host_full_cards_won integer;
  prize_winner_id uuid;
  room_status text;
  round_status text;
  card_grid_75 jsonb := '{
    "mode":"75",
    "cells":[
      [1,16,31,46,61],
      [2,17,32,47,62],
      [3,18,"FREE",48,63],
      [4,19,34,49,64],
      [5,20,35,50,65]
    ]
  }'::jsonb;
  host_grid_75 jsonb := '{
    "mode":"75",
    "cells":[
      [11,26,41,56,71],
      [12,27,42,57,72],
      [13,28,"FREE",58,73],
      [14,29,44,59,74],
      [15,30,45,60,75]
    ]
  }'::jsonb;
  incomplete_grid_75 jsonb := '{
    "mode":"75",
    "cells":[
      [6,21,36,51,66],
      [7,22,37,52,67],
      [8,23,"FREE",53,68],
      [9,24,39,54,69],
      [10,25,40,55,70]
    ]
  }'::jsonb;
  grid_90 jsonb := '{
    "mode":"90",
    "cells":[
      [1,10,20,30,40,null,null,null,null],
      [null,11,21,31,41,null,60,null,null],
      [2,null,null,null,null,50,61,70,90]
    ]
  }'::jsonb;
begin
  insert into auth.users (
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_anonymous
  )
  values
    (
      host_id,
      'authenticated',
      'authenticated',
      'claims-host-' || host_id::text || '@example.invalid',
      '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nickname":"Claims host"}'::jsonb,
      false
    ),
    (
      player_id,
      'authenticated',
      'authenticated',
      'claims-player-' || player_id::text || '@example.invalid',
      '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nickname":"Claims player"}'::jsonb,
      false
    );

  room_code := 'C' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(room_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, win_rules, status
  )
  values (
    room_id,
    room_code,
    host_id,
    '75',
    'manual',
    '{"line":{"enabled":true,"max_winners":1},"full_card":{"enabled":false,"max_winners":1}}'::jsonb,
    'playing'
  );

  insert into public.rounds (
    id, room_id, round_number, drawn_numbers, status
  )
  values (
    round_id,
    room_id,
    1,
    array[3, 18, 48, 63],
    'playing'
  );

  insert into public.room_players (room_id, user_id, role)
  values
    (room_id, host_id, 'host'),
    (room_id, player_id, 'player');

  insert into public.cards (id, round_id, user_id, card_index, grid)
  values
    (incomplete_card_id, round_id, player_id, 1, incomplete_grid_75),
    (line_card_id, round_id, player_id, 2, card_grid_75),
    (host_card_id, round_id, host_id, 1, host_grid_75);

  insert into public.prizes (
    id, room_id, round_id, win_mode, slot_index, prize_type,
    title, reveal_mode
  )
  values
    (later_prize_id, room_id, round_id, 'line', 2, 'physical', 'Prize 2', 'on_win'),
    (line_prize_id, room_id, round_id, 'line', 1, 'physical', 'Prize 1', 'on_win');

  perform pg_catalog.set_config('request.jwt.claim.sub', player_id::text, true);

  result := public.claim_bingo(
    round_id, incomplete_card_id, 'line', 'invalid-first-attempt'
  );
  if result ->> 'valid' <> 'false'
    or result ->> 'reason' <> 'not_complete'
    or result ->> 'duplicate' <> 'false'
  then
    raise exception 'incomplete_claim_result_invalid';
  end if;

  if not exists (
    select 1
    from public.claims as c
    where c.id = (result ->> 'claim_id')::uuid
      and c.status = 'invalid'
      and c.reason = 'not_complete'
  ) then
    raise exception 'incomplete_claim_not_recorded';
  end if;

  caught_expected_error := false;
  begin
    perform public.claim_bingo(
      round_id, line_card_id, 'line', 'spam-attempt'
    );
  exception
    when others then
      if sqlerrm = 'too_many_claims' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_claim_rate_limit';
  end if;

  update public.claims
  set created_at = pg_catalog.clock_timestamp() - interval '4 seconds'
  where id = (result ->> 'claim_id')::uuid;

  result := public.claim_bingo(
    round_id, line_card_id, 'line', 'valid-line-attempt'
  );
  if result ->> 'valid' <> 'true'
    or result -> 'reason' <> 'null'::jsonb
    or result ->> 'prize_id' <> line_prize_id::text
  then
    raise exception 'valid_line_claim_result_invalid';
  end if;

  select p.winner_user_id
    into prize_winner_id
  from public.prizes as p
  where p.id = line_prize_id;
  if prize_winner_id is distinct from player_id then
    raise exception 'line_prize_not_awarded';
  end if;

  result := public.claim_bingo(
    round_id, line_card_id, 'line', 'valid-line-attempt'
  );
  if result ->> 'duplicate' <> 'true'
    or result ->> 'valid' <> 'true'
    or result ->> 'prize_id' <> line_prize_id::text
  then
    raise exception 'idempotent_claim_result_invalid';
  end if;

  select p.lines_won
    into player_lines_won
  from public.profiles as p
  where p.id = player_id;
  if player_lines_won <> 1 then
    raise exception 'duplicate_claim_incremented_line_stats';
  end if;

  update public.claims
  set created_at = pg_catalog.clock_timestamp() - interval '4 seconds'
  where user_id = player_id
    and status = 'invalid';

  result := public.claim_bingo(
    round_id, line_card_id, 'line', 'line-no-slot'
  );
  if result ->> 'valid' <> 'false'
    or result ->> 'reason' <> 'no_slot_left'
  then
    raise exception 'winner_limit_not_enforced';
  end if;

  caught_expected_error := false;
  begin
    perform public.claim_bingo(
      round_id, line_card_id, 'full_card', 'disabled-mode'
    );
  exception
    when others then
      if sqlerrm = 'mode_disabled' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_disabled_mode_rejection';
  end if;

  caught_expected_error := false;
  begin
    perform public.claim_bingo(
      round_id, host_card_id, 'line', 'forged-card'
    );
  exception
    when others then
      if sqlerrm = 'card_not_owned' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_card_ownership_rejection';
  end if;

  full_room_code := 'F' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(full_room_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, win_rules, status
  )
  values (
    full_room_id,
    full_room_code,
    host_id,
    '75',
    'manual',
    '{"line":{"enabled":true,"max_winners":1},"full_card":{"enabled":true,"max_winners":1}}'::jsonb,
    'playing'
  );

  insert into public.rounds (
    id, room_id, round_number, drawn_numbers, status
  )
  select
    full_round_id,
    full_room_id,
    1,
    pg_catalog.array_agg(number),
    'playing'
  from pg_catalog.generate_series(1, 75) as numbers(number);

  insert into public.room_players (room_id, user_id, role)
  values (full_room_id, host_id, 'host');
  full_card_id := pg_catalog.gen_random_uuid();
  insert into public.cards (id, round_id, user_id, card_index, grid)
  values (full_card_id, full_round_id, host_id, 1, card_grid_75);

  perform pg_catalog.set_config('request.jwt.claim.sub', host_id::text, true);
  result := public.claim_bingo(
    full_round_id, full_card_id, 'full_card', 'full-card-valid'
  );
  if result ->> 'valid' <> 'true' then
    raise exception 'full_card_claim_not_valid';
  end if;

  select rm.status, r.status
    into room_status, round_status
  from public.rooms as rm
  join public.rounds as r on r.room_id = rm.id
  where rm.id = full_room_id;
  if room_status <> 'finished' or round_status <> 'finished' then
    raise exception 'full_card_did_not_finish_round';
  end if;

  select p.full_cards_won
    into host_full_cards_won
  from public.profiles as p
  where p.id = host_id;
  if host_full_cards_won <> 1 then
    raise exception 'full_card_stats_not_incremented';
  end if;

  room_90_code := 'N' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(room_90_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, win_rules, status
  )
  values (
    room_90_id,
    room_90_code,
    host_id,
    '90',
    'manual',
    '{"line":{"enabled":true,"max_winners":1},"full_card":{"enabled":true,"max_winners":1}}'::jsonb,
    'playing'
  );
  insert into public.rounds (
    id, room_id, round_number, drawn_numbers, status
  )
  values (
    round_90_id,
    room_90_id,
    1,
    array[1, 10, 20, 30, 40],
    'playing'
  );
  insert into public.room_players (room_id, user_id, role)
  values (room_90_id, host_id, 'host');
  insert into public.cards (id, round_id, user_id, card_index, grid)
  values (card_90_id, round_90_id, host_id, 1, grid_90);

  result := public.claim_bingo(
    round_90_id, card_90_id, 'line', '90-line-valid'
  );
  if result ->> 'valid' <> 'true' then
    raise exception 'valid_90_line_claim_rejected';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', player_id::text, true);
  caught_expected_error := false;
  begin
    perform public.reset_round(room_id);
  exception
    when others then
      if sqlerrm = 'not_host' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_non_host_reset_rejection';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', host_id::text, true);
  result := public.reset_round(room_id);
  saved_round_id := (result ->> 'round_id')::uuid;
  saved_round_number := (result ->> 'round_number')::integer;
  if saved_round_number <> 2 then
    raise exception 'reset_round_number_invalid';
  end if;

  result := public.reset_round(room_id);
  if (result ->> 'round_id')::uuid <> saved_round_id
    or (result ->> 'round_number')::integer <> saved_round_number
  then
    raise exception 'reset_round_not_idempotent_in_lobby';
  end if;

  if (
    select pg_catalog.count(*)
    from public.room_players as rp
    where rp.room_id = room_id
  ) <> 2 then
    raise exception 'reset_round_removed_room_players';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', player_id::text, true);
  caught_expected_error := false;
  begin
    perform public.claim_bingo(
      saved_round_id, line_card_id, 'line', 'old-round-card'
    );
  exception
    when others then
      if sqlerrm = 'card_not_owned' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_old_round_card_rejection';
  end if;
end;
$$;

rollback;
