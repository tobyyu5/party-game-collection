-- PARTY GAME CLUB: FATE WHEEL multiplayer RPCs
-- Isolated to game_slug='fate-wheel'; does not modify Undercover RPCs.
create or replace function public.configure_fate_wheel_room(p_room_code text, p_player_id uuid, p_mode text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room public.rooms; v_session public.game_sessions; v_count integer;
begin
  select * into v_room from public.rooms where code = upper(trim(p_room_code)) for update;
  if not found or v_room.game_slug <> 'fate-wheel' then raise exception 'Fate Wheel room not found.'; end if;
  if v_room.host_player_id <> p_player_id then raise exception 'Only the host can configure the wheel.'; end if;
  if v_room.status <> 'lobby' then raise exception 'The game has already started.'; end if;
  if p_mode not in ('system','custom') or jsonb_typeof(p_items) <> 'array' then raise exception 'Invalid wheel configuration.'; end if;
  v_count := jsonb_array_length(p_items);
  if v_count < 5 or v_count > 20 then raise exception 'The wheel needs 5 to 20 options.'; end if;
  if exists (select 1 from jsonb_array_elements_text(p_items) x where length(trim(x)) < 1 or length(x) > 40) then raise exception 'Each option must contain 1 to 40 characters.'; end if;
  select * into v_session from public.game_sessions where room_id = v_room.id for update;
  update public.game_sessions set phase='setup', state=jsonb_build_object('mode',p_mode,'items',p_items,'result',null,'round',0), revision=revision+1, updated_at=now() where id=v_session.id;
  update public.rooms set updated_at=now() where id=v_room.id;
  insert into public.game_events(room_id,session_id,player_id,event_type,payload) values(v_room.id,v_session.id,p_player_id,'fate_wheel_configured',jsonb_build_object('mode',p_mode,'count',v_count));
  return jsonb_build_object('ok',true,'mode',p_mode,'count',v_count);
end; $$;
revoke all on function public.configure_fate_wheel_room(text,uuid,text,jsonb) from public;
grant execute on function public.configure_fate_wheel_room(text,uuid,text,jsonb) to anon, authenticated;

create or replace function public.spin_fate_wheel(p_room_code text, p_player_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room public.rooms; v_session public.game_sessions; v_items jsonb; v_index integer; v_result text; v_round integer;
begin
  select * into v_room from public.rooms where code=upper(trim(p_room_code)) for update;
  if not found or v_room.game_slug <> 'fate-wheel' then raise exception 'Fate Wheel room not found.'; end if;
  if v_room.host_player_id <> p_player_id then raise exception 'Only the host can spin the wheel.'; end if;
  select * into v_session from public.game_sessions where room_id=v_room.id for update;
  v_items := v_session.state->'items';
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) < 5 then raise exception 'Configure the wheel before spinning.'; end if;
  v_index := floor(random()*jsonb_array_length(v_items))::integer;
  v_result := v_items->>v_index;
  v_round := coalesce((v_session.state->>'round')::integer,0)+1;
  update public.game_sessions set phase='result', state=v_session.state || jsonb_build_object('result',v_result,'round',v_round,'result_index',v_index), revision=revision+1, updated_at=now() where id=v_session.id;
  update public.rooms set status='playing',updated_at=now() where id=v_room.id;
  insert into public.game_events(room_id,session_id,player_id,event_type,payload) values(v_room.id,v_session.id,p_player_id,'fate_wheel_spun',jsonb_build_object('round',v_round));
  return jsonb_build_object('result',v_result,'round',v_round,'revision',v_session.revision+1);
end; $$;
revoke all on function public.spin_fate_wheel(text,uuid) from public;
grant execute on function public.spin_fate_wheel(text,uuid) to anon, authenticated;

create or replace function public.get_fate_wheel_room_state(p_room_code text,p_player_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room public.rooms; v_session public.game_sessions; v_players jsonb;
begin
  select * into v_room from public.rooms where code=upper(trim(p_room_code)) and expires_at>now();
  if not found or v_room.game_slug <> 'fate-wheel' then raise exception 'Fate Wheel room not found.'; end if;
  if not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then raise exception 'Player is not in this room.'; end if;
  select * into v_session from public.game_sessions where room_id=v_room.id;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'is_host',is_host) order by joined_at),'[]'::jsonb) into v_players from public.room_players where room_id=v_room.id;
  return jsonb_build_object('room_code',v_room.code,'status',v_room.status,'is_host',v_room.host_player_id=p_player_id,'player_id',p_player_id,'players',v_players,'max_players',v_room.max_players,'phase',v_session.phase,'state',v_session.state,'revision',v_session.revision);
end; $$;
revoke all on function public.get_fate_wheel_room_state(text,uuid) from public;
grant execute on function public.get_fate_wheel_room_state(text,uuid) to anon, authenticated;