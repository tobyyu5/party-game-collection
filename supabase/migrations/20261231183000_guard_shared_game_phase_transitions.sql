-- Guard shared-game phase transitions so a room member cannot force an early reveal.
create or replace function public.save_party_game_session(
  p_room_code text, p_game_slug text, p_player_id uuid, p_expected_revision bigint,
  p_phase text, p_round_number integer, p_state jsonb, p_private_state jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_revision bigint;
  v_is_host boolean := false;
  v_complete boolean := false;
  v_round_key text;
begin
  if p_phase is null or pg_catalog.length(pg_catalog.btrim(p_phase)) = 0
     or p_round_number is null or p_round_number < 1
     or p_state is null or pg_catalog.jsonb_typeof(p_state) <> 'object'
     or p_private_state is null or pg_catalog.jsonb_typeof(p_private_state) <> 'object' then
    raise exception 'Invalid game session payload.';
  end if;

  select r.* into v_room
  from public.rooms r join public.room_players rp on rp.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and rp.id = p_player_id and r.game_slug = p_game_slug and r.expires_at > pg_catalog.now()
  for update of r;
  if not found then raise exception 'Room not found or player is not a member.'; end if;

  select rp.is_host into v_is_host from public.room_players rp
  where rp.room_id = v_room.id and rp.id = p_player_id;

  select * into v_session from public.game_sessions
  where room_id = v_room.id and game_slug = p_game_slug for update;
  if not found then raise exception 'Game session is not available.'; end if;
  if v_session.revision <> p_expected_revision then raise exception 'Game state changed. Refresh and try again.'; end if;

  if p_phase in ('setup','finish','finished','leaderboard') and not v_is_host then
    raise exception 'Only the room host can reset or finish the game.';
  end if;

  if not v_is_host and p_phase = 'reveal' and p_game_slug = 'broken-telephone' then
    select pg_catalog.bool_and(
      case when rp.id = p_player_id then p_private_state ? 'step'
      else exists (select 1 from public.game_private_states gps where gps.session_id=v_session.id and gps.player_id=rp.id and gps.state ? 'step') end
    ) into v_complete from public.room_players rp where rp.room_id=v_room.id;
    if not coalesce(v_complete,false) then raise exception 'Cannot reveal before every player has submitted a turn.'; end if;
  elsif not v_is_host and p_phase = 'reveal' and p_game_slug = 'know-me' then
    select pg_catalog.bool_and(
      case when rp.id = p_player_id then (p_private_state ? 'answer' or p_private_state ? 'guess')
      else exists (select 1 from public.game_private_states gps where gps.session_id=v_session.id and gps.player_id=rp.id and (gps.state ? 'answer' or gps.state ? 'guess')) end
    ) into v_complete from public.room_players rp where rp.room_id=v_room.id;
    if not coalesce(v_complete,false) then raise exception 'Cannot reveal before every player has submitted an answer.'; end if;
  elsif not v_is_host and p_phase = 'result' and p_game_slug = 'ranking-chaos' then
    v_round_key := p_state->>'index';
    if v_round_key is null then raise exception 'Missing active round index.'; end if;
    select pg_catalog.bool_and(
      case when rp.id = p_player_id then coalesce(p_private_state->'answers','{}'::jsonb) ? v_round_key
      else exists (select 1 from public.game_private_states gps where gps.session_id=v_session.id and gps.player_id=rp.id and coalesce(gps.state->'answers','{}'::jsonb) ? v_round_key) end
    ) into v_complete from public.room_players rp where rp.room_id=v_room.id;
    if not coalesce(v_complete,false) then raise exception 'Cannot reveal before every player has submitted this round.'; end if;
  elsif not v_is_host and p_phase = 'result' and p_game_slug = 'whodunit' then
    select pg_catalog.bool_and(
      case
        when coalesce(pg_catalog.jsonb_array_length(p_state->'runoffCandidates'),0)=0 then
          case when rp.id=p_player_id then p_private_state ? 'vote'
          else exists (select 1 from public.game_private_states gps where gps.session_id=v_session.id and gps.player_id=rp.id and gps.state ? 'vote') end
        else
          (rp.player_index in (select value::integer from pg_catalog.jsonb_array_elements_text(p_state->'runoffCandidates')))
          or case when rp.id=p_player_id then p_private_state ? 'runoffVote'
          else exists (select 1 from public.game_private_states gps where gps.session_id=v_session.id and gps.player_id=rp.id and gps.state ? 'runoffVote') end
      end
    ) into v_complete
    from (
      select rp.id, pg_catalog.row_number() over (order by rp.joined_at,rp.id)::integer - 1 as player_index
      from public.room_players rp where rp.room_id=v_room.id
    ) rp;
    if not coalesce(v_complete,false) then raise exception 'Cannot reveal before all eligible players have voted.'; end if;
  elsif not v_is_host and p_phase in ('reveal','result','finish','finished','leaderboard') then
    raise exception 'Only the room host can advance this game phase.';
  end if;

  update public.game_sessions set phase=pg_catalog.btrim(p_phase), round_number=p_round_number,
    state=p_state, revision=revision+1, updated_at=pg_catalog.now()
  where id=v_session.id returning revision into v_revision;

  insert into public.game_private_states(session_id,player_id,state,revision,updated_at)
  values(v_session.id,p_player_id,p_private_state,v_revision,pg_catalog.now())
  on conflict(session_id,player_id) do update
    set state=excluded.state,revision=excluded.revision,updated_at=excluded.updated_at;

  insert into public.game_events(room_id,session_id,player_id,event_type,payload)
  values(v_room.id,v_session.id,p_player_id,'session_sync',
    pg_catalog.jsonb_build_object('phase',pg_catalog.btrim(p_phase),'round_number',p_round_number,'revision',v_revision));

  update public.rooms set status=case when p_phase='finished' then 'finished'
    when p_phase='setup' then 'lobby' else 'playing' end, updated_at=pg_catalog.now()
  where id=v_room.id;

  return pg_catalog.jsonb_build_object('revision',v_revision,'phase',pg_catalog.btrim(p_phase));
end;
$$;
revoke all on function public.save_party_game_session(text,text,uuid,bigint,text,integer,jsonb,jsonb) from public;
grant execute on function public.save_party_game_session(text,text,uuid,bigint,text,integer,jsonb,jsonb) to anon, authenticated;
