-- Shared multiplayer session primitives for games 04, 05, 07 and 08.
-- Private player payloads are stored separately and only returned to their owner.
create table if not exists public.game_private_states (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (session_id, player_id)
);

create index if not exists game_private_states_player_idx
  on public.game_private_states(player_id, session_id);

alter table public.game_private_states enable row level security;

create or replace function public.get_party_game_session(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_private jsonb;
  v_players jsonb;
begin
  select r.* into v_room
  from public.rooms r
  join public.room_players rp on rp.room_id = r.id
  where r.code = upper(trim(p_room_code))
    and rp.id = p_player_id
    and r.game_slug = p_game_slug
    and r.expires_at > now();

  if not found then
    raise exception 'Room not found or player is not a member.';
  end if;

  select * into v_session
  from public.game_sessions
  where room_id = v_room.id and game_slug = p_game_slug;

  if not found then
    raise exception 'Game session is not available.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', rp.id,
    'name', rp.display_name,
    'is_host', rp.is_host,
    'is_connected', rp.is_connected,
    'joined_at', rp.joined_at
  ) order by rp.joined_at, rp.id), '[]'::jsonb)
  into v_players
  from public.room_players rp
  where rp.room_id = v_room.id;

  select gps.state into v_private
  from public.game_private_states gps
  where gps.session_id = v_session.id and gps.player_id = p_player_id;

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id,
      'code', v_room.code,
      'game_slug', v_room.game_slug,
      'status', v_room.status,
      'max_players', v_room.max_players
    ),
    'players', v_players,
    'session', jsonb_build_object(
      'id', v_session.id,
      'phase', v_session.phase,
      'round_number', v_session.round_number,
      'state', v_session.state,
      'revision', v_session.revision,
      'updated_at', v_session.updated_at
    ),
    'private_state', coalesce(v_private, '{}'::jsonb)
  );
end;
$$;

create or replace function public.save_party_game_session(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid,
  p_expected_revision bigint,
  p_phase text,
  p_round_number integer,
  p_state jsonb,
  p_private_state jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_revision bigint;
begin
  if p_phase is null or length(trim(p_phase)) = 0
     or p_round_number is null or p_round_number < 1
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or p_private_state is null or jsonb_typeof(p_private_state) <> 'object' then
    raise exception 'Invalid game session payload.';
  end if;

  select r.* into v_room
  from public.rooms r
  join public.room_players rp on rp.room_id = r.id
  where r.code = upper(trim(p_room_code))
    and rp.id = p_player_id
    and r.game_slug = p_game_slug
    and r.expires_at > now()
  for update of r;

  if not found then
    raise exception 'Room not found or player is not a member.';
  end if;

  select * into v_session
  from public.game_sessions
  where room_id = v_room.id and game_slug = p_game_slug
  for update;

  if not found then
    raise exception 'Game session is not available.';
  end if;

  if v_session.revision <> p_expected_revision then
    raise exception 'Game state changed. Refresh and try again.';
  end if;

  update public.game_sessions
  set phase = trim(p_phase),
      round_number = p_round_number,
      state = p_state,
      revision = revision + 1,
      updated_at = now()
  where id = v_session.id
  returning revision into v_revision;

  insert into public.game_private_states(session_id, player_id, state, revision, updated_at)
  values (v_session.id, p_player_id, p_private_state, v_revision, now())
  on conflict (session_id, player_id) do update
    set state = excluded.state,
        revision = excluded.revision,
        updated_at = excluded.updated_at;

  insert into public.game_events(room_id, session_id, player_id, event_type, payload)
  values (v_room.id, v_session.id, p_player_id, 'session_sync',
    jsonb_build_object('phase', trim(p_phase), 'round_number', p_round_number, 'revision', v_revision));

  update public.rooms
  set status = case when p_phase = 'finished' then 'finished'
                    when p_phase = 'setup' then 'lobby'
                    else 'playing' end,
      updated_at = now()
  where id = v_room.id;

  return jsonb_build_object('revision', v_revision, 'phase', trim(p_phase));
end;
$$;

create or replace function public.touch_party_game_player(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.room_players rp
  set last_seen_at = now(), is_connected = true
  from public.rooms r
  where rp.room_id = r.id
    and r.code = upper(trim(p_room_code))
    and r.game_slug = p_game_slug
    and r.expires_at > now()
    and rp.id = p_player_id;

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.get_party_game_session(text, text, uuid) from public;
revoke all on function public.save_party_game_session(text, text, uuid, bigint, text, integer, jsonb, jsonb) from public;
revoke all on function public.touch_party_game_player(text, text, uuid) from public;

grant execute on function public.get_party_game_session(text, text, uuid) to anon, authenticated;
grant execute on function public.save_party_game_session(text, text, uuid, bigint, text, integer, jsonb, jsonb) to anon, authenticated;
grant execute on function public.touch_party_game_player(text, text, uuid) to anon, authenticated;
