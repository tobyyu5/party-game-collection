-- Repeatable regression test for Game 06 multiplayer progression.
-- Run against a test project after applying the Game 06 migrations:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/reaction_test_progression.sql
-- All room/player/event rows are rolled back at the end.
begin;

do $$
declare
  v_room jsonb;
  v_code text;
  v_player uuid;
  v_player2 uuid;
  v_joined jsonb;
  v_message text;
  v_result jsonb;
  v_mode integer;
  v_question integer;
  v_signal integer;
  v_signal_count integer;
  v_errors_before integer;
begin
  v_room := public.reaction_test_create_room('RegressionHost', 2);
  v_code := v_room->>'room_code';
  v_player := (v_room->>'player_id')::uuid;
  v_joined := public.reaction_test_join_room(v_code, 'Responder');
  v_player2 := (v_joined->>'player_id')::uuid;

  -- Null player tokens must never pass host authorization.
  begin
    perform public.reaction_test_start_signal(v_code, null, 0, 0, 0,
      '{"label":"紅色","color":"#e64b4b","expected_action":"拍手"}'::jsonb, 400);
    raise exception 'TEST FAILED: null host token started a signal';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '只有房主可以發送訊號。' then raise exception 'Unexpected null-token start error: %', v_message; end if;
  end;
  begin
    perform public.reaction_test_finalize_signal(v_code, null);
    raise exception 'TEST FAILED: null host token finalized a signal';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '只有房主可以結束訊號。' then raise exception 'Unexpected null-token finalize error: %', v_message; end if;
  end;
  begin
    perform public.reaction_test_finish_question(v_code, null, 0, 1, false);
    raise exception 'TEST FAILED: null host token finished a question';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '只有房主可以結束題目。' then raise exception 'Unexpected null-token finish error: %', v_message; end if;
  end;
  begin
    perform public.reaction_test_prepare_mode(v_code, null, 1);
    raise exception 'TEST FAILED: null host token prepared a mode';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '只有房主可以準備下一模式。' then raise exception 'Unexpected null-token mode error: %', v_message; end if;
  end;

  -- Question 1: an early finalization and starting another signal must fail.
  perform public.reaction_test_start_signal(v_code, v_player, 0, 0, 0,
    '{"label":"紅色","color":"#e64b4b","expected_action":"拍手"}'::jsonb, 400);

  begin
    perform public.reaction_test_finalize_signal(v_code, v_player);
    raise exception 'TEST FAILED: early finalization was accepted';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '訊號尚未結束，不能提前結算。' then
      raise exception 'TEST FAILED: unexpected early-finalize error: %', v_message;
    end if;
  end;

  begin
    perform public.reaction_test_start_signal(v_code, v_player, 0, 0, 1,
      '{"label":"藍色","color":"#3979dc","expected_action":"舉手"}'::jsonb, 400);
    raise exception 'TEST FAILED: next signal bypassed finalization';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '上一個訊號尚未結算，不能開始下一個訊號。' then
      raise exception 'TEST FAILED: unexpected next-signal error: %', v_message;
    end if;
  end;

  perform pg_catalog.pg_sleep(0.5);
  v_result := public.reaction_test_finalize_signal(v_code, v_player);
  if (v_result->>'missed_count')::integer <> 2 then
    raise exception 'TEST FAILED: required missed responses were not counted once: %', v_result;
  end if;

  begin
    perform public.reaction_test_finalize_signal(v_code, v_player);
    raise exception 'TEST FAILED: duplicate finalization was accepted';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '這個訊號已經結算。' then
      raise exception 'TEST FAILED: unexpected duplicate-finalize error: %', v_message;
    end if;
  end;

  begin
    perform public.reaction_test_start_signal(v_code, v_player, 0, 0, 2,
      '{"label":"綠色","color":"#299b69","expected_action":"蹲下"}'::jsonb, 400);
    raise exception 'TEST FAILED: skipped signal index was accepted';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '訊號順序無效，必須依序完成本題所有訊號。' then
      raise exception 'TEST FAILED: unexpected signal-order error: %', v_message;
    end if;
  end;

  perform public.reaction_test_finish_question(v_code, v_player, 0, 1, false);

  begin
    perform public.reaction_test_submit_response(v_code, v_player, '拍手');
    raise exception 'TEST FAILED: response accepted between questions';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '目前沒有可回應的有效訊號。' then
      raise exception 'TEST FAILED: unexpected inactive-signal response error: %', v_message;
    end if;
  end;

  -- Question 2: a no-action signal must not count a missing response as an error,
  -- while an actual action by another player must add exactly one error.
  select total_errors into v_errors_before from public.reaction_test_players where id = v_player2;
  perform public.reaction_test_start_signal(v_code, v_player, 0, 1, 0,
    '{"label":"灰色","color":"#8b8d93","expected_action":"保持不動"}'::jsonb, 400);
  begin
    perform public.reaction_test_submit_response(v_code, v_player, null);
    raise exception 'TEST FAILED: null action was accepted';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '反應動作無效。' then
      raise exception 'TEST FAILED: unexpected null-action error: %', v_message;
    end if;
  end;

  v_result := public.reaction_test_submit_response(v_code, v_player2, '拍手');
  if v_result->>'is_correct' <> 'false' then
    raise exception 'TEST FAILED: action on a no-action signal was not marked incorrect';
  end if;
  update public.reaction_test_rooms
    set signal_deadline_at = pg_catalog.clock_timestamp() - interval '1 second'
    where code = v_code;
  v_result := public.reaction_test_finalize_signal(v_code, v_player);
  if (v_result->>'missed_count')::integer <> 0 then
    raise exception 'TEST FAILED: no-action signal counted as missed: %', v_result;
  end if;
  if (select total_errors from public.reaction_test_players where id = v_player2) <> v_errors_before + 1 then
    raise exception 'TEST FAILED: reacting to a no-action signal did not add exactly one error';
  end if;

  begin
    perform public.reaction_test_submit_response(v_code, v_player, '拍手');
    raise exception 'TEST FAILED: response accepted after signal finalization';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '目前沒有可回應的有效訊號。' then
      raise exception 'TEST FAILED: unexpected finalized-signal response error: %', v_message;
    end if;
  end;

  begin
    perform public.reaction_test_finish_question(v_code, v_player, 0, 3, false);
    raise exception 'TEST FAILED: skipped question was accepted';
  exception when others then
    get stacked diagnostics v_message = message_text;
    if v_message <> '下一題順序無效。' then
      raise exception 'TEST FAILED: unexpected question-order error: %', v_message;
    end if;
  end;
  perform public.reaction_test_finish_question(v_code, v_player, 0, 2, false);

  -- Exercise the remaining 28 questions and all remaining signals.
  for v_mode in 0..2 loop
    if v_mode > 0 then
      perform public.reaction_test_prepare_mode(v_code, v_player, v_mode);
      begin
        perform public.reaction_test_submit_response(v_code, v_player2, '拍手');
        raise exception 'TEST FAILED: response accepted during mode rules';
      exception when others then
        get stacked diagnostics v_message = message_text;
        if v_message <> '目前沒有可回應的有效訊號。' then
          raise exception 'TEST FAILED: unexpected rules-phase response error: %', v_message;
        end if;
      end;
    end if;

    for v_question in 0..9 loop
      if v_mode = 0 and v_question < 2 then
        continue;
      end if;

      v_signal_count := case when v_question < 5 then 1 else v_question - 3 end;
      for v_signal in 0..(v_signal_count - 1) loop
        perform public.reaction_test_start_signal(v_code, v_player, v_mode, v_question, v_signal,
          '{"label":"灰色","color":"#8b8d93","expected_action":"保持不動"}'::jsonb, 400);
        update public.reaction_test_rooms
          set signal_deadline_at = pg_catalog.clock_timestamp() - interval '1 second'
          where code = v_code;
        v_result := public.reaction_test_finalize_signal(v_code, v_player);
        if (v_result->>'missed_count')::integer <> 0 then
          raise exception 'TEST FAILED: no-action signal produced a missed count: %', v_result;
        end if;

        if v_mode = 0 and v_question = 5 and v_signal = 0 then
          begin
            perform public.reaction_test_finish_question(v_code, v_player, 0, 6, false);
            raise exception 'TEST FAILED: chain question finished before its final signal';
          exception when others then
            get stacked diagnostics v_message = message_text;
            if v_message <> '本題還有訊號尚未完成，不能結束題目。' then
              raise exception 'TEST FAILED: unexpected incomplete-chain error: %', v_message;
            end if;
          end;
        end if;
      end loop;

      if v_mode = 2 and v_question = 9 then
        v_result := public.reaction_test_finish_question(v_code, v_player, 2, 0, true);
        if v_result->>'is_final' <> 'true' then
          raise exception 'TEST FAILED: final game result was not returned';
        end if;
      elsif v_question = 9 then
        perform public.reaction_test_finish_question(v_code, v_player, v_mode + 1, 0, false);
      else
        perform public.reaction_test_finish_question(v_code, v_player, v_mode, v_question + 1, false);
      end if;
    end loop;
  end loop;
end;
$$;

rollback;
