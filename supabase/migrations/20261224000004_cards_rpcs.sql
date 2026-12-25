create or replace function public.make_grid_75()
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  cells jsonb := '[]'::jsonb;
  row_cells jsonb;
  number_matrix integer[][] := pg_catalog.array_fill(0, array[5, 5]);
  sampled_numbers integer[];
  column_min integer;
  column_max integer;
  row_index integer;
  column_index integer;
begin
  for column_index in 1..5 loop
    column_min := ((column_index - 1) * 15) + 1;
    column_max := column_index * 15;

    select pg_catalog.array_agg(candidate.number order by candidate.number)
      into sampled_numbers
    from (
      select numbers.number
      from pg_catalog.generate_series(column_min, column_max) as numbers(number)
      order by pg_catalog.random()
      limit 5
    ) as candidate;

    for row_index in 1..5 loop
      number_matrix[column_index][row_index] := sampled_numbers[row_index];
    end loop;
  end loop;

  for row_index in 1..5 loop
    row_cells := '[]'::jsonb;
    for column_index in 1..5 loop
      if row_index = 3 and column_index = 3 then
        row_cells := row_cells || pg_catalog.jsonb_build_array('FREE');
      else
        row_cells := row_cells || pg_catalog.jsonb_build_array(
          number_matrix[column_index][row_index]
        );
      end if;
    end loop;
    cells := cells || pg_catalog.jsonb_build_array(row_cells);
  end loop;

  return pg_catalog.jsonb_build_object('mode', '75', 'cells', cells);
end;
$$;

create or replace function public.make_grid_90()
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  column_counts integer[] := pg_catalog.array_fill(1, array[9]);
  row_fill_counts integer[] := pg_catalog.array_fill(0, array[3]);
  selected_rows integer[];
  used_counts integer[] := pg_catalog.array_fill(0, array[9]);
  positions boolean[][] := pg_catalog.array_fill(false, array[3, 9]);
  numbers_by_column integer[][] := pg_catalog.array_fill(0, array[9, 3]);
  sampled_numbers integer[];
  cells jsonb := '[]'::jsonb;
  row_cells jsonb;
  column_min integer;
  column_max integer;
  column_index integer;
  row_index integer;
  increment_index integer;
  selected_column integer;
  selected_row integer;
  number_index integer;
begin
  for increment_index in 1..6 loop
    select columns.column_index
      into selected_column
    from pg_catalog.generate_series(1, 9) as columns(column_index)
    where column_counts[columns.column_index] < 3
    order by pg_catalog.random()
    limit 1;
    column_counts[selected_column] := column_counts[selected_column] + 1;
  end loop;

  for selected_column in
    select columns.column_index
    from pg_catalog.generate_series(1, 9) as columns(column_index)
    order by column_counts[columns.column_index] desc, pg_catalog.random()
  loop
    select pg_catalog.array_agg(chosen.row_index)
      into selected_rows
    from (
      select rows.row_index
      from pg_catalog.generate_series(1, 3) as rows(row_index)
      order by row_fill_counts[rows.row_index] asc, pg_catalog.random()
      limit column_counts[selected_column]
    ) as chosen;

    foreach selected_row in array selected_rows loop
      positions[selected_row][selected_column] := true;
      row_fill_counts[selected_row] := row_fill_counts[selected_row] + 1;
    end loop;
  end loop;

  if row_fill_counts <> array[5, 5, 5] then
    raise exception 'grid_90_position_generation_failed';
  end if;

  for column_index in 1..9 loop
    column_min := case
      when column_index = 1 then 1
      else (column_index - 1) * 10
    end;
    column_max := case
      when column_index = 1 then 9
      when column_index = 9 then 90
      else column_index * 10 - 1
    end;

    select pg_catalog.array_agg(chosen.number order by chosen.number)
      into sampled_numbers
    from (
      select numbers.number
      from pg_catalog.generate_series(column_min, column_max) as numbers(number)
      order by pg_catalog.random()
      limit column_counts[column_index]
    ) as chosen;

    for number_index in 1..column_counts[column_index] loop
      numbers_by_column[column_index][number_index] := sampled_numbers[number_index];
    end loop;
  end loop;

  for row_index in 1..3 loop
    row_cells := '[]'::jsonb;
    for column_index in 1..9 loop
      if positions[row_index][column_index] then
        used_counts[column_index] := used_counts[column_index] + 1;
        row_cells := row_cells || pg_catalog.jsonb_build_array(
          numbers_by_column[column_index][used_counts[column_index]]
        );
      else
        row_cells := row_cells || '[null]'::jsonb;
      end if;
    end loop;
    cells := cells || pg_catalog.jsonb_build_array(row_cells);
  end loop;

  return pg_catalog.jsonb_build_object('mode', '90', 'cells', cells);
