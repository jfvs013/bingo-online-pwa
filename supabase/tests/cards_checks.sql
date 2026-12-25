begin;

do $$
declare
  grid_75 jsonb;
  grid_90 jsonb;
  card_numbers integer[];
  previous_numbers integer[] := pg_catalog.array_fill(null::integer, array[9]);
  column_counts integer[];
  number_value integer;
  row_count integer;
  unique_grid_count integer;
  row_index integer;
  column_index integer;
  iteration integer;
  test_user_id uuid;
  test_room_id uuid := pg_catalog.gen_random_uuid();
  test_round_id uuid := pg_catalog.gen_random_uuid();
  first_user_id uuid;
  generated_card public.cards;
  unique_card_count integer;
begin
  for iteration in 1..1000 loop
    grid_75 := public.make_grid_75();
    card_numbers := public.card_numbers(grid_75);

    if grid_75 ->> 'mode' <> '75'
      or pg_catalog.jsonb_array_length(grid_75 -> 'cells') <> 5
      or pg_catalog.cardinality(card_numbers) <> 24
      or (select pg_catalog.count(distinct value) from pg_catalog.unnest(card_numbers) as grid_values(value)) <> 24
      or grid_75 -> 'cells' -> 2 -> 2 <> '"FREE"'::jsonb
    then
      raise exception 'invalid_75_grid_structure';
    end if;

    for row_index in 0..4 loop
      if pg_catalog.jsonb_array_length(grid_75 -> 'cells' -> row_index) <> 5 then
        raise exception 'invalid_75_row_width';
      end if;
      for column_index in 0..4 loop
        if row_index = 2 and column_index = 2 then
          continue;
        end if;
        number_value := (grid_75 -> 'cells' -> row_index -> column_index #>> '{}')::integer;
        if number_value < (column_index * 15) + 1
          or number_value > (column_index + 1) * 15
        then
          raise exception 'invalid_75_column_range';
        end if;
      end loop;
    end loop;

    grid_90 := public.make_grid_90();
    card_numbers := public.card_numbers(grid_90);
    column_counts := pg_catalog.array_fill(0, array[9]);
    previous_numbers := pg_catalog.array_fill(null::integer, array[9]);

    if grid_90 ->> 'mode' <> '90'
      or pg_catalog.jsonb_array_length(grid_90 -> 'cells') <> 3
      or pg_catalog.cardinality(card_numbers) <> 15
      or (select pg_catalog.count(distinct value) from pg_catalog.unnest(card_numbers) as grid_values(value)) <> 15
    then
      raise exception 'invalid_90_grid_structure';
    end if;

    for row_index in 0..2 loop
      if pg_catalog.jsonb_array_length(grid_90 -> 'cells' -> row_index) <> 9 then
        raise exception 'invalid_90_row_width';
      end if;

      row_count := 0;
      for column_index in 0..8 loop
        if pg_catalog.jsonb_typeof(grid_90 -> 'cells' -> row_index -> column_index) = 'null' then
          continue;
        end if;

        number_value := (grid_90 -> 'cells' -> row_index -> column_index #>> '{}')::integer;
        row_count := row_count + 1;
        column_counts[column_index + 1] := column_counts[column_index + 1] + 1;

        if number_value < (case when column_index = 0 then 1 else column_index * 10 end)
          or number_value > (case
            when column_index = 0 then 9
            when column_index = 8 then 90
            else (column_index + 1) * 10 - 1
          end)
          or (previous_numbers[column_index + 1] is not null
            and number_value <= previous_numbers[column_index + 1])
        then
          raise exception 'invalid_90_column_values';
        end if;
        previous_numbers[column_index + 1] := number_value;
      end loop;

      if row_count <> 5 then
        raise exception 'invalid_90_row_distribution';
      end if;
    end loop;

    if exists (
      select 1
      from pg_catalog.unnest(column_counts) as counts(value)
      where counts.value not between 1 and 3
    ) then
      raise exception 'invalid_90_column_distribution';
    end if;
  end loop;

  for iteration in 1..50 loop
    test_user_id := pg_catalog.gen_random_uuid();
    if iteration = 1 then
      first_user_id := test_user_id;
    end if;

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
    values (
      test_user_id,
      'authenticated',
      'authenticated',
      'cards-check-' || test_user_id::text || '@example.invalid',
      '',
      pg_catalog.now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      pg_catalog.jsonb_build_object('nickname', 'Cards test ' || iteration),
      false
    );

    if iteration = 1 then
      insert into public.rooms (id, code, host_id, mode, draw_mode, max_players)
      values (
        test_room_id,
        'T' || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(test_room_id::text, '-', ''), 1, 5)),
        test_user_id,
        '75',
        'manual',
        50
      );

      insert into public.rounds (id, room_id, round_number, status)
      values (test_round_id, test_room_id, 1, 'lobby');
    end if;

    insert into public.room_players (room_id, user_id, role)
    values (
      test_room_id,
      test_user_id,
      case when iteration = 1 then 'host' else 'player' end
    );

    perform pg_catalog.set_config('request.jwt.claim.sub', test_user_id::text, true);
    generated_card := public.generate_card(test_round_id);
  end loop;

  select pg_catalog.count(*), pg_catalog.count(distinct pg_catalog.md5(c.grid::text))
    into unique_card_count, unique_grid_count
  from public.cards as c
  where c.round_id = test_round_id;

  if unique_card_count <> 50 or unique_grid_count <> 50 then
    raise exception 'expected_50_unique_cards';
  end if;

  perform pg_catalog.set_config('request.jwt.claim.sub', first_user_id::text, true);
  generated_card := public.generate_card(test_round_id);

  select pg_catalog.count(*) into unique_card_count
  from public.cards as c
  where c.round_id = test_round_id;

  if unique_card_count <> 50 then
    raise exception 'generate_card_not_idempotent';
  end if;
end;
$$;

rollback;
