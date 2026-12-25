alter table public.claims
  add column reason text,
  add column prize_id uuid references public.prizes (id);

create or replace function public.claim_bingo(
  round_id uuid,
  card_id uuid,
  claimed_mode text,
  idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_round_id uuid := round_id;
  requested_card_id uuid := card_id;
  requested_mode text := claimed_mode;
  requested_key text := idempotency_key;
  caller_id uuid := auth.uid();
  target_room_id uuid;
  target_round_status text;
  target_drawn_numbers integer[];
  target_room_status text;
  target_win_rules jsonb;
  target_nickname text;
  card_grid jsonb;
  card_index_value integer;
  latest_round_id uuid;
  existing_claim public.claims;
  new_claim_id uuid;
  winning_prize_id uuid;
  winner_limit integer;
  winner_limit_text text;
  current_winners integer;
  is_complete boolean := false;
  is_valid boolean := false;
  invalid_reason text;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if requested_mode is null
    or requested_mode not in ('line', 'full_card')
    or requested_key is null
    or pg_catalog.btrim(requested_key) = ''
    or pg_catalog.char_length(requested_key) > 128
  then
    raise exception 'invalid_claim' using errcode = 'P0001';
  end if;

  select r.room_id, r.status, r.drawn_numbers
    into target_room_id, target_round_status, target_drawn_numbers
  from public.rounds as r
  where r.id = requested_round_id
  for update of r;

  if not found then
    raise exception 'round_not_found' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.room_players as rp
    where rp.room_id = target_room_id
      and rp.user_id = caller_id
      and not rp.is_banned
  ) then
    if exists (
      select 1
      from public.room_players as rp
      where rp.room_id = target_room_id
        and rp.user_id = caller_id
        and rp.is_banned
    ) then
      raise exception 'player_banned' using errcode = 'P0001';
    end if;
    raise exception 'not_room_member' using errcode = 'P0001';
  end if;

  select c.grid, c.card_index
    into card_grid, card_index_value
  from public.cards as c
  where c.id = requested_card_id
    and c.round_id = requested_round_id
    and c.user_id = caller_id;

  if not found then
    raise exception 'card_not_owned' using errcode = 'P0001';
  end if;

  select c.*
    into existing_claim
  from public.claims as c
  where c.round_id = requested_round_id
    and c.user_id = caller_id
    and c.idempotency_key = requested_key;

  if found then
    return pg_catalog.jsonb_build_object(
      'claim_id', existing_claim.id,
      'valid', existing_claim.status = 'valid',
      'reason', existing_claim.reason,
      'claimed_mode', existing_claim.claimed_mode,
      'prize_id', existing_claim.prize_id,
      'duplicate', true
    );
  end if;

  select rm.status, rm.win_rules
    into target_room_status, target_win_rules
  from public.rooms as rm
  where rm.id = target_room_id
  for update of rm;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;

  select r.id
    into latest_round_id
  from public.rounds as r
  where r.room_id = target_room_id
  order by r.round_number desc
  limit 1;

  if latest_round_id is distinct from requested_round_id then
    raise exception 'round_not_current' using errcode = 'P0001';
  end if;

  if target_round_status not in ('playing', 'paused')
    or target_room_status not in ('playing', 'paused')
  then
    raise exception 'round_not_claimable' using errcode = 'P0001';
  end if;

  if target_win_rules #> array[requested_mode, 'enabled'] is distinct from 'true'::jsonb then
    raise exception 'mode_disabled' using errcode = 'P0001';
  end if;

  select p.nickname
    into target_nickname
  from public.profiles as p
  where p.id = caller_id
  for update of p;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.claims as c
    where c.user_id = caller_id
      and c.status = 'invalid'
      and c.created_at > pg_catalog.clock_timestamp() - interval '3 seconds'
  ) then
    raise exception 'too_many_claims' using errcode = 'P0001';
  end if;

  if requested_mode = 'line' then
    select exists (
      select 1
      from pg_catalog.jsonb_array_elements(card_grid -> 'cells') as grid_rows(row_cells)
      where not exists (
        select 1
        from pg_catalog.jsonb_array_elements(grid_rows.row_cells) as grid_cells(cell)
        where pg_catalog.jsonb_typeof(grid_cells.cell) = 'number'
          and not (
            (grid_cells.cell #>> '{}')::integer = any(target_drawn_numbers)
          )
      )
    )
    into is_complete;
  else
    select public.card_numbers(card_grid) <@ target_drawn_numbers
      into is_complete;
  end if;

  if is_complete then
    winner_limit_text := target_win_rules #>> array[requested_mode, 'max_winners'];
    if winner_limit_text is null then
      winner_limit := 1;
    elsif winner_limit_text !~ '^[1-9][0-9]{0,8}$' then
      raise exception 'invalid_win_rules' using errcode = 'P0001';
    else
      winner_limit := winner_limit_text::integer;
    end if;

    select pg_catalog.count(*)::integer
      into current_winners
    from public.claims as c
    where c.round_id = requested_round_id
      and c.claimed_mode = requested_mode
      and c.status = 'valid';

    if current_winners >= winner_limit then
      invalid_reason := 'no_slot_left';
    else
      is_valid := true;
    end if;
  else
    invalid_reason := 'not_complete';
  end if;

  if is_valid then
    select p.id
      into winning_prize_id
    from public.prizes as p
    where p.round_id = requested_round_id
      and p.win_mode = requested_mode
      and p.winner_user_id is null
    order by p.slot_index
    limit 1
    for update of p;

    if found then
      update public.prizes as p
      set winner_user_id = caller_id
      where p.id = winning_prize_id;
    end if;
  end if;

  insert into public.claims (
    round_id,
    card_id,
    user_id,
    claimed_mode,
    idempotency_key,
    status,
    reason,
    prize_id,
    created_at
  )
  values (
    requested_round_id,
    requested_card_id,
    caller_id,
    requested_mode,
    requested_key,
    case when is_valid then 'valid' else 'invalid' end,
    invalid_reason,
    winning_prize_id,
    pg_catalog.clock_timestamp()
  )
  returning id into new_claim_id;

  if is_valid then
    if requested_mode = 'line' then
      update public.profiles as p
      set lines_won = p.lines_won + 1
      where p.id = caller_id;
    else
      update public.profiles as p
      set full_cards_won = p.full_cards_won + 1
      where p.id = caller_id;

      update public.rounds as r
      set status = 'finished'
      where r.id = requested_round_id;

      update public.rooms as rm
      set status = 'finished'
      where rm.id = target_room_id;
    end if;
  end if;

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'claim_id', new_claim_id,
      'user_id', caller_id,
      'nickname', target_nickname,
      'card_index', card_index_value,
      'claimed_mode', requested_mode
    ),
    'BINGO_CHECKING',
    'room:' || target_room_id::text,
    true
  );

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'claim_id', new_claim_id,
      'user_id', caller_id,
      'card_index', card_index_value,
      'claimed_mode', requested_mode,
      'valid', is_valid,
      'prize_id', winning_prize_id
    ),
    'BINGO_RESULT',
    'room:' || target_room_id::text,
    true
  );

  if is_valid and requested_mode = 'full_card' then
    perform realtime.send(
      pg_catalog.jsonb_build_object('status', 'finished'),
      'ROOM_STATUS_CHANGED',
      'room:' || target_room_id::text,
      true
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'claim_id', new_claim_id,
    'valid', is_valid,
    'reason', invalid_reason,
    'claimed_mode', requested_mode,
    'prize_id', winning_prize_id,
    'duplicate', false
  );
