create or replace function public.undercover_begin_vote(p_room_code text,p_player_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_room public.rooms; v_session public.game_sessions; v_eliminated jsonb; v_active integer;
begin
 select * into v_room from public.rooms where code=pg_catalog.upper(pg_catalog.btrim(p_room_code)) and game_slug='undercover' and status='playing' and expires_at>pg_catalog.now();
 if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then raise exception 'Player access denied.'; end if;
 if v_room.host_player_id<>p_player_id then raise exception 'Only the host can open voting.'; end if;
 select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover' for update;
 if v_session.phase<>'expression_complete' then raise exception 'All expression turns must finish before voting.'; end if;
 v_eliminated:=coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
 select count(*) into v_active from public.room_players p where p.room_id=v_room.id and not (v_eliminated @> pg_catalog.to_jsonb(p.id::text));
 if v_active<2 then raise exception 'At least two active players are required to vote.'; end if;
 update public.game_sessions set phase='vote',state=state||pg_catalog.jsonb_build_object('vote_stage',1,'tied_candidate_ids','[]'::jsonb),updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id and game_slug='undercover';
 return true;
end; $$;
grant execute on function public.undercover_begin_vote(text,uuid) to anon, authenticated;
