create or replace function public.create_room(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  caller_id uuid := auth.uid();
  generated_code text;
  random_bytes bytea;
  new_room_id uuid;
  new_round_id uuid;
  max_players_value integer;
  auto_interval_value integer;
  min_delay_value integer;
  history_count_value integer;
  mode_value text;
  draw_mode_value text;
  auto_mark_value boolean;
  attempt integer;
  char_index integer;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'object' then
    raise exception 'invalid_config' using errcode = 'P0001';
  end if;

  mode_value := payload ->> 'mode';
  draw_mode_value := payload ->> 'draw_mode';

  if pg_catalog.jsonb_typeof(payload -> 'mode') is distinct from 'string'
    or mode_value not in ('75', '90')
    or pg_catalog.jsonb_typeof(payload -> 'draw_mode') is distinct from 'string'
    or draw_mode_value not in ('manual', 'auto')
    or pg_catalog.jsonb_typeof(payload -> 'auto_mark') is distinct from 'boolean'
    or coalesce(payload ->> 'max_players', '') !~ '^[0-9]+$'
    or pg_catalog.char_length(payload ->> 'max_players') > 3
    or coalesce(payload ->> 'auto_interval_sec', '') !~ '^[0-9]+$'
    or pg_catalog.char_length(payload ->> 'auto_interval_sec') > 3
    or coalesce(payload ->> 'min_delay_sec', '') !~ '^[0-9]+$'
    or pg_catalog.char_length(payload ->> 'min_delay_sec') > 3
    or coalesce(payload ->> 'history_count', '') !~ '^[0-9]+$'
    or pg_catalog.char_length(payload ->> 'history_count') > 3
  then
    raise exception 'invalid_config' using errcode = 'P0001';
  end if;

  max_players_value := (payload ->> 'max_players')::integer;
  auto_interval_value := (payload ->> 'auto_interval_sec')::integer;
  min_delay_value := (payload ->> 'min_delay_sec')::integer;
  history_count_value := (payload ->> 'history_count')::integer;
  auto_mark_value := (payload ->> 'auto_mark')::boolean;

  if max_players_value not between 2 and 50
    or min_delay_value not between 5 and 60
    or auto_interval_value < min_delay_value
    or auto_interval_value > 120
    or history_count_value not between 1 and 6
  then
    raise exception 'invalid_config' using errcode = 'P0001';
  end if;

  for attempt in 1..10 loop
    random_bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
    generated_code := '';

    for char_index in 0..5 loop
      generated_code := generated_code || pg_catalog.substr(
        alphabet,
        (pg_catalog.get_byte(random_bytes, char_index) % 32) + 1,
        1
      );
    end loop;

    begin
      insert into public.rooms (
        code,
        host_id,
        is_public,
        max_players,
        mode,
        draw_mode,
        auto_interval_sec,
        min_delay_sec,
        history_count,
        auto_mark,
        near_win_alert,
        allow_diagonal_quina,
        win_rules,
        status
      )
      values (
        generated_code,
        caller_id,
        false,
        max_players_value,
        mode_value,
        draw_mode_value,
        auto_interval_value,
        min_delay_value,
        history_count_value,
        auto_mark_value,
        false,
        false,
        '{"line":{"enabled":true,"max_winners":1},"full_card":{"enabled":true,"max_winners":1}}'::jsonb,
        'lobby'
      )
      returning id into new_room_id;

      exit;
    exception
      when unique_violation then
        if attempt = 10 then
          raise exception 'room_code_generation_failed' using errcode = 'P0001';
        end if;
    end;
  end loop;

  insert into public.rounds (room_id, round_number, status)
  values (new_room_id, 1, 'lobby')
  returning id into new_round_id;

  insert into public.room_players (room_id, user_id, role)
  values (new_room_id, caller_id, 'host');

  return pg_catalog.jsonb_build_object(
    'room_id', new_room_id,
    'code', generated_code,
    'round_id', new_round_id
  );
end;
$$;

create or replace function public.join_room_by_code(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  normalized_code text;
  target_room_id uuid;
  room_capacity integer;
  member_role text;
  member_is_banned boolean;
  already_member boolean;
  active_players integer;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  normalized_code := pg_catalog.upper(pg_catalog.btrim(coalesce(code, '')));
  if normalized_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'invalid_code' using errcode = 'P0001';
  end if;

  select r.id, r.max_players
    into target_room_id, room_capacity
  from public.rooms as r
  where r.code = normalized_code
  for update;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;

  select rp.role, rp.is_banned
    into member_role, member_is_banned
  from public.room_players as rp
  where rp.room_id = target_room_id
    and rp.user_id = caller_id;
  already_member := found;

  if already_member and member_is_banned then
    raise exception 'player_banned' using errcode = 'P0001';
  end if;

  if already_member then
    return pg_catalog.jsonb_build_object(
      'room_id', target_room_id,
      'role', member_role,
      'already_member', true
    );
  end if;

  select count(*)::integer
    into active_players
  from public.room_players as rp
  where rp.room_id = target_room_id
    and not rp.is_banned;

  if active_players >= room_capacity then
    raise exception 'room_full' using errcode = 'P0001';
  end if;

  insert into public.room_players (room_id, user_id, role)
  values (target_room_id, caller_id, 'player');

  return pg_catalog.jsonb_build_object(
    'room_id', target_room_id,
    'role', 'player',
    'already_member', false
  );
end;
$$;

revoke all on function public.create_room(jsonb) from public, anon, authenticated;
revoke all on function public.join_room_by_code(text) from public, anon, authenticated;

grant execute on function public.create_room(jsonb) to authenticated;
grant execute on function public.join_room_by_code(text) to authenticated;