end;
$$;

create or replace function public.reset_round(room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_room_id uuid := room_id;
  caller_id uuid := auth.uid();
  current_round_id uuid;
  current_round_number integer;
  current_round_status text;
  latest_round_id uuid;
  target_host_id uuid;
  next_round_id uuid;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  loop
    select r.id, r.round_number, r.status
      into current_round_id, current_round_number, current_round_status
    from public.rounds as r
    where r.room_id = requested_room_id
    order by r.round_number desc
    limit 1
    for update of r;

    if not found then
      raise exception 'round_not_found' using errcode = 'P0001';
    end if;

    select r.id
      into latest_round_id
    from public.rounds as r
    where r.room_id = requested_room_id
    order by r.round_number desc
    limit 1;

    exit when latest_round_id = current_round_id;
  end loop;

  select rm.host_id
    into target_host_id
  from public.rooms as rm
  where rm.id = requested_room_id
  for update of rm;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;
  if caller_id <> target_host_id then
    raise exception 'not_host' using errcode = 'P0001';
  end if;

  if current_round_status = 'lobby' then
    return pg_catalog.jsonb_build_object(
      'round_id', current_round_id,
      'round_number', current_round_number
    );
  end if;

  update public.rounds as r
  set status = 'finished'
  where r.id = current_round_id;

  insert into public.rounds (room_id, round_number, status)
  values (requested_room_id, current_round_number + 1, 'lobby')
  returning id into next_round_id;

  update public.rooms as rm
  set status = 'lobby'
  where rm.id = requested_room_id;

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'status', 'lobby',
      'reason', 'manual'
    ),
    'ROOM_STATUS_CHANGED',
    'room:' || requested_room_id::text,
    true
  );

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'target_user_id', target_host_id,
      'action', 'reset_round'
    ),
    'PLAYER_MODERATED',
    'room:' || requested_room_id::text,
    true
  );

  return pg_catalog.jsonb_build_object(
    'round_id', next_round_id,
    'round_number', current_round_number + 1
  );
end;
$$;

revoke all on function public.claim_bingo(uuid, uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.reset_round(uuid)
  from public, anon, authenticated;

grant execute on function public.claim_bingo(uuid, uuid, text, text)
  to authenticated;
grant execute on function public.reset_round(uuid)
  to authenticated;
