CREATE OR REPLACE FUNCTION public.reaction_test_finalize_signal(p_room_code text, p_player_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_missed integer := 0;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以結束訊號。'; end if;
  if v_room.signal is null or v_room.signal = '{}'::jsonb then raise exception '目前沒有訊號可結算。'; end if;
  if v_room.signal->>'expected_action' <> '保持不動' then
    with missed as (
      insert into public.reaction_test_events(
        room_id, player_id, mode_index, question_index, signal_index, action, expected_action, is_correct, reaction_ms
      )
      select v_room.id, p.id, v_room.mode_index, v_room.question_index, v_room.signal_index,
             null, v_room.signal->>'expected_action', false, null
      from public.reaction_test_players p
      where p.room_id = v_room.id
        and not exists (
          select 1 from public.reaction_test_events e
          where e.room_id = v_room.id and e.player_id = p.id
            and e.mode_index = v_room.mode_index and e.question_index = v_room.question_index
            and e.signal_index = v_room.signal_index
        )
      on conflict do nothing
      returning player_id
    )
    update public.reaction_test_players p set total_errors = p.total_errors + 1
    from missed m where p.id = m.player_id;
    get diagnostics v_missed = row_count;
  end if;
  perform realtime.send(
    pg_catalog.jsonb_build_object('signal_index', v_room.signal_index, 'missed_count', v_missed),
    'signal_finalized',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('missed_count', v_missed);
end;
$function$;

CREATE OR REPLACE FUNCTION public.reaction_test_finish_question(p_room_code text, p_player_id uuid, p_next_mode_index integer, p_next_question_index integer, p_is_final boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_players jsonb;
  v_completed_mode integer;
  v_completed_question integer;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以結束題目。'; end if;
  v_completed_mode := v_room.mode_index;
  v_completed_question := v_room.question_index;
  if p_is_final then
    update public.reaction_test_rooms set status = 'finished', signal = '{}'::jsonb, updated_at = pg_catalog.now() where id = v_room.id;
  else
    if p_next_mode_index not between 0 and 2 or p_next_question_index not between 0 and 9 then
      raise exception '下一題參數無效。';
    end if;
    update public.reaction_test_rooms
      set mode_index = p_next_mode_index, question_index = p_next_question_index,
          signal_index = 0, signal = '{}'::jsonb, signal_started_at = null, signal_deadline_at = null,
          updated_at = pg_catalog.now()
      where id = v_room.id;
  end if;
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object('id', p.id, 'name', p.display_name, 'is_host', p.is_host, 'total_errors', p.total_errors)
    order by p.joined_at
  ), '[]'::jsonb) into v_players
  from public.reaction_test_players p where p.room_id = v_room.id;
  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'is_final', p_is_final, 'completed_mode_index', v_completed_mode,
      'completed_question_index', v_completed_question,
      'next_mode_index', p_next_mode_index, 'next_question_index', p_next_question_index,
      'players', v_players
    ),
    'question_finished',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object(
    'is_final', p_is_final, 'completed_mode_index', v_completed_mode,
    'completed_question_index', v_completed_question, 'players', v_players
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.reaction_test_join_room(p_room_code text, p_display_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_player public.reaction_test_players;
  v_count integer;
begin
  if coalesce(length(pg_catalog.btrim(p_display_name)), 0) not between 1 and 20 then
    raise exception '玩家名稱需為 1 到 20 個字元。';
  end if;
  select * into v_room from public.reaction_test_rooms
    where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
      and status = 'lobby' and expires_at > pg_catalog.now() for update;
  if not found then raise exception '找不到房間，或房間已開始／過期。'; end if;
  select count(*) into v_count from public.reaction_test_players where room_id = v_room.id;
  if v_count >= v_room.max_players then raise exception '房間人數已滿。'; end if;
  insert into public.reaction_test_players(room_id, display_name)
    values (v_room.id, pg_catalog.btrim(p_display_name)) returning * into v_player;
  perform realtime.send(
    pg_catalog.jsonb_build_object('players_changed', true),
    'lobby_update',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code, 'room_id', v_room.id, 'player_id', v_player.id,
    'is_host', false, 'status', v_room.status, 'max_players', v_room.max_players
  );
exception when unique_violation then
  raise exception '這個房間已有人使用相同名稱。';
end;
$function$;

CREATE OR REPLACE FUNCTION public.reaction_test_start_signal(p_room_code text, p_player_id uuid, p_mode_index integer, p_question_index integer, p_signal_index integer, p_signal jsonb, p_duration_ms integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_started timestamptz := pg_catalog.clock_timestamp();
  v_public_signal jsonb;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以發送訊號。'; end if;
  if v_room.status not in ('lobby', 'playing') then raise exception '房間目前不能開始訊號。'; end if;
  if p_mode_index not between 0 and 2 or p_question_index not between 0 and 9 or p_signal_index not between 0 and 5 then
    raise exception '題目參數無效。';
  end if;
  if p_duration_ms not between 400 and 6000 then raise exception '訊號時間無效。'; end if;
  if coalesce(p_signal->>'expected_action', '') not in ('拍手', '舉手', '蹲下', '摸頭', '保持不動') then
    raise exception '訊號規則無效。';
  end if;
  v_public_signal := p_signal - 'expected_action';
  update public.reaction_test_rooms
    set status = 'playing', mode_index = p_mode_index, question_index = p_question_index,
        signal_index = p_signal_index, signal = p_signal, signal_started_at = v_started,
        signal_deadline_at = v_started + pg_catalog.make_interval(secs => p_duration_ms::double precision / 1000),
        updated_at = v_started
    where id = v_room.id;
  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'mode_index', p_mode_index, 'question_index', p_question_index,
      'signal_index', p_signal_index, 'signal', v_public_signal,
      'signal_started_at', v_started, 'duration_ms', p_duration_ms
    ),
    'signal',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('signal_started_at', v_started, 'signal', v_public_signal);
end;
$function$;

CREATE OR REPLACE FUNCTION public.reaction_test_submit_response(p_room_code text, p_player_id uuid, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_expected text;
  v_elapsed integer;
  v_correct boolean;
  v_player public.reaction_test_players;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.status <> 'playing' then raise exception '目前沒有進行中的訊號。'; end if;
  select * into v_player from public.reaction_test_players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception '玩家驗證失敗。'; end if;
  if p_action not in ('拍手', '舉手', '蹲下', '摸頭') then raise exception '反應動作無效。'; end if;
  if pg_catalog.clock_timestamp() > v_room.signal_deadline_at then raise exception '反應時間已結束。'; end if;
  v_expected := v_room.signal->>'expected_action';
  v_elapsed := greatest(0, floor(extract(epoch from (pg_catalog.clock_timestamp() - v_room.signal_started_at)) * 1000)::integer);
  v_correct := p_action = v_expected;
  insert into public.reaction_test_events(
    room_id, player_id, mode_index, question_index, signal_index, action, expected_action, is_correct, reaction_ms
  ) values (
    v_room.id, v_player.id, v_room.mode_index, v_room.question_index, v_room.signal_index,
    p_action, v_expected, v_correct, v_elapsed
  );
  if not v_correct then
    update public.reaction_test_players set total_errors = total_errors + 1 where id = v_player.id;
  end if;
  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'player_id', v_player.id, 'player_name', v_player.display_name,
      'is_correct', v_correct, 'reaction_ms', v_elapsed
    ),
    'response',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('is_correct', v_correct, 'reaction_ms', v_elapsed);
exception when unique_violation then
  raise exception '這個訊號已經記錄過你的反應。';
end;
$function$
;
revoke all on function public.reaction_test_join_room(text, text) from public, authenticated;
revoke all on function public.reaction_test_start_signal(text, uuid, integer, integer, integer, jsonb, integer) from public, authenticated;
revoke all on function public.reaction_test_submit_response(text, uuid, text) from public, authenticated;
revoke all on function public.reaction_test_finalize_signal(text, uuid) from public, authenticated;
revoke all on function public.reaction_test_finish_question(text, uuid, integer, integer, boolean) from public, authenticated;
grant execute on function public.reaction_test_join_room(text, text) to anon;
grant execute on function public.reaction_test_start_signal(text, uuid, integer, integer, integer, jsonb, integer) to anon;
grant execute on function public.reaction_test_submit_response(text, uuid, text) to anon;
grant execute on function public.reaction_test_finalize_signal(text, uuid) to anon;
grant execute on function public.reaction_test_finish_question(text, uuid, integer, integer, boolean) to anon;
