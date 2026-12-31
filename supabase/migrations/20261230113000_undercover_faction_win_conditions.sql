create or replace function public.undercover_submit_vote(p_room_code text,p_player_id uuid,p_target_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_eliminated jsonb;
  v_tied jsonb;
  v_stage integer;
  v_active_count integer;
  v_vote_count integer;
  v_top integer;
  v_winners jsonb;
  v_next_eliminated jsonb;
  v_civilians integer;
  v_undercover integer;
  v_winner text;
  v_reason text;
begin
  select * into v_room from public.rooms
   where code=pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug='undercover' and status='playing' and expires_at>pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then
    raise exception 'Player access denied.';
  end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover' for update;
  if v_session.phase not in ('vote','tie_vote') then raise exception 'Voting is not active.'; end if;
  v_eliminated:=coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
  v_tied:=coalesce(v_session.state->'tied_candidate_ids','[]'::jsonb);
  v_stage:=case when v_session.phase='tie_vote' then 2 else 1 end;
  if v_eliminated @> pg_catalog.to_jsonb(p_player_id::text) then raise exception 'Eliminated players cannot vote.'; end if;
  if v_eliminated @> pg_catalog.to_jsonb(p_target_id::text) then raise exception 'That player has already been eliminated.'; end if;
  if p_player_id=p_target_id then raise exception 'You cannot vote for yourself.'; end if;
  if v_session.phase='tie_vote' and not (v_tied @> pg_catalog.to_jsonb(p_target_id::text)) then
    raise exception 'You can only vote for a tied candidate.';
  end if;
  insert into public.undercover_votes(room_id,round_number,vote_stage,voter_id,target_id)
  values(v_room.id,v_session.round_number,v_stage,p_player_id,p_target_id)
  on conflict(room_id,round_number,vote_stage,voter_id)
  do update set target_id=excluded.target_id,cast_at=pg_catalog.now();
  select count(*) into v_active_count from public.room_players p
   where p.room_id=v_room.id and not (v_eliminated @> pg_catalog.to_jsonb(p.id::text));
  select count(*) into v_vote_count from public.undercover_votes
   where room_id=v_room.id and round_number=v_session.round_number and vote_stage=v_stage;
  if v_vote_count < v_active_count then return true; end if;
  select pg_catalog.max(c) into v_top from (
    select count(*) c from public.undercover_votes
    where room_id=v_room.id and round_number=v_session.round_number and vote_stage=v_stage
    group by target_id
  ) tally;
  select coalesce(pg_catalog.jsonb_agg(target_id::text),'[]'::jsonb) into v_winners
   from (
    select target_id from public.undercover_votes
    where room_id=v_room.id and round_number=v_session.round_number and vote_stage=v_stage
    group by target_id having count(*)=v_top
   ) leaders;
  if pg_catalog.jsonb_array_length(v_winners)>1 and v_stage=1 then
    update public.game_sessions set phase='tie_vote',
      state=state || pg_catalog.jsonb_build_object('vote_stage',2,'tied_candidate_ids',v_winners,'last_vote_result',pg_catalog.jsonb_build_object('status','tie','candidate_ids',v_winners)),
      updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
  else
    v_next_eliminated:=v_eliminated;
    if pg_catalog.jsonb_array_length(v_winners)=1 then v_next_eliminated:=v_eliminated || v_winners; end if;
    select count(*) filter (where a.role='civilian'),
           count(*) filter (where a.role='undercover')
      into v_civilians,v_undercover
      from public.undercover_assignments a
      join public.room_players p on p.id=a.player_id and p.room_id=a.room_id
     where a.room_id=v_room.id
       and not (v_next_eliminated @> pg_catalog.to_jsonb(a.player_id::text));
    if v_undercover=0 then
      v_winner:='civilian'; v_reason:='所有臥底都已被淘汰，平民陣營獲勝。';
    elsif v_undercover>=v_civilians then
      v_winner:='undercover'; v_reason:='剩餘臥底人數已達到或超過平民，臥底陣營獲勝。';
    end if;
    if v_winner is not null then
      update public.game_sessions set phase='finished',
        state=state || pg_catalog.jsonb_build_object(
          'eliminated_ids',v_next_eliminated,
          'last_vote_result',case when pg_catalog.jsonb_array_length(v_winners)=1
            then pg_catalog.jsonb_build_object('status','eliminated','player_id',v_winners->>0)
            else pg_catalog.jsonb_build_object('status','no_elimination','reason','second_tie') end,
          'game_result',pg_catalog.jsonb_build_object('winner',v_winner,'reason',v_reason,
            'civilians_remaining',v_civilians,'undercover_remaining',v_undercover)
        ),updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
      update public.rooms set status='finished',updated_at=pg_catalog.now() where id=v_room.id;
    else
      update public.game_sessions set phase='round_complete',
        state=state || pg_catalog.jsonb_build_object(
          'eliminated_ids',v_next_eliminated,
          'last_vote_result',case when pg_catalog.jsonb_array_length(v_winners)=1
            then pg_catalog.jsonb_build_object('status','eliminated','player_id',v_winners->>0)
            else pg_catalog.jsonb_build_object('status','no_elimination','reason','second_tie') end
        ),updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
    end if;
  end if;
  return true;
end;
$$;
create or replace function public.undercover_game_result(p_room_code text,p_player_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_room public.rooms; v_session public.game_sessions;
begin
  select * into v_room from public.rooms
   where code=pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug='undercover' and expires_at>pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then
    raise exception 'Player access denied.';
  end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover';
  if v_session.phase<>'finished' then raise exception 'The game has not finished.'; end if;
  return coalesce(v_session.state->'game_result','{}'::jsonb);
end;
$$;
grant execute on function public.undercover_game_result(text,uuid) to anon,authenticated;
