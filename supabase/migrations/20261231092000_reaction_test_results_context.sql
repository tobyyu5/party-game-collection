create or replace function public.reaction_test_finish_question(
  p_room_code text, p_player_id uuid, p_next_mode_index integer, p_next_question_index integer, p_is_final boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_players jsonb;
  v_completed_mode integer;
  v_completed_question integer;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now();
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
$$;
revoke all on function public.reaction_test_finish_question(text, uuid, integer, integer, boolean) from public, authenticated;
grant execute on function public.reaction_test_finish_question(text, uuid, integer, integer, boolean) to anon;
