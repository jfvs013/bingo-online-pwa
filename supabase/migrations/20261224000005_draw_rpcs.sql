create or replace function public.draw_next_stone(room_id uuid, round_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_room_id uuid := room_id;
  requested_round_id uuid := round_id;
  caller_id uuid := auth.uid();
  target_room_id uuid;
  round_status text;
  room_status text;
  host_id uuid;
  room_mode text;
  min_delay_seconds integer;
  auto_mark boolean;
  current_numbers integer[];
  last_drawn_at timestamptz;
  next_number integer;
  draw_time timestamptz;
  draw_time_ms bigint;
  event_payload jsonb;
  number_limit integer;
  updated_numbers integer[];
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select r.room_id, r.status, r.drawn_numbers, r.last_drawn_at
    into target_room_id, round_status, current_numbers, last_drawn_at
  from public.rounds as r
  where r.id = requested_round_id
    and r.room_id = requested_room_id
  for update of r;

  if not found then
    raise exception 'round_not_found' using errcode = 'P0001';
  end if;

  select rm.host_id, rm.mode, rm.min_delay_sec, rm.auto_mark, rm.status
    into host_id, room_mode, min_delay_seconds, auto_mark, room_status
  from public.rooms as rm
  where rm.id = target_room_id
  for update;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;
  if caller_id <> host_id then
    raise exception 'not_host' using errcode = 'P0001';
  end if;
  if round_status <> 'playing' or room_status <> 'playing' then
    raise exception 'round_not_playing' using errcode = 'P0001';
  end if;

  draw_time := pg_catalog.clock_timestamp();
  if last_drawn_at is not null
    and extract(epoch from (draw_time - last_drawn_at)) < min_delay_seconds
  then
    raise exception 'draw_too_soon' using errcode = 'P0001';
  end if;

  number_limit := case room_mode
    when '75' then 75
    when '90' then 90
    else null
  end;
  if number_limit is null then
    raise exception 'invalid_room_mode' using errcode = 'P0001';
  end if;

  select candidate.number
    into next_number
  from pg_catalog.generate_series(1, number_limit) as candidate(number)
  where not (candidate.number = any(current_numbers))
  order by pg_catalog.gen_random_uuid()
  limit 1;

  if not found then
    raise exception 'no_numbers_left' using errcode = 'P0001';
  end if;

  updated_numbers := pg_catalog.array_append(current_numbers, next_number);
  draw_time := pg_catalog.clock_timestamp();
  draw_time_ms := pg_catalog.floor(
    extract(epoch from draw_time) * 1000
  )::bigint;

  update public.rounds as r
  set drawn_numbers = updated_numbers,
      last_drawn_at = draw_time
  where r.id = requested_round_id;

  if auto_mark then
    update public.cards as c
    set marked_numbers = pg_catalog.array_append(c.marked_numbers, next_number)
    where c.round_id = requested_round_id
      and next_number = any(public.card_numbers(c.grid))
      and not (next_number = any(c.marked_numbers));
  end if;

  if pg_catalog.cardinality(current_numbers) = 0 then
    update public.profiles as p
    set games_played = p.games_played + 1
    where p.id in (
      select distinct c.user_id
      from public.cards as c
      where c.round_id = requested_round_id
    );
  end if;

  event_payload := pg_catalog.jsonb_build_object(
    'round_id', requested_round_id,
    'number', next_number,
    'drawn_at_server_ms', draw_time_ms,
    'total_drawn', pg_catalog.cardinality(updated_numbers)
  );

  perform realtime.send(
    event_payload,
    'STONE_DRAWN',
    'room:' || requested_room_id::text,
    true
  );

  return event_payload;
end;
$$;

create or replace function public.set_room_status(room_id uuid, status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_room_id uuid := room_id;
  requested_status text := status;
  caller_id uuid := auth.uid();
  current_round_id uuid;
  current_round_status text;
  current_room_status text;
  host_id uuid;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select r.id, r.status
    into current_round_id, current_round_status
  from public.rounds as r
  where r.room_id = requested_room_id
  order by r.round_number desc
  limit 1
  for update of r;

  if not found then
    raise exception 'round_not_found' using errcode = 'P0001';
  end if;

  select rm.host_id, rm.status
    into host_id, current_room_status
  from public.rooms as rm
  where rm.id = requested_room_id
  for update;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;
  if caller_id <> host_id then
    raise exception 'not_host' using errcode = 'P0001';
  end if;

  if requested_status is null
    or current_round_status <> current_room_status
    or not (
      (current_room_status = 'lobby' and requested_status = 'playing')
      or (current_room_status = 'playing' and requested_status in ('paused', 'finished'))
      or (current_room_status = 'paused' and requested_status in ('playing', 'finished'))
    )
  then
    raise exception 'invalid_status_transition' using errcode = 'P0001';
  end if;

  update public.rounds as r
  set status = requested_status
  where r.id = current_round_id;

  update public.rooms as rm
  set status = requested_status
  where rm.id = requested_room_id;

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'status', requested_status,
      'reason', 'manual'
    ),
    'ROOM_STATUS_CHANGED',
    'room:' || requested_room_id::text,
    true
  );
