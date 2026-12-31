create or replace function public.reaction_test_start_signal(
  p_room_code text, p_player_id uuid, p_mode_index integer,
  p_question_index integer, p_signal_index integer, p_signal jsonb, p_duration_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_room public.reaction_test_rooms;
  v_started timestamptz := pg_catalog.clock_timestamp();
  v_public_signal jsonb;
begin
  select r.* into v_room from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以發送訊號。'; end if;
  if v_room.status not in ('lobby', 'playing') then raise exception '房間目前不能開始訊號。'; end if;
  if v_room.status = 'lobby' then
    if p_mode_index <> 0 or p_question_index <> 0 or p_signal_index <> 0 then
      raise exception '新房間必須從第一模式第一題第一個訊號開始。';
    end if;
  elsif v_room.signal ? 'expected_action' then
    if v_room.signal_finalized_at is null then raise exception '上一個訊號尚未結算，不能開始下一個訊號。'; end if;
    if p_mode_index <> v_room.mode_index or p_question_index <> v_room.question_index
       or p_signal_index <> v_room.signal_index + 1 then
      raise exception '訊號順序無效，必須依序完成本題所有訊號。';
    end if;
  elsif p_mode_index <> v_room.mode_index or p_question_index <> v_room.question_index or p_signal_index <> 0 then
    raise exception '新題目必須從目前題目的第一個訊號開始。';
  end if;
  if p_mode_index not between 0 and 2 or p_question_index not between 0 and 9 or p_signal_index not between 0 and 5 then
    raise exception '題目參數無效。';
  end if;
  if p_duration_ms not between 400 and 6000 then raise exception '訊號時間無效。'; end if;
  if coalesce(p_signal->>'expected_action', '') not in ('拍手', '舉手', '蹲下', '摸頭', '保持不動') then
    raise exception '訊號規則無效。';
  end if;
  v_public_signal := p_signal - 'expected_action';
  update public.reaction_test_rooms set status = 'playing', mode_index = p_mode_index,
    question_index = p_question_index, signal_index = p_signal_index, signal = p_signal,
    signal_started_at = v_started,
    signal_deadline_at = v_started + pg_catalog.make_interval(secs => p_duration_ms::double precision / 1000),
    signal_finalized_at = null, updated_at = v_started where id = v_room.id;
  perform realtime.send(pg_catalog.jsonb_build_object('mode_index', p_mode_index, 'question_index', p_question_index,
    'signal_index', p_signal_index, 'signal', v_public_signal, 'signal_started_at', v_started, 'duration_ms', p_duration_ms),
    'signal', 'reaction:' || v_room.code, false);
  return pg_catalog.jsonb_build_object('signal_started_at', v_started, 'signal', v_public_signal);
end;
$function$;

create or replace function public.reaction_test_finish_question(
  p_room_code text, p_player_id uuid, p_next_mode_index integer, p_next_question_index integer, p_is_final boolean
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_room public.reaction_test_rooms;
  v_players jsonb;
  v_completed_mode integer;
  v_completed_question integer;
  v_expected_last_signal integer;
begin
  select r.* into v_room from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now() for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以結束題目。'; end if;
  if v_room.status <> 'playing' or v_room.signal is null or not (v_room.signal ? 'expected_action')
     or v_room.signal_finalized_at is null then
    raise exception '最後一個訊號尚未完成結算。';
  end if;
  v_expected_last_signal := case v_room.question_index
    when 0 then 0 when 1 then 0 when 2 then 0 when 3 then 0 when 4 then 0
    when 5 then 1 when 6 then 2 when 7 then 3 when 8 then 4 when 9 then 5
    else -1 end;
  if v_room.signal_index <> v_expected_last_signal then
    raise exception '本題還有訊號尚未完成，不能結束題目。';
  end if;
  v_completed_mode := v_room.mode_index;
  v_completed_question := v_room.question_index;
  if p_is_final then
    if v_completed_mode <> 2 or v_completed_question <> 9 then
      raise exception '只有完成第三模式最後一題才能結束遊戲。';
    end if;
    update public.reaction_test_rooms set status = 'finished', signal = '{}'::jsonb,
      signal_finalized_at = null, updated_at = pg_catalog.now() where id = v_room.id;
  else
    if v_completed_question < 9 then
      if p_next_mode_index <> v_completed_mode or p_next_question_index <> v_completed_question + 1 then
        raise exception '下一題順序無效。';
      end if;
    elsif v_completed_mode < 2 then
      if p_next_mode_index <> v_completed_mode + 1 or p_next_question_index <> 0 then
        raise exception '下一模式順序無效。';
      end if;
    else
      raise exception '第三模式最後一題必須結束遊戲。';
    end if;
    update public.reaction_test_rooms set mode_index = p_next_mode_index, question_index = p_next_question_index,
      signal_index = 0, signal = '{}'::jsonb, signal_started_at = null, signal_deadline_at = null,
      signal_finalized_at = null, updated_at = pg_catalog.now() where id = v_room.id;
  end if;
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object('id', p.id, 'name', p.display_name, 'is_host', p.is_host, 'total_errors', p.total_errors)
    order by p.joined_at), '[]'::jsonb) into v_players
  from public.reaction_test_players p where p.room_id = v_room.id;
  perform realtime.send(pg_catalog.jsonb_build_object('is_final', p_is_final, 'completed_mode_index', v_completed_mode,
    'completed_question_index', v_completed_question, 'next_mode_index', p_next_mode_index,
    'next_question_index', p_next_question_index, 'players', v_players),
    'question_finished', 'reaction:' || v_room.code, false);
  return pg_catalog.jsonb_build_object('is_final', p_is_final, 'completed_mode_index', v_completed_mode,
    'completed_question_index', v_completed_question, 'players', v_players);
end;
$function$;
