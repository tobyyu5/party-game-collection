create table if not exists public.undercover_votes (
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_number integer not null,
  vote_stage integer not null check (vote_stage in (1,2)),
  voter_id uuid not null references public.room_players(id) on delete cascade,
  target_id uuid not null references public.room_players(id) on delete cascade,
  cast_at timestamptz not null default now(),
  primary key (room_id, round_number, vote_stage, voter_id),
  check (voter_id <> target_id)
);
alter table public.undercover_votes enable row level security;
revoke all on public.undercover_votes from anon, authenticated;

create or replace function public.undercover_vote_state(p_room_code text, p_player_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_eliminated jsonb;
  v_tied jsonb;
  v_stage integer;
  v_my_vote uuid;
  v_votes integer;
  v_active integer;
  v_players jsonb;
begin
  select * into v_room from public.rooms
   where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug = 'undercover' and expires_at > pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then
    raise exception 'Player access denied.';
  end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover';
  v_eliminated := coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
  v_tied := coalesce(v_session.state->'tied_candidate_ids','[]'::jsonb);
  v_stage := coalesce((v_session.state->>'vote_stage')::integer,1);
  select target_id into v_my_vote from public.undercover_votes
   where room_id=v_room.id and round_number=v_session.round_number and vote_stage=v_stage and voter_id=p_player_id;
  select count(*) into v_votes from public.undercover_votes
   where room_id=v_room.id and round_number=v_session.round_number and vote_stage=v_stage;
  select count(*) into v_active from public.room_players p
   where p.room_id=v_room.id and not (v_eliminated @> pg_catalog.to_jsonb(p.id::text));
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',p.id,'name',p.display_name,
      'eligible', (v_session.phase <> 'tie_vote' or v_tied @> pg_catalog.to_jsonb(p.id::text))
    ) order by p.joined_at),'[]'::jsonb)
    into v_players
    from public.room_players p where p.room_id=v_room.id
      and not (v_eliminated @> pg_catalog.to_jsonb(p.id::text));
  return pg_catalog.jsonb_build_object(
    'phase',v_session.phase,'vote_stage',v_stage,'my_vote',v_my_vote,
    'vote_count',v_votes,'active_count',v_active,'players',v_players,
    'tied_candidate_ids',v_tied,'eliminated_ids',v_eliminated,
    'result',coalesce(v_session.state->'last_vote_result','null'::jsonb)
  );
end;
$$;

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
begin
  select * into v_room from public.rooms
   where code=pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug='undercover' and status='playing' and expires_at>pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then
    raise exception 'Player access denied.';
  end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover' for update;
  if v_session.phase not in ('vote','tie_vote') then raise exception 'Voting is not active.'; end if;
  v_eliminated := coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
  v_tied := coalesce(v_session.state->'tied_candidate_ids','[]'::jsonb);
  v_stage := case when v_session.phase='tie_vote' then 2 else 1 end;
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
    v_next_eliminated := v_eliminated;
    if pg_catalog.jsonb_array_length(v_winners)=1 then
      v_next_eliminated := v_eliminated || v_winners;
    end if;
    update public.game_sessions set phase='round_complete',
      state=state || pg_catalog.jsonb_build_object(
        'eliminated_ids',v_next_eliminated,
        'last_vote_result',case when pg_catalog.jsonb_array_length(v_winners)=1
          then pg_catalog.jsonb_build_object('status','eliminated','player_id',v_winners->>0)
          else pg_catalog.jsonb_build_object('status','no_elimination','reason','second_tie') end
      ),
      updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
  end if;
  return true;
end;
$$;

create or replace function public.undercover_start_next_round(p_room_code text,p_player_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_order uuid[];
  v_id uuid;
  v_eliminated jsonb;
begin
  select * into v_room from public.rooms
   where code=pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug='undercover' and status='playing' and expires_at>pg_catalog.now();
  if not found or v_room.host_player_id<>p_player_id then raise exception 'Only the host can start the next round.'; end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover' for update;
  if v_session.phase<>'round_complete' then raise exception 'The current round is not complete.'; end if;
  v_eliminated:=coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
  v_order:=array[]::uuid[];
  for v_id in select id from public.room_players where room_id=v_room.id
    and not (v_eliminated @> pg_catalog.to_jsonb(id::text)) order by pg_catalog.random()
  loop v_order:=pg_catalog.array_append(v_order,v_id); end loop;
  if pg_catalog.array_length(v_order,1)<2 then raise exception 'Not enough active players remain.'; end if;
  update public.game_sessions set phase='expression',round_number=round_number+1,
    state=state || pg_catalog.jsonb_build_object('current_player_ids',pg_catalog.to_jsonb(v_order),'current_turn_index',0,'vote_stage',1,'tied_candidate_ids','[]'::jsonb),
    updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
  return true;
end;
$$;

create or replace function public.undercover_complete_turn(p_room_code text,p_player_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_order jsonb;
  v_index integer;
  v_total integer;
  v_eliminated jsonb;
begin
  select * into v_room from public.rooms
   where code=pg_catalog.upper(pg_catalog.btrim(p_room_code))
     and game_slug='undercover' and status='playing' and expires_at>pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id=v_room.id and id=p_player_id) then raise exception 'Player access denied.'; end if;
  select * into v_session from public.game_sessions where room_id=v_room.id and game_slug='undercover' for update;
  if v_session.phase<>'expression' then raise exception 'The expression phase is not active.'; end if;
  v_order:=v_session.state->'current_player_ids';
  v_index:=coalesce((v_session.state->>'current_turn_index')::integer,0);
  v_eliminated:=coalesce(v_session.state->'eliminated_ids','[]'::jsonb);
  v_total:=pg_catalog.jsonb_array_length(v_order);
  if v_eliminated @> pg_catalog.to_jsonb(p_player_id::text) then raise exception 'Eliminated players cannot take a turn.'; end if;
  if (v_order->>v_index)::uuid<>p_player_id then raise exception 'It is not your turn yet.'; end if;
  v_index:=v_index+1;
  update public.game_sessions set
    phase=case when v_index>=v_total then 'vote' else 'expression' end,
    state=pg_catalog.jsonb_set(state,'{current_turn_index}',pg_catalog.to_jsonb(v_index),true),
    updated_at=pg_catalog.now(),revision=revision+1 where room_id=v_room.id;
  return true;
end;
$$;

revoke all on function public.undercover_vote_state(text,uuid) from public;
revoke all on function public.undercover_submit_vote(text,uuid,uuid) from public;
revoke all on function public.undercover_start_next_round(text,uuid) from public;
grant execute on function public.undercover_vote_state(text,uuid) to anon,authenticated;
grant execute on function public.undercover_submit_vote(text,uuid,uuid) to anon,authenticated;
grant execute on function public.undercover_start_next_round(text,uuid) to anon,authenticated;
