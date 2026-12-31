-- Game 06: isolated multiplayer room/session storage and validated RPCs.
create table if not exists public.reaction_test_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  host_player_id uuid,
  mode_index integer not null default 0 check (mode_index between 0 and 2),
  question_index integer not null default 0 check (question_index between 0 and 9),
  signal_index integer not null default 0 check (signal_index between 0 and 5),
  signal jsonb not null default '{}'::jsonb,
  signal_started_at timestamptz,
  signal_deadline_at timestamptz,
  max_players integer not null default 20 check (max_players between 2 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours')
);

create table if not exists public.reaction_test_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.reaction_test_rooms(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  is_host boolean not null default false,
  total_errors integer not null default 0 check (total_errors >= 0),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (room_id, display_name)
);

alter table public.reaction_test_rooms
  drop constraint if exists reaction_test_rooms_host_player_fk;
alter table public.reaction_test_rooms
  add constraint reaction_test_rooms_host_player_fk
  foreign key (host_player_id) references public.reaction_test_players(id)
  deferrable initially deferred;

create table if not exists public.reaction_test_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.reaction_test_rooms(id) on delete cascade,
  player_id uuid not null references public.reaction_test_players(id) on delete cascade,
  mode_index integer not null check (mode_index between 0 and 2),
  question_index integer not null check (question_index between 0 and 9),
  signal_index integer not null check (signal_index between 0 and 5),
  action text,
  expected_action text not null,
  is_correct boolean not null,
  reaction_ms integer,
  responded_at timestamptz not null default now(),
  unique (room_id, mode_index, question_index, signal_index, player_id)
);

create index if not exists reaction_test_players_room_idx on public.reaction_test_players(room_id, joined_at);
create index if not exists reaction_test_events_room_idx on public.reaction_test_events(room_id, mode_index, question_index);

alter table public.reaction_test_rooms enable row level security;
alter table public.reaction_test_players enable row level security;
alter table public.reaction_test_events enable row level security;
revoke all on public.reaction_test_rooms, public.reaction_test_players, public.reaction_test_events from anon, authenticated;
grant usage on schema public to anon;
grant select, insert, update on public.reaction_test_rooms to service_role;
grant select, insert, update on public.reaction_test_players to service_role;
grant select, insert, update on public.reaction_test_events to service_role;
grant usage, select on sequence public.reaction_test_events_id_seq to service_role;

create or replace function public.reaction_test_create_room(p_display_name text, p_max_players integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_player public.reaction_test_players;
  v_code text;
begin
  if coalesce(length(pg_catalog.btrim(p_display_name)), 0) not between 1 and 20 then
    raise exception '玩家名稱需為 1 到 20 個字元。';
  end if;
  if p_max_players is null or p_max_players not between 2 and 40 then
    raise exception '房間人數需介於 2 到 40 人。';
  end if;
  loop
    v_code := pg_catalog.upper(pg_catalog.substr(pg_catalog.encode(extensions.gen_random_bytes(5), 'hex'), 1, 8));
    exit when not exists (select 1 from public.reaction_test_rooms where code = v_code and expires_at > pg_catalog.now());
  end loop;
  insert into public.reaction_test_rooms(code, max_players) values (v_code, p_max_players) returning * into v_room;
  insert into public.reaction_test_players(room_id, display_name, is_host)
    values (v_room.id, pg_catalog.btrim(p_display_name), true) returning * into v_player;
  update public.reaction_test_rooms set host_player_id = v_player.id where id = v_room.id;
  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code, 'room_id', v_room.id, 'player_id', v_player.id,
    'is_host', true, 'status', v_room.status, 'max_players', v_room.max_players,
    'players', pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', v_player.id, 'name', v_player.display_name, 'is_host', true, 'total_errors', 0))
  );
end;
$$;

