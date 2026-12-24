-- Run against a local Supabase database as postgres. The transaction rolls back
-- all fixture users and rows when the checks finish.
begin;

insert into auth.users (id, email, raw_user_meta_data, is_anonymous)
values
  (
    '00000000-0000-0000-0000-0000000000a1',
    'rls-user-a@example.test',
    '{"nickname":"RLS User A"}'::jsonb,
    true
  ),
  (
    '00000000-0000-0000-0000-0000000000b2',
    'rls-user-b@example.test',
    '{"nickname":"RLS User B"}'::jsonb,
    true
  )
on conflict (id) do nothing;

insert into public.profiles (id, nickname, is_guest)
values
  ('00000000-0000-0000-0000-0000000000a1', 'RLS User A', true),
  ('00000000-0000-0000-0000-0000000000b2', 'RLS User B', true)
on conflict (id) do nothing;

insert into public.rooms (id, code, host_id, mode, draw_mode)
values
  (
    '00000000-0000-0000-0000-0000000000c1',
    'RLS-CHECK-A',
    '00000000-0000-0000-0000-0000000000a1',
    '75',
    'manual'
  ),
  (
    '00000000-0000-0000-0000-0000000000c2',
    'RLS-CHECK-B',
    '00000000-0000-0000-0000-0000000000b2',
    '75',
    'manual'
  )
on conflict (id) do nothing;

insert into public.room_players (room_id, user_id, role)
values
  (
    '00000000-0000-0000-0000-0000000000c1',
    '00000000-0000-0000-0000-0000000000a1',
    'host'
  ),
  (
    '00000000-0000-0000-0000-0000000000c2',
    '00000000-0000-0000-0000-0000000000b2',
    'host'
  )
on conflict (room_id, user_id) do nothing;

insert into public.rounds (id, room_id, round_number, drawn_numbers)
values
  (
    '00000000-0000-0000-0000-0000000000d1',
    '00000000-0000-0000-0000-0000000000c1',
    1,
    array[1, 2, 3]
  ),
  (
    '00000000-0000-0000-0000-0000000000d2',
    '00000000-0000-0000-0000-0000000000c2',
    1,
    array[4, 5, 6]
  )
on conflict (id) do nothing;

insert into public.cards (id, round_id, user_id, card_index, grid)
values
  (
    '00000000-0000-0000-0000-0000000000e1',
    '00000000-0000-0000-0000-0000000000d1',
    '00000000-0000-0000-0000-0000000000a1',
    1,
    '{"mode":"75","cells":[[1,2,3,4,5]]}'::jsonb
  ),
  (
    '00000000-0000-0000-0000-0000000000e2',
    '00000000-0000-0000-0000-0000000000d2',
    '00000000-0000-0000-0000-0000000000b2',
    1,
    '{"mode":"75","cells":[[6,7,8,9,10]]}'::jsonb
  )
on conflict (id) do nothing;

insert into public.prizes (
  id,
  room_id,
  round_id,
  win_mode,
  slot_index,
  prize_type,
  title,
  reveal_mode
)
values
  (
    '00000000-0000-0000-0000-0000000000f1',
    '00000000-0000-0000-0000-0000000000c1',
    '00000000-0000-0000-0000-0000000000d1',
    'line',
    1,
    'physical',
    'Prize A',
    'on_win'
  ),
  (
    '00000000-0000-0000-0000-0000000000f2',
    '00000000-0000-0000-0000-0000000000c2',
    '00000000-0000-0000-0000-0000000000d2',
    'line',
    1,
    'physical',
    'Prize B',
    'on_win'
  )
on conflict (id) do nothing;

insert into public.claims (
  id,
  round_id,
  card_id,
  user_id,
  claimed_mode,
  idempotency_key
)
values (
  '00000000-0000-0000-0000-0000000000a2',
  '00000000-0000-0000-0000-0000000000d1',
  '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-0000000000a1',
  'line',
  'rls-check-claim'
)
on conflict (id) do nothing;

set local role authenticated;
select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-0000000000a1',
  true
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',
  true
);

do $$
declare
  affected_rows integer;
  visible_prizes integer;
begin
  update public.profiles
  set nickname = 'Unauthorized edit'
  where id = '00000000-0000-0000-0000-0000000000b2';
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'RLS check failed: user A edited user B profile';
  end if;

  update public.profiles
  set nickname = 'RLS User A Updated'
  where id = '00000000-0000-0000-0000-0000000000a1';
  get diagnostics affected_rows = row_count;
  if affected_rows <> 1 then
    raise exception 'RLS check failed: user A could not update own nickname';
  end if;

  begin
    update public.profiles
    set quinas_won = 99
    where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'RLS check failed: own profile statistics were writable';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.profiles
    set bio = 'Not editable in MVP-03'
    where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'RLS check failed: bio was writable by the client';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.profiles
    set theme_pref = 'dark'
    where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'RLS check failed: theme_pref was writable by the client';
  exception
    when insufficient_privilege then null;
  end;

  begin
    update public.rounds
    set drawn_numbers = array[75]
    where id = '00000000-0000-0000-0000-0000000000d1';
    raise exception 'RLS check failed: drawn_numbers was writable';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform drawn_numbers
    from public.rounds
    where id = '00000000-0000-0000-0000-0000000000d1';
    raise exception 'RLS check failed: drawn_numbers was readable';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.claims (
      round_id,
      card_id,
      user_id,
      claimed_mode,
      idempotency_key
    )
    values (
      '00000000-0000-0000-0000-0000000000d1',
      '00000000-0000-0000-0000-0000000000e1',
      '00000000-0000-0000-0000-0000000000a1',
      'line',
      'forbidden-claim'
    );
    raise exception 'RLS check failed: client inserted a claim';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.cards (round_id, user_id, card_index, grid)
    values (
      '00000000-0000-0000-0000-0000000000d1',
      '00000000-0000-0000-0000-0000000000a1',
      2,
      '{"mode":"75","cells":[[11,12,13,14,15]]}'::jsonb
    );
    raise exception 'RLS check failed: client inserted a card';
  exception
    when insufficient_privilege then null;
  end;

  begin
    perform id from public.prizes limit 1;
    raise exception 'RLS check failed: prizes table was readable';
  exception
    when insufficient_privilege then null;
  end;

  select count(*) into visible_prizes
  from public.public_prizes
  where room_id = '00000000-0000-0000-0000-0000000000c2';
  if visible_prizes <> 0 then
    raise exception 'RLS check failed: user A saw prizes from user B room';
  end if;

  if public.is_room_member(
    public.topic_room_id('room:00000000-0000-0000-0000-0000000000c2')
  ) then
    raise exception 'RLS check failed: user A is a member of user B room topic';
  end if;

  perform set_config(
    'realtime.topic',
    'room:00000000-0000-0000-0000-0000000000c2',
    true
  );
  begin
    insert into realtime.messages (topic, extension, payload, private)
    values (
      'room:00000000-0000-0000-0000-0000000000c2',
      'presence',
      '{}'::jsonb,
      true
    );
    raise exception 'RLS check failed: user A entered user B realtime topic';
  exception
    when insufficient_privilege then null;
  end;

  raise notice 'RLS checks passed for user A against user B data.';
end;
$$;

rollback;
