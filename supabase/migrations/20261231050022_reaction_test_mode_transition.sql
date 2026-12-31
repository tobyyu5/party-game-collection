create or replace function public.reaction_test_prepare_mode(p_room_code text, p_player_id uuid, p_mode_index integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now()
    for update;
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以準備下一模式。'; end if;
  if v_room.status <> 'playing' or v_room.mode_index <> p_mode_index or v_room.question_index <> 0 then
    raise exception '目前房間狀態不允許切換模式。';
  end if;
  update public.reaction_test_rooms
    set signal = '{"phase":"rules"}'::jsonb, signal_index = 0, signal_started_at = null,
        signal_deadline_at = null, updated_at = pg_catalog.now()
    where id = v_room.id;
  perform realtime.send(
    pg_catalog.jsonb_build_object('mode_index', p_mode_index),
    'mode_rules',
    'reaction:' || v_room.code,
    false
  );
  return true;
end;
$$;
revoke all on function public.reaction_test_prepare_mode(text, uuid, integer) from public, authenticated;
grant execute on function public.reaction_test_prepare_mode(text, uuid, integer) to anon;