end;
$$;

create or replace function public.card_numbers(p_grid jsonb)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    pg_catalog.array_agg(
      (cells.cell_value #>> '{}')::integer
      order by rows.row_index, cells.column_index
    ) filter (where pg_catalog.jsonb_typeof(cells.cell_value) = 'number'),
    array[]::integer[]
  )
  from pg_catalog.jsonb_array_elements(p_grid -> 'cells')
    with ordinality as rows(row_value, row_index)
  cross join lateral pg_catalog.jsonb_array_elements(rows.row_value)
    with ordinality as cells(cell_value, column_index);
$$;

create or replace function public.generate_card(round_id uuid)
returns public.cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_round_id uuid := round_id;
  caller_id uuid := auth.uid();
  target_room_id uuid;
  target_round_number integer;
  latest_round_number integer;
  target_round_status text;
  target_drawn_numbers integer[];
  member_is_banned boolean;
  room_mode text;
  should_auto_mark boolean;
  generated_grid jsonb;
  initial_marks integer[];
  existing_card public.cards;
  inserted_card public.cards;
  grid_is_unique boolean;
  attempt integer;
begin
  if caller_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select r.room_id, r.round_number, r.status, r.drawn_numbers
    into target_room_id, target_round_number, target_round_status, target_drawn_numbers
  from public.rounds as r
  where r.id = requested_round_id
  for update;

  if not found then
    raise exception 'round_not_found' using errcode = 'P0001';
  end if;

  select rp.is_banned into member_is_banned
  from public.room_players as rp
  where rp.room_id = target_room_id
    and rp.user_id = caller_id
  for update;

  if not found then
    raise exception 'room_not_member' using errcode = 'P0001';
  end if;
  if member_is_banned then
    raise exception 'player_banned' using errcode = 'P0001';
  end if;

  if target_round_status = 'finished' then
    raise exception 'round_finished' using errcode = 'P0001';
  end if;

  select pg_catalog.max(r.round_number)
    into latest_round_number
  from public.rounds as r
  where r.room_id = target_room_id;

  if target_round_number is distinct from latest_round_number then
    raise exception 'round_not_current' using errcode = 'P0001';
  end if;

  select c.* into existing_card
  from public.cards as c
  where c.round_id = requested_round_id
    and c.user_id = caller_id
    and c.card_index = 1;

  if found then
    return existing_card;
  end if;

  select rm.mode, rm.auto_mark
    into room_mode, should_auto_mark
  from public.rooms as rm
  where rm.id = target_room_id;

  if not found then
    raise exception 'room_not_found' using errcode = 'P0001';
  end if;

  for attempt in 1..100 loop
    if room_mode = '75' then
      generated_grid := public.make_grid_75();
    elsif room_mode = '90' then
      generated_grid := public.make_grid_90();
    else
      raise exception 'invalid_room_mode' using errcode = 'P0001';
    end if;

    select not exists (
      select 1
      from public.cards as c
      where c.round_id = requested_round_id
        and pg_catalog.md5(c.grid::text) = pg_catalog.md5(generated_grid::text)
    )
    into grid_is_unique;

    if not grid_is_unique then
      continue;
    end if;

    initial_marks := array[]::integer[];
    if should_auto_mark then
      select coalesce(
        pg_catalog.array_agg(draws.drawn_number order by draws.drawn_number),
        array[]::integer[]
      )
        into initial_marks
      from pg_catalog.unnest(target_drawn_numbers) as draws(drawn_number)
      where draws.drawn_number = any(public.card_numbers(generated_grid));
    end if;

    begin
      insert into public.cards (
        round_id,
        user_id,
        card_index,
        grid,
        marked_numbers
      )
      values (
        requested_round_id,
        caller_id,
        1,
        generated_grid,
        initial_marks
      )
      returning * into inserted_card;

      return inserted_card;
    exception
      when unique_violation then
        select c.* into existing_card
        from public.cards as c
        where c.round_id = requested_round_id
          and c.user_id = caller_id
          and c.card_index = 1;

        if found then
          return existing_card;
        end if;
    end;
  end loop;

  raise exception 'card_generation_failed' using errcode = 'P0001';
end;
$$;

revoke all on function public.make_grid_75() from public, anon, authenticated;
revoke all on function public.make_grid_90() from public, anon, authenticated;
revoke all on function public.card_numbers(jsonb) from public, anon, authenticated;
revoke all on function public.generate_card(uuid) from public, anon, authenticated;

grant execute on function public.generate_card(uuid) to authenticated;