create or replace function public.reaction_test_join_room(p_room_code text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_player public.reaction_test_players;
  v_count integer;
begin
  if coalesce(length(pg_catalog.btrim(p_display_name)), 0) not between 1 and 20 then
    raise exception '玩家名稱需為 1 到 20 個字元。';
  end if;
  select * into v_room from public.reaction_test_rooms
    where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
      and status = 'lobby' and expires_at > pg_catalog.now();
  if not found then raise exception '找不到房間，或房間已開始／過期。'; end if;
  select count(*) into v_count from public.reaction_test_players where room_id = v_room.id;
  if v_count >= v_room.max_players then raise exception '房間人數已滿。'; end if;
  insert into public.reaction_test_players(room_id, display_name)
    values (v_room.id, pg_catalog.btrim(p_display_name)) returning * into v_player;
  perform realtime.send(
    pg_catalog.jsonb_build_object('players_changed', true),
    'lobby_update',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code, 'room_id', v_room.id, 'player_id', v_player.id,
    'is_host', false, 'status', v_room.status, 'max_players', v_room.max_players
  );
exception when unique_violation then
  raise exception '這個房間已有人使用相同名稱。';
end;
$$;

create or replace function public.reaction_test_get_state(p_room_code text, p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_me public.reaction_test_players;
  v_players jsonb;
begin
  select * into v_room from public.reaction_test_rooms
    where code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and expires_at > pg_catalog.now();
  if not found then raise exception '房間不存在或已過期。'; end if;
  select * into v_me from public.reaction_test_players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception '玩家驗證失敗。'; end if;
  update public.reaction_test_players set last_seen_at = pg_catalog.now() where id = v_me.id;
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
    'is_host', v_me.is_host, 'player_id', v_me.id, 'players', v_players
  );
end;
$$;

create or replace function public.reaction_test_start_signal(
  p_room_code text, p_player_id uuid, p_mode_index integer, p_question_index integer,
  p_signal_index integer, p_signal jsonb, p_duration_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_started timestamptz := pg_catalog.clock_timestamp();
  v_public_signal jsonb;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now();
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以發送訊號。'; end if;
  if v_room.status not in ('lobby', 'playing') then raise exception '房間目前不能開始訊號。'; end if;
  if p_mode_index not between 0 and 2 or p_question_index not between 0 and 9 or p_signal_index not between 0 and 5 then
    raise exception '題目參數無效。';
  end if;
  if p_duration_ms not between 400 and 6000 then raise exception '訊號時間無效。'; end if;
  if coalesce(p_signal->>'expected_action', '') not in ('拍手', '舉手', '蹲下', '摸頭', '保持不動') then
    raise exception '訊號規則無效。';
  end if;
  v_public_signal := p_signal - 'expected_action';
  update public.reaction_test_rooms
    set status = 'playing', mode_index = p_mode_index, question_index = p_question_index,
        signal_index = p_signal_index, signal = p_signal, signal_started_at = v_started,
        signal_deadline_at = v_started + pg_catalog.make_interval(secs => p_duration_ms::double precision / 1000),
        updated_at = v_started
    where id = v_room.id;
  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'mode_index', p_mode_index, 'question_index', p_question_index,
      'signal_index', p_signal_index, 'signal', v_public_signal,
      'signal_started_at', v_started, 'duration_ms', p_duration_ms
    ),
    'signal',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('signal_started_at', v_started, 'signal', v_public_signal);
end;
$$;

create or replace function public.reaction_test_submit_response(
  p_room_code text, p_player_id uuid, p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_expected text;
  v_elapsed integer;
  v_correct boolean;
  v_player public.reaction_test_players;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now();
  if not found or v_room.status <> 'playing' then raise exception '目前沒有進行中的訊號。'; end if;
  select * into v_player from public.reaction_test_players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception '玩家驗證失敗。'; end if;
  if p_action not in ('拍手', '舉手', '蹲下', '摸頭') then raise exception '反應動作無效。'; end if;
  if pg_catalog.clock_timestamp() > v_room.signal_deadline_at then raise exception '反應時間已結束。'; end if;
  v_expected := v_room.signal->>'expected_action';
  v_elapsed := greatest(0, floor(extract(epoch from (pg_catalog.clock_timestamp() - v_room.signal_started_at)) * 1000)::integer);
  v_correct := p_action = v_expected;
  insert into public.reaction_test_events(
    room_id, player_id, mode_index, question_index, signal_index, action, expected_action, is_correct, reaction_ms
  ) values (
    v_room.id, v_player.id, v_room.mode_index, v_room.question_index, v_room.signal_index,
    p_action, v_expected, v_correct, v_elapsed
  );
  if not v_correct then
    update public.reaction_test_players set total_errors = total_errors + 1 where id = v_player.id;
  end if;
  perform realtime.send(
    pg_catalog.jsonb_build_object(
      'player_id', v_player.id, 'player_name', v_player.display_name,
      'is_correct', v_correct, 'reaction_ms', v_elapsed
    ),
    'response',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('is_correct', v_correct, 'reaction_ms', v_elapsed);
exception when unique_violation then
  raise exception '這個訊號已經記錄過你的反應。';
end;
$$;

create or replace function public.reaction_test_finalize_signal(p_room_code text, p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.reaction_test_rooms;
  v_missed integer := 0;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now();
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以結束訊號。'; end if;
  if v_room.signal is null or v_room.signal = '{}'::jsonb then raise exception '目前沒有訊號可結算。'; end if;
  if v_room.signal->>'expected_action' <> '保持不動' then
    with missed as (
      insert into public.reaction_test_events(
        room_id, player_id, mode_index, question_index, signal_index, action, expected_action, is_correct, reaction_ms
      )
      select v_room.id, p.id, v_room.mode_index, v_room.question_index, v_room.signal_index,
             null, v_room.signal->>'expected_action', false, null
      from public.reaction_test_players p
      where p.room_id = v_room.id
        and not exists (
          select 1 from public.reaction_test_events e
          where e.room_id = v_room.id and e.player_id = p.id
            and e.mode_index = v_room.mode_index and e.question_index = v_room.question_index
            and e.signal_index = v_room.signal_index
        )
      on conflict do nothing
      returning player_id
    )
    update public.reaction_test_players p set total_errors = p.total_errors + 1
    from missed m where p.id = m.player_id;
    get diagnostics v_missed = row_count;
  end if;
  perform realtime.send(
    pg_catalog.jsonb_build_object('signal_index', v_room.signal_index, 'missed_count', v_missed),
    'signal_finalized',
    'reaction:' || v_room.code,
    false
  );
  return pg_catalog.jsonb_build_object('missed_count', v_missed);
end;
$$;

create or replace function public.reaction_test_finish_room(p_room_code text, p_player_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_room public.reaction_test_rooms;
begin
  select r.* into v_room from public.reaction_test_rooms r
    where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code)) and r.expires_at > pg_catalog.now();
  if not found or v_room.host_player_id <> p_player_id then raise exception '只有房主可以結束遊戲。'; end if;
  update public.reaction_test_rooms set status = 'finished' where id = v_room.id;
  perform realtime.send(pg_catalog.jsonb_build_object('status', 'finished'), 'room_finished', 'reaction:' || v_room.code, false);
  return true;
end;
$$;

revoke all on function public.reaction_test_create_room(text, integer) from public, authenticated;
revoke all on function public.reaction_test_join_room(text, text) from public, authenticated;
revoke all on function public.reaction_test_get_state(text, uuid) from public, authenticated;
revoke all on function public.reaction_test_start_signal(text, uuid, integer, integer, integer, jsonb, integer) from public, authenticated;
revoke all on function public.reaction_test_submit_response(text, uuid, text) from public, authenticated;
revoke all on function public.reaction_test_finalize_signal(text, uuid) from public, authenticated;
revoke all on function public.reaction_test_finish_room(text, uuid) from public, authenticated;
grant execute on function public.reaction_test_create_room(text, integer) to anon;
grant execute on function public.reaction_test_join_room(text, text) to anon;
grant execute on function public.reaction_test_get_state(text, uuid) to anon;
grant execute on function public.reaction_test_start_signal(text, uuid, integer, integer, integer, jsonb, integer) to anon;
grant execute on function public.reaction_test_submit_response(text, uuid, text) to anon;
grant execute on function public.reaction_test_finalize_signal(text, uuid) to anon;
grant execute on function public.reaction_test_finish_room(text, uuid) to anon;
