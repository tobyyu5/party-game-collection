-- Keep shared room presence accurate when a browser is closed, suspended, or disconnected.
-- Heartbeats run every 15 seconds; three missed heartbeats (45 seconds) marks a player offline.

create or replace function public.get_party_game_session(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_private jsonb;
  v_private_states jsonb;
  v_players jsonb;
  v_state jsonb;
  v_player_index integer;
  v_reveal_all boolean;
begin
  select r.* into v_room
  from public.rooms r
  join public.room_players rp on rp.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and rp.id = p_player_id
    and r.game_slug = p_game_slug
    and r.expires_at > pg_catalog.now();

  if not found then
    raise exception 'Room not found or player is not a member.';
  end if;

  select * into v_session
  from public.game_sessions
  where room_id = v_room.id and game_slug = p_game_slug;

  if not found then
    raise exception 'Game session is not available.';
  end if;

  -- Do not rely on a client to send a final disconnect event.
  -- A stale heartbeat is authoritative after 45 seconds.
  update public.room_players rp
  set is_connected = false
  where rp.room_id = v_room.id
    and rp.is_connected
    and rp.last_seen_at < pg_catalog.now() - interval '45 seconds';

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', rp.id,
        'name', rp.display_name,
        'is_host', rp.is_host,
        'is_connected', rp.is_connected,
        'joined_at', rp.joined_at
      ) order by rp.joined_at, rp.id
    ),
    '[]'::jsonb
  )
  into v_players
  from public.room_players rp
  where rp.room_id = v_room.id;

  select gps.state into v_private
  from public.game_private_states gps
  where gps.session_id = v_session.id and gps.player_id = p_player_id;

  v_reveal_all :=
    v_session.phase in ('result', 'finish', 'finished', 'leaderboard')
    or (v_session.game_slug in ('broken-telephone', 'know-me') and v_session.phase = 'reveal')
    or (v_session.game_slug = 'whodunit' and v_session.phase = 'runoff');

  if v_session.game_slug = 'whodunit' and v_session.phase = 'runoff' then
    select coalesce(
      pg_catalog.jsonb_object_agg(
        gps.player_id::text,
        pg_catalog.jsonb_strip_nulls(
          pg_catalog.jsonb_build_object(
            'vote', gps.state->'vote',
            'runoffVote', gps.state->'runoffVote'
          )
        )
      ),
      '{}'::jsonb
    )
    into v_private_states
    from public.game_private_states gps
    where gps.session_id = v_session.id;
  elsif v_reveal_all then
    select coalesce(
      pg_catalog.jsonb_object_agg(gps.player_id::text, gps.state),
      '{}'::jsonb
    )
    into v_private_states
    from public.game_private_states gps
    where gps.session_id = v_session.id;
  else
    v_private_states := pg_catalog.jsonb_build_object(
      p_player_id::text,
      coalesce(v_private, '{}'::jsonb)
    );
  end if;

  v_state := v_session.state;
  if v_session.game_slug = 'broken-telephone' and v_session.phase in ('handoff', 'turn') then
    select ranked.player_index into v_player_index
    from (
      select
        rp.id,
        pg_catalog.row_number() over (order by rp.joined_at, rp.id) - 1 as player_index
      from public.room_players rp
      where rp.room_id = v_room.id
    ) ranked
    where ranked.id = p_player_id;

    if v_player_index is distinct from coalesce((v_session.state->>'turn')::integer, -1) then
      v_state := v_state - 'lastStep';
    end if;
  end if;

  return pg_catalog.jsonb_build_object(
    'room', pg_catalog.jsonb_build_object(
      'id', v_room.id,
      'code', v_room.code,
      'game_slug', v_room.game_slug,
      'status', v_room.status,
      'max_players', v_room.max_players
    ),
    'players', v_players,
    'session', pg_catalog.jsonb_build_object(
      'id', v_session.id,
      'phase', v_session.phase,
      'round_number', v_session.round_number,
      'state', v_state,
      'revision', v_session.revision,
      'updated_at', v_session.updated_at
    ),
    'private_state', coalesce(v_private, '{}'::jsonb),
    'private_states', coalesce(v_private_states, '{}'::jsonb)
  );
end;
$$;

create or replace function public.leave_party_game_room(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  update public.room_players rp
  set is_connected = false
  from public.rooms r
  where rp.room_id = r.id
    and r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
    and r.expires_at > pg_catalog.now()
    and rp.id = p_player_id;

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.leave_party_game_room(text, text, uuid) from public;
grant execute on function public.leave_party_game_room(text, text, uuid) to anon, authenticated;

-- Correct stale presence records immediately; player/game data is untouched.
update public.room_players
set is_connected = false
where is_connected
  and last_seen_at < pg_catalog.now() - interval '45 seconds';
