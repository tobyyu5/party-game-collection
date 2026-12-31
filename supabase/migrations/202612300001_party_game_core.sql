-- PARTY GAME CLUB: shared multiplayer foundation
-- Apply in Supabase SQL Editor. No changes are made to the standalone Time Bomb project.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  game_slug text not null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  host_player_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '12 hours'
);

create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  is_host boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (room_id, display_name)
);

alter table public.rooms
  drop constraint if exists rooms_host_player_fk;
alter table public.rooms
  add constraint rooms_host_player_fk
  foreign key (host_player_id) references public.room_players(id) on delete set null;

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  game_slug text not null,
  phase text not null default 'setup',
  round_number integer not null default 1 check (round_number > 0),
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);

create unique index if not exists game_sessions_one_active_per_room
  on public.game_sessions(room_id);

create table if not exists public.game_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id uuid references public.game_sessions(id) on delete cascade,
  player_id uuid references public.room_players(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists room_players_room_idx on public.room_players(room_id);
create index if not exists game_events_room_created_idx on public.game_events(room_id, created_at);

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_events enable row level security;

-- Clients use these narrow RPCs; direct table access remains blocked by RLS.
create or replace function public.create_party_room(p_game_slug text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_player public.room_players;
  v_code text;
begin
  if coalesce(length(trim(p_game_slug)), 0) = 0 or coalesce(length(trim(p_display_name)), 0) not between 1 and 20 then
    raise exception 'Game and display name are required.';
  end if;

  loop
    v_code := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4));
    exit when not exists (select 1 from public.rooms where code = v_code and expires_at > now());
  end loop;

  insert into public.rooms(code, game_slug)
  values (v_code, trim(p_game_slug))
  returning * into v_room;

  insert into public.room_players(room_id, display_name, is_host)
  values (v_room.id, trim(p_display_name), true)
  returning * into v_player;

  update public.rooms set host_player_id = v_player.id where id = v_room.id;
  insert into public.game_sessions(room_id, game_slug) values (v_room.id, trim(p_game_slug));

  return jsonb_build_object(
    'room_id', v_room.id,
    'room_code', v_room.code,
    'player_id', v_player.id,
    'game_slug', v_room.game_slug
  );
end;
$$;

create or replace function public.join_party_room(p_room_code text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_player public.room_players;
begin
  if coalesce(length(trim(p_display_name)), 0) not between 1 and 20 then
    raise exception 'Display name must be 1 to 20 characters.';
  end if;

  select * into v_room
  from public.rooms
  where code = upper(trim(p_room_code))
    and status = 'lobby'
    and expires_at > now();

  if not found then
    raise exception 'Room not found or no longer accepting players.';
  end if;

  insert into public.room_players(room_id, display_name)
  values (v_room.id, trim(p_display_name))
  returning * into v_player;

  return jsonb_build_object(
    'room_id', v_room.id,
    'room_code', v_room.code,
    'player_id', v_player.id,
    'game_slug', v_room.game_slug
  );
exception
  when unique_violation then
    raise exception 'That display name is already taken in this room.';
end;
$$;

revoke all on function public.create_party_room(text, text) from public;
revoke all on function public.join_party_room(text, text) from public;
grant execute on function public.create_party_room(text, text) to anon, authenticated;
grant execute on function public.join_party_room(text, text) to anon, authenticated;

-- Realtime publication is enabled for room state tables when the publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.rooms;
    alter publication supabase_realtime add table public.room_players;
    alter publication supabase_realtime add table public.game_sessions;
    alter publication supabase_realtime add table public.game_events;
  end if;
exception when duplicate_object then
  null;
end $$;
