create or replace function public.get_party_room_state(p_room_code text, p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms;
  v_me public.room_players;
  v_session public.game_sessions;
  v_players jsonb;
  v_state jsonb;
begin
  select * into v_room
  from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and expires_at > pg_catalog.now();
  if not found then raise exception 'Room not found or expired.'; end if;

  select * into v_me
  from public.room_players
  where id = p_player_id and room_id = v_room.id;
  if not found then raise exception 'Player access denied.'; end if;

  select * into v_session from public.game_sessions where room_id = v_room.id;
  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('id', id, 'name', display_name, 'is_host', is_host)
      order by joined_at
    ), '[]'::jsonb
  ) into v_players
  from public.room_players where room_id = v_room.id;

  v_state := v_session.state;
  if v_session.phase <> 'result' then
    v_state := pg_catalog.jsonb_build_object(
      'question_index', coalesce((v_session.state->>'question_index')::integer, 0),
      'vote_count', (select count(*) from pg_catalog.jsonb_object_keys(coalesce(v_session.state->'votes', '{}'::jsonb))),
      'question_deck', coalesce(v_session.state->>'question_deck', 'light')
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code,
    'status', v_room.status,
    'phase', v_session.phase,
    'round_number', v_session.round_number,
    'state', v_state,
    'players', v_players,
    'is_host', v_me.is_host,
    'player_id', v_me.id,
    'max_players', v_room.max_players
  );
end;
$function$;

create or replace function public.next_party_question(p_room_code text, p_player_id uuid, p_total_questions integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms;
  v_deck text;
begin
  select * into v_room
  from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and status = 'playing'
    and expires_at > pg_catalog.now();
  if not found or v_room.host_player_id <> p_player_id then
    raise exception 'Only the host can advance the game.';
  end if;

  update public.game_sessions
  set round_number = round_number + 1,
      phase = 'vote',
      state = pg_catalog.jsonb_build_object(
        'question_index',
        ((coalesce((state->>'question_index')::integer, 0) + 1) % greatest(p_total_questions, 1)),
        'votes', '{}'::jsonb,
        'question_deck', coalesce(state->>'question_deck', 'light')
      ),
      updated_at = pg_catalog.now()
  where room_id = v_room.id;
  return true;
end;
$function$;