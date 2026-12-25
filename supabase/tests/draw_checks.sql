begin;

do $$
declare
  host_id uuid := pg_catalog.gen_random_uuid();
  player_id uuid := pg_catalog.gen_random_uuid();
  room_id uuid := pg_catalog.gen_random_uuid();
  round_id uuid := pg_catalog.gen_random_uuid();
  paused_room_id uuid := pg_catalog.gen_random_uuid();
  paused_round_id uuid := pg_catalog.gen_random_uuid();
  room_90_id uuid := pg_catalog.gen_random_uuid();
  round_90_id uuid := pg_catalog.gen_random_uuid();
  room_code text;
  paused_room_code text;
  room_90_code text;
  draw_result jsonb;
  snapshot jsonb;
  drawn_numbers integer[];
  caught_expected_error boolean;
  draw_index integer;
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
      'draw-check-host-' || host_id::text || '@example.invalid',
      '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nickname":"Draw test host"}'::jsonb,
      false
    ),
    (
      player_id,
      'authenticated',
      'authenticated',
      'draw-check-player-' || player_id::text || '@example.invalid',
      '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nickname":"Draw test player"}'::jsonb,
      false
    );

  room_code := 'D' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(room_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, min_delay_sec, status
  )
  values (room_id, room_code, host_id, '75', 'manual', 60, 'lobby');

  insert into public.rounds (id, room_id, round_number, status)
  values (round_id, room_id, 1, 'lobby');

  insert into public.room_players (room_id, user_id, role)
  values
    (room_id, host_id, 'host'),
    (room_id, player_id, 'player');

  paused_room_code := 'P' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(paused_room_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, min_delay_sec, status
  )
  values (paused_room_id, paused_room_code, host_id, '75', 'manual', 5, 'paused');

  insert into public.rounds (id, room_id, round_number, status)
  values (paused_round_id, paused_room_id, 1, 'paused');

  insert into public.room_players (room_id, user_id, role)
  values (paused_room_id, host_id, 'host');

  perform pg_catalog.set_config('request.jwt.claim.sub', host_id::text, true);
  perform public.set_room_status(room_id, 'playing');

  perform pg_catalog.set_config('request.jwt.claim.sub', player_id::text, true);
  caught_expected_error := false;
  begin
    perform public.draw_next_stone(room_id, round_id);
  exception
    when others then
      if sqlerrm = 'not_host' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_not_host';
  end if;

  caught_expected_error := false;
  begin
    perform public.set_room_status(room_id, 'paused');
  exception
    when others then
      if sqlerrm = 'not_host' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_not_host_for_status_change';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', host_id::text, true);
  draw_result := public.draw_next_stone(room_id, round_id);
  if draw_result ->> 'total_drawn' <> '1' then
    raise exception 'first_draw_total_invalid';
  end if;

  snapshot := public.get_room_snapshot(room_id);
  if snapshot -> 'drawn_numbers' <> pg_catalog.jsonb_build_array(
    (draw_result ->> 'number')::integer
  ) then
    raise exception 'host_snapshot_missing_full_board';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', player_id::text, true);
  snapshot := public.get_room_snapshot(room_id);
  if snapshot -> 'drawn_numbers' <> 'null'::jsonb then
    raise exception 'player_snapshot_exposed_full_board';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', host_id::text, true);
  caught_expected_error := false;
  begin
    perform public.draw_next_stone(room_id, round_id);
  exception
    when others then
      if sqlerrm = 'draw_too_soon' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_draw_too_soon';
  end if;

  caught_expected_error := false;
  begin
    perform public.draw_next_stone(paused_room_id, paused_round_id);
  exception
    when others then
      if sqlerrm = 'round_not_playing' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_round_not_playing';
  end if;

  update public.rooms
  set min_delay_sec = 5
  where id = room_id;

  for draw_index in 2..75 loop
    update public.rounds
    set last_drawn_at = pg_catalog.clock_timestamp() - interval '1 minute'
    where id = round_id;
    perform public.draw_next_stone(room_id, round_id);
  end loop;

  select r.drawn_numbers
    into drawn_numbers
  from public.rounds as r
  where r.id = round_id;

  if pg_catalog.cardinality(drawn_numbers) <> 75
    or (
      select pg_catalog.count(distinct drawn.number)
      from pg_catalog.unnest(drawn_numbers) as drawn(number)
    ) <> 75
    or exists (
      select 1
      from pg_catalog.unnest(drawn_numbers) as drawn(number)
      where drawn.number not between 1 and 75
    )
  then
    raise exception 'drawn_numbers_not_unique_or_complete';
  end if;

  update public.rounds
  set last_drawn_at = pg_catalog.clock_timestamp() - interval '1 minute'
  where id = round_id;

  caught_expected_error := false;
  begin
    perform public.draw_next_stone(room_id, round_id);
  exception
    when others then
      if sqlerrm = 'no_numbers_left' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_no_numbers_left';
  end if;

  room_90_code := 'N' || pg_catalog.upper(
    pg_catalog.substr(pg_catalog.replace(room_90_id::text, '-', ''), 1, 5)
  );
  insert into public.rooms (
    id, code, host_id, mode, draw_mode, min_delay_sec, status
  )
  values (room_90_id, room_90_code, host_id, '90', 'manual', 5, 'playing');
  insert into public.rounds (id, room_id, round_number, status)
  values (round_90_id, room_90_id, 1, 'playing');
  insert into public.room_players (room_id, user_id, role)
  values (room_90_id, host_id, 'host');

  for draw_index in 1..90 loop
    if draw_index > 1 then
      update public.rounds
      set last_drawn_at = pg_catalog.clock_timestamp() - interval '1 minute'
      where id = round_90_id;
    end if;
    perform public.draw_next_stone(room_90_id, round_90_id);
  end loop;

  select r.drawn_numbers
    into drawn_numbers
  from public.rounds as r
  where r.id = round_90_id;

  if pg_catalog.cardinality(drawn_numbers) <> 90
    or (
      select pg_catalog.count(distinct drawn.number)
      from pg_catalog.unnest(drawn_numbers) as drawn(number)
    ) <> 90
    or exists (
      select 1
      from pg_catalog.unnest(drawn_numbers) as drawn(number)
      where drawn.number not between 1 and 90
    )
  then
    raise exception 'drawn_90_numbers_not_unique_or_complete';
  end if;

  update public.rounds
  set last_drawn_at = pg_catalog.clock_timestamp() - interval '1 minute'
  where id = round_90_id;

  caught_expected_error := false;
  begin
    perform public.draw_next_stone(room_90_id, round_90_id);
  exception
    when others then
      if sqlerrm = 'no_numbers_left' then
        caught_expected_error := true;
      else
        raise;
      end if;
  end;
  if not caught_expected_error then
    raise exception 'expected_no_numbers_left_for_90';
  end if;
end;
$$;

rollback;
