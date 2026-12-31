CREATE OR REPLACE FUNCTION public.reaction_test_get_state(p_room_code text, p_player_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_room public.reaction_test_rooms;
  v_me public.reaction_test_players;
  v_players jsonb;
  v_response jsonb;
begin
  select * into v_room from public.reaction_test_rooms
    where code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and expires_at > pg_catalog.now();
  if not found then raise exception '房間不存在或已過期。'; end if;
  select * into v_me from public.reaction_test_players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception '玩家驗證失敗。'; end if;
  update public.reaction_test_players set last_seen_at = pg_catalog.now() where id = v_me.id;
  if v_room.signal is not null and v_room.signal <> '{}'::jsonb and v_room.signal ? 'expected_action' then
    select pg_catalog.jsonb_build_object('is_correct', e.is_correct, 'reaction_ms', e.reaction_ms)
      into v_response
    from public.reaction_test_events e
    where e.room_id = v_room.id and e.player_id = v_me.id
      and e.mode_index = v_room.mode_index and e.question_index = v_room.question_index
      and e.signal_index = v_room.signal_index;
  end if;
  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object('id', p.id, 'name', p.display_name, 'is_host', p.is_host, 'total_errors', p.total_errors)
    order by p.joined_at
  ), '[]'::jsonb) into v_players
  from public.reaction_test_players p where p.room_id = v_room.id;
  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code, 'status', v_room.status, 'mode_index', v_room.mode_index,
    'question_index', v_room.question_index, 'signal_index', v_room.signal_index,
    'signal', v_room.signal - 'expected_action', 'signal_started_at', v_room.signal_started_at,
    'signal_deadline_at', v_room.signal_deadline_at, 'max_players', v_room.max_players,
    'is_host', v_me.is_host, 'player_id', v_me.id, 'my_response', v_response, 'players', v_players
  );
end;
$function$;
revoke all on function public.reaction_test_get_state(text, uuid) from public, authenticated;
grant execute on function public.reaction_test_get_state(text, uuid) to anon;
