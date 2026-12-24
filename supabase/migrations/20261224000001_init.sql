create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  bio text,
  avatar_url text,
  is_guest boolean not null default true,
  games_played integer not null default 0,
  quinas_won integer not null default 0,
  quadras_won integer not null default 0,
  lines_won integer not null default 0,
  full_cards_won integer not null default 0,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  theme_pref text not null default 'system',
  created_at timestamptz not null default now()
);

create table public.host_presets (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  config jsonb not null,
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references public.profiles (id),
  is_public boolean not null default false,
  max_players integer not null default 50 check (max_players between 2 and 50),
  mode text not null check (mode in ('75', '90')),
  draw_mode text not null check (draw_mode in ('manual', 'auto')),
  auto_interval_sec integer not null default 8,
  min_delay_sec integer not null default 5,
  history_count integer not null default 5 check (history_count between 1 and 6),
  auto_mark boolean not null default false,
  near_win_alert boolean not null default false,
  allow_diagonal_quina boolean not null default false,
  win_rules jsonb not null default '{}'::jsonb,
  status text not null default 'lobby'
    check (status in ('lobby', 'playing', 'paused', 'finished')),
  created_at timestamptz not null default now()
);

create table public.room_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('host', 'player')),
  is_muted boolean not null default false,
  is_banned boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_number integer not null,
  drawn_numbers integer[] not null default '{}',
  last_drawn_at timestamptz,
  status text not null default 'lobby'
    check (status in ('lobby', 'playing', 'paused', 'finished')),
  unique (room_id, round_number)
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_index integer not null check (card_index between 1 and 5),
  grid jsonb not null,
  marked_numbers integer[] not null default '{}',
  unique (round_id, user_id, card_index)
);

create unique index cards_round_grid_md5_key
  on public.cards (round_id, md5(grid::text));

create table public.prizes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  round_id uuid not null references public.rounds (id) on delete cascade,
  win_mode text not null,
  slot_index integer not null,
  prize_type text not null check (prize_type in ('physical', 'cash')),
  title text not null,
  cash_amount numeric,
  storage_path text,
  reveal_mode text not null check (reveal_mode in ('on_click', 'on_win')),
  is_revealed boolean not null default false,
  winner_user_id uuid references public.profiles (id),
  unique (round_id, win_mode, slot_index),
  check (prize_type <> 'cash' or storage_path is null)
);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  claimed_mode text not null,
  idempotency_key text not null,
  status text not null default 'pending'
    check (status in ('pending', 'valid', 'invalid')),
  created_at timestamptz not null default now(),
  unique (round_id, user_id, idempotency_key)
);

create table public.achievements (
  id text primary key,
  title text not null,
  description text not null,
  icon text not null
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null references public.achievements (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('chat', 'reaction')),
  content text not null check (char_length(content) <= 160),
  created_at timestamptz not null default now()
);

create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_players as rp
    where rp.room_id = p_room_id
      and rp.user_id = auth.uid()
      and not rp.is_banned
  );
$$;

create or replace function public.is_room_host(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_players as rp
    where rp.room_id = p_room_id
      and rp.user_id = auth.uid()
      and rp.role = 'host'
      and not rp.is_banned
  );
$$;

create or replace function public.shares_room_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_players as mine
    join public.room_players as theirs
      on theirs.room_id = mine.room_id
    where mine.user_id = auth.uid()
      and not mine.is_banned
      and theirs.user_id = p_user_id
      and not theirs.is_banned
  );
$$;

create or replace function public.topic_room_id(p_topic text)
returns uuid
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
  room_id_text text;
begin
  room_id_text := substring(p_topic from '^room:([0-9a-fA-F-]{36})$');

  if room_id_text is null then
    return null;
  end if;

  return room_id_text::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata_nickname text;
