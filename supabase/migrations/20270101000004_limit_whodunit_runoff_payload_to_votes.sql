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
  v_private_states jsonb;
  v_players jsonb;
begin
  select r.* into v_room from public.rooms r join public.room_players rp on rp.room_id=r.id
  where r.code=upper(trim(p_room_code)) and rp.id=p_player_id and r.game_slug=p_game_slug and r.expires_at>now();
  if not found then raise exception 'Room not found or player is not a member.'; end if;

  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug=p_game_slug;
  if not found then raise exception 'Game session is not available.'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('id',rp.id,'name',rp.display_name,'is_host',rp.is_host,
    'is_connected',rp.is_connected,'joined_at',rp.joined_at) order by rp.joined_at,rp.id),'[]'::jsonb)
  into v_players from public.room_players rp where rp.room_id=v_room.id;

  select gps.state into v_private from public.game_private_states gps
  where gps.session_id=v_session.id and gps.player_id=p_player_id;

  if v_session.game_slug='whodunit' and v_session.phase='runoff' then
    select coalesce(jsonb_object_agg(gps.player_id::text,
      jsonb_strip_nulls(jsonb_build_object('vote',gps.state->'vote','runoffVote',gps.state->'runoffVote'))),'{}'::jsonb)
    into v_private_states from public.game_private_states gps where gps.session_id=v_session.id;
  elsif v_session.phase in ('result','finish','finished','leaderboard')
     or (v_session.game_slug in ('broken-telephone','know-me') and v_session.phase='reveal') then
    select coalesce(jsonb_object_agg(gps.player_id::text,gps.state),'{}'::jsonb)
    into v_private_states from public.game_private_states gps where gps.session_id=v_session.id;
  else
    v_private_states:=jsonb_build_object(p_player_id::text,coalesce(v_private,'{}'::jsonb));
  end if;

  return jsonb_build_object(
    'room',jsonb_build_object('id',v_room.id,'code',v_room.code,'game_slug',v_room.game_slug,'status',v_room.status,'max_players',v_room.max_players),
    'players',v_players,
    'session',jsonb_build_object('id',v_session.id,'phase',v_session.phase,'round_number',v_session.round_number,'state',v_session.state,'revision',v_session.revision,'updated_at',v_session.updated_at),
    'private_state',coalesce(v_private,'{}'::jsonb),
    'private_states',coalesce(v_private_states,'{}'::jsonb)
  );
end;
$$;