end;
$$;

create or replace function public.get_room_snapshot(room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_room_id uuid := room_id;
  caller_id uuid := auth.uid();
  target_host_id uuid;
  target_room_status text;
  target_round_id uuid;
  target_round_number integer;
  target_round_status text;
  target_last_drawn_at timestamptz;
  target_drawn_numbers integer[];
  target_mode text;
  target_draw_mode text;
  target_auto_interval_sec integer;
  target_min_delay_sec integer;
  target_history_count integer;
  target_auto_mark boolean;
  target_public_prizes jsonb;
  target_my_cards jsonb;
  target_recent_numbers jsonb;
  server_now_ms bigint;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if not public.is_room_member(requested_room_id) then
    raise exception 'not_room_member' using errcode = 'P0001';
  end if;

  select
    rm.host_id,
    rm.status,
    rm.mode,
    rm.draw_mode,
    rm.auto_interval_sec,
    rm.min_delay_sec,
    rm.history_count,
    rm.auto_mark,
    r.id,
    r.round_number,
    r.status,
    r.last_drawn_at,
    r.drawn_numbers
  into
    target_host_id,
    target_room_status,
    target_mode,
    target_draw_mode,
    target_auto_interval_sec,
    target_min_delay_sec,
    target_history_count,
    target_auto_mark,
    target_round_id,
    target_round_number,
    target_round_status,
    target_last_drawn_at,
    target_drawn_numbers
  from public.rooms as rm
  join lateral (
    select rounds.id, rounds.round_number, rounds.status,
      rounds.last_drawn_at, rounds.drawn_numbers
    from public.rounds as rounds
    where rounds.room_id = rm.id
    order by rounds.round_number desc
    limit 1
  ) as r on true
  where rm.id = requested_room_id;

  if not found then
    raise exception 'room_or_round_not_found' using errcode = 'P0001';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', c.id,
        'round_id', c.round_id,
        'user_id', c.user_id,
        'card_index', c.card_index,
        'grid', c.grid,
        'marked_numbers', c.marked_numbers
      )
      order by c.card_index
    ),
    '[]'::jsonb
  )
    into target_my_cards
  from public.cards as c
  where c.round_id = target_round_id
    and c.user_id = caller_id;

  select coalesce(
    pg_catalog.jsonb_agg(draws.drawn_number order by draws.ordinality desc),
    '[]'::jsonb
  )
    into target_recent_numbers
  from pg_catalog.unnest(target_drawn_numbers)
    with ordinality as draws(drawn_number, ordinality)
  where draws.ordinality >
    pg_catalog.cardinality(target_drawn_numbers) - target_history_count;

  select coalesce(
    pg_catalog.jsonb_agg(pg_catalog.to_jsonb(p)),
    '[]'::jsonb
  )
    into target_public_prizes
  from public.public_prizes as p
  where p.room_id = requested_room_id
    and p.round_id = target_round_id;

  server_now_ms := pg_catalog.floor(
    extract(epoch from pg_catalog.clock_timestamp()) * 1000
  )::bigint;

  return pg_catalog.jsonb_build_object(
    'server_now_ms', server_now_ms,
    'room', pg_catalog.jsonb_build_object(
      'id', requested_room_id,
      'host_id', target_host_id,
      'mode', target_mode,
      'draw_mode', target_draw_mode,
      'auto_interval_sec', target_auto_interval_sec,
      'min_delay_sec', target_min_delay_sec,
      'history_count', target_history_count,
      'auto_mark', target_auto_mark,
      'status', target_room_status
    ),
    'round', pg_catalog.jsonb_build_object(
      'id', target_round_id,
      'round_number', target_round_number,
      'status', target_round_status,
      'last_drawn_at', target_last_drawn_at
    ),
    'my_cards', target_my_cards,
    'recent_numbers', target_recent_numbers,
    'total_drawn', pg_catalog.cardinality(target_drawn_numbers),
    'drawn_numbers', case
      when caller_id = target_host_id
        then pg_catalog.to_jsonb(target_drawn_numbers)
      else null
    end,
    'public_prizes', target_public_prizes
  );
end;
$$;

create or replace function public.get_server_time_ms()
returns bigint
language sql
volatile
security definer
set search_path = ''
as $$
  select pg_catalog.floor(
    extract(epoch from pg_catalog.clock_timestamp()) * 1000
  )::bigint;
$$;

revoke all on function public.draw_next_stone(uuid, uuid) from public, anon, authenticated;
revoke all on function public.set_room_status(uuid, text) from public, anon, authenticated;
revoke all on function public.get_room_snapshot(uuid) from public, anon, authenticated;
revoke all on function public.get_server_time_ms() from public, anon, authenticated;

grant execute on function public.draw_next_stone(uuid, uuid) to authenticated;
grant execute on function public.set_room_status(uuid, text) to authenticated;
grant execute on function public.get_room_snapshot(uuid) to authenticated;
grant execute on function public.get_server_time_ms() to authenticated;