begin
  metadata_nickname := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'nickname'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
  );

  insert into public.profiles (id, nickname, avatar_url, is_guest)
  values (
    new.id,
    coalesce(
      metadata_nickname,
      'Convidado-' || upper(substring(replace(new.id::text, '-', '') from 1 for 4))
    ),
    nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
    coalesce(new.is_anonymous, false)
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.enforce_host_preset_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  preset_count integer;
begin
  perform 1
  from public.profiles as p
  where p.id = new.host_id
  for update;

  if not found then
    raise exception 'Host profile does not exist'
      using errcode = '23503';
  end if;

  select count(*) into preset_count
  from public.host_presets as hp
  where hp.host_id = new.host_id;

  if preset_count >= 3 then
    raise exception 'A host can have at most 3 presets'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger enforce_host_preset_limit_before_insert
  before insert on public.host_presets
  for each row execute function public.enforce_host_preset_limit();

create view public.public_prizes as
select
  p.id,
  p.room_id,
  p.round_id,
  p.win_mode,
  p.slot_index,
  p.prize_type,
  case
    when p.prize_type = 'physical'
      and p.reveal_mode = 'on_win'
      and p.winner_user_id is null
    then 'Prêmio Secreto'
    else p.title
  end as title,
  p.cash_amount,
  p.reveal_mode,
  p.is_revealed,
  p.winner_user_id
from public.prizes as p
where public.is_room_member(p.room_id);

comment on view public.public_prizes is
  'Runs with the view owner privileges intentionally: clients have no access to prizes; rows are filtered through is_room_member.';

alter table public.profiles enable row level security;
alter table public.host_presets enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.rounds enable row level security;
alter table public.cards enable row level security;
alter table public.prizes enable row level security;
alter table public.claims enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.room_messages enable row level security;

revoke all on table
  public.profiles,
  public.host_presets,
  public.rooms,
  public.room_players,
  public.rounds,
  public.cards,
  public.prizes,
  public.claims,
  public.achievements,
  public.user_achievements,
  public.room_messages,
  public.public_prizes
from anon, authenticated;

revoke all on function public.is_room_member(uuid) from public, anon, authenticated;
revoke all on function public.is_room_host(uuid) from public, anon, authenticated;
revoke all on function public.shares_room_with(uuid) from public, anon, authenticated;
revoke all on function public.topic_room_id(text) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.enforce_host_preset_limit() from public, anon, authenticated;

grant usage on schema public to authenticated, service_role;

grant all on table
  public.profiles,
  public.host_presets,
  public.rooms,
  public.room_players,
  public.rounds,
  public.cards,
  public.prizes,
  public.claims,
  public.achievements,
  public.user_achievements,
  public.room_messages,
  public.public_prizes
to service_role;

grant select on table public.profiles to authenticated;
grant update (nickname, bio, avatar_url, theme_pref)
  on table public.profiles to authenticated;

grant select on table public.rooms, public.room_players to authenticated;
grant select (id, room_id, round_number, last_drawn_at, status)
  on table public.rounds to authenticated;
grant select on table public.cards to authenticated;
grant update (marked_numbers) on table public.cards to authenticated;
grant select on table public.claims to authenticated;
grant select on table public.achievements, public.user_achievements
  to authenticated;
grant select on table public.public_prizes to authenticated;

grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_room_host(uuid) to authenticated;
grant execute on function public.shares_room_with(uuid) to authenticated;
grant execute on function public.topic_room_id(text) to authenticated;

create policy profiles_select_self_or_shared
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.shares_room_with(id));

create policy profiles_update_self
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy rooms_select_members
  on public.rooms
  for select
  to authenticated
  using (public.is_room_member(id));

create policy room_players_select_members
  on public.room_players
  for select
  to authenticated
  using (public.is_room_member(room_id));

create policy rounds_select_members
  on public.rounds
  for select
  to authenticated
  using (public.is_room_member(room_id));

create policy cards_select_own
  on public.cards
  for select
  to authenticated
  using (user_id = auth.uid());

create policy cards_update_own
  on public.cards
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy claims_select_own_or_host
  on public.claims
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.rounds as r
      where r.id = claims.round_id
        and public.is_room_host(r.room_id)
    )
  );

create policy achievements_select_authenticated
  on public.achievements
  for select
  to authenticated
  using (true);

create policy user_achievements_select_own
  on public.user_achievements
  for select
  to authenticated
  using (user_id = auth.uid());

revoke all on table realtime.messages from anon;
grant select, insert on table realtime.messages to authenticated;

create policy room_members_read_broadcast_and_presence
  on realtime.messages
  for select
  to authenticated
  using (
    extension in ('broadcast', 'presence')
    and public.is_room_member(public.topic_room_id(realtime.topic()))
  );

create policy room_members_write_presence_only
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension = 'presence'
    and public.is_room_member(public.topic_room_id(realtime.topic()))
  );

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('prizes', 'prizes', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_select_own_folder
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy avatars_insert_own_folder
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy avatars_update_own_folder
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy avatars_delete_own_folder
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
