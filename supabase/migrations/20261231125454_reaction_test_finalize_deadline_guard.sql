-- Prevent the host from finalizing a signal before its server-side deadline.
-- Also reject attempts to finalize the inter-mode rules placeholder as if it were a live signal.
create or replace function public.reaction_test_finalize_signal(p_room_code text, p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_room public.reaction_test_rooms;
  v_missed integer := 0;
begin
  select r.* into v_room
  from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now()
  for update;

  if not found or v_room.host_player_id <> p_player_id then
    raise exception '只有房主可以結束訊號。';
  end if;

  if v_room.status <> 'playing'
     or v_room.signal is null
     or v_room.signal = '{}'::jsonb
     or v_room.signal_deadline_at is null
     or v_room.signal ? 'phase' then
    raise exception '目前沒有可結算的有效訊號。';
  end if;

  if pg_catalog.clock_timestamp() < v_room.signal_deadline_at then
    raise exception '訊號尚未結束，不能提前結算。';
  end if;

  if v_room.signal->>'expected_action' <> '保持不動' then
    with missed as (
      insert into public.reaction_test_events(
        room_id, player_id, mode_index, question_index, signal_index,
        action, expected_action, is_correct, reaction_ms
      )
      select
        v_room.id, p.id, v_room.mode_index, v_room.question_index,
        v_room.signal_index, null, v_room.signal->>'expected_action',
        false, null
      from public.reaction_test_players p
      where p.room_id = v_room.id
        and not exists (
          select 1
          from public.reaction_test_events e
          where e.room_id = v_room.id
            and e.player_id = p.id
            and e.mode_index = v_room.mode_index
            and e.question_index = v_room.question_index
            and e.signal_index = v_room.signal_index
        )
      on conflict do nothing
      returning player_id
    )
    update public.reaction_test_players p
    set total_errors = p.total_errors + 1
    from missed m
    where p.id = m.player_id;

    get diagnostics v_missed = row_count;
  end if;

  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'signal_index', v_room.signal_index,
      'missed_count', v_missed
    ),
    'signal_finalized',
    'reaction:' || v_room.code,
    false
  );

  return pg_catalog.jsonb_build_object('missed_count', v_missed);
end;
$function$;
