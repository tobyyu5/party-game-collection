create or replace function public.reaction_test_submit_response(p_room_code text, p_player_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_room public.reaction_test_rooms;
  v_expected text;
  v_elapsed integer;
  v_correct boolean;
  v_player public.reaction_test_players;
begin
  select r.* into v_room
  from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now()
  for update;

  if not found or v_room.status <> 'playing' then
    raise exception '目前沒有進行中的訊號。';
  end if;

  select * into v_player
  from public.reaction_test_players
  where id = p_player_id and room_id = v_room.id;

  if not found then
    raise exception '玩家驗證失敗。';
  end if;

  if v_room.signal is null
     or not (v_room.signal ? 'expected_action')
     or v_room.signal_deadline_at is null
     or v_room.signal_finalized_at is not null then
    raise exception '目前沒有可回應的有效訊號。';
  end if;

  if p_action is null or p_action not in ('拍手', '舉手', '蹲下', '摸頭') then
    raise exception '反應動作無效。';
  end if;

  if pg_catalog.clock_timestamp() > v_room.signal_deadline_at then
    raise exception '反應時間已結束。';
  end if;

  v_expected := v_room.signal->>'expected_action';
  v_elapsed := greatest(0, floor(extract(epoch from (pg_catalog.clock_timestamp() - v_room.signal_started_at)) * 1000)::integer);
  v_correct := p_action = v_expected;

  insert into public.reaction_test_events(
    room_id, player_id, mode_index, question_index, signal_index,
    action, expected_action, is_correct, reaction_ms
  ) values (
    v_room.id, v_player.id, v_room.mode_index, v_room.question_index,
    v_room.signal_index, p_action, v_expected, v_correct, v_elapsed
  );

  if not v_correct then
    update public.reaction_test_players
    set total_errors = total_errors + 1
    where id = v_player.id;
  end if;

  return pg_catalog.jsonb_build_object('is_correct', v_correct, 'reaction_ms', v_elapsed);
exception when unique_violation then
  raise exception '這個訊號已經記錄過你的反應。';
end;
$function$;
