create table if not exists public.undercover_assignments (
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  role text not null check (role in ('civilian','undercover','blank')),
  secret_word text,
  created_at timestamptz not null default now(),
  primary key (room_id, player_id),
  check ((role = 'blank' and secret_word is null) or (role <> 'blank' and secret_word is not null))
);

create table if not exists public.undercover_ready (
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (room_id, player_id)
);

alter table public.undercover_assignments enable row level security;
alter table public.undercover_ready enable row level security;
revoke all on public.undercover_assignments from anon, authenticated;
revoke all on public.undercover_ready from anon, authenticated;

create or replace function public.configure_undercover_room(
  p_room_code text,
  p_player_id uuid,
  p_mode text,
  p_civilians integer,
  p_undercover integer,
  p_blank integer
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_count integer;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and expires_at > pg_catalog.now();
  if not found or v_room.game_slug <> 'undercover' or v_room.host_player_id <> p_player_id then
    raise exception 'Only the host of this Undercover room can configure the game.';
  end if;
  if v_room.status <> 'lobby' then raise exception 'The game has already started.'; end if;
  if p_mode not in ('classic','action') then raise exception 'Choose Classic or Action mode.'; end if;
  if p_civilians < 1 or p_undercover < 0 or p_blank < 0 then
    raise exception 'At least one civilian is required; other role counts cannot be negative.';
  end if;
  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if p_civilians + p_undercover + p_blank <> v_count then
    raise exception 'Role counts must equal the current player count.';
  end if;
  update public.game_sessions
  set state = pg_catalog.jsonb_build_object(
    'mode', p_mode,
    'civilians', p_civilians,
    'undercover', p_undercover,
    'blank', p_blank
  ), phase = 'setup', updated_at = pg_catalog.now(), revision = revision + 1
  where room_id = v_room.id and game_slug = 'undercover';
  return true;
end;
$$;

create or replace function public.start_undercover_game(
  p_room_code text,
  p_player_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_count integer;
  v_i integer := 0;
  v_role text;
  v_word text;
  v_pair jsonb;
  v_pairs jsonb := '[
    ["珍珠奶茶","奶茶"],["火鍋","燒烤"],["貓","狗"],["海邊","游泳池"],
    ["飛機","火車"],["咖啡","茶"],["露營","野餐"],["蛋糕","甜甜圈"],
    ["電影","影集"],["雨傘","雨衣"],["籃球","足球"],["漢堡","三明治"],
    ["飯店","民宿"],["滑雪","溜冰"],["太陽","月亮"],["吉他","鋼琴"]
  ]'::jsonb;
  v_order uuid[] := array[]::uuid[];
  v_player_id uuid;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and expires_at > pg_catalog.now();
  if not found or v_room.game_slug <> 'undercover' or v_room.host_player_id <> p_player_id then
    raise exception 'Only the host of this Undercover room can start the game.';
  end if;
  if v_room.status <> 'lobby' then raise exception 'The game has already started.'; end if;
  select * into v_session from public.game_sessions where room_id = v_room.id and game_slug = 'undercover';
  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if v_count < 4 or v_count > 12 then raise exception 'Undercover requires 4 to 12 players.'; end if;
  if coalesce((v_session.state->>'civilians')::integer,0) < 1
    or coalesce((v_session.state->>'undercover')::integer,-1) < 0
    or coalesce((v_session.state->>'blank')::integer,-1) < 0
    or (v_session.state->>'civilians')::integer
      + (v_session.state->>'undercover')::integer
      + (v_session.state->>'blank')::integer <> v_count then
    raise exception 'Please save a valid role configuration before starting.';
  end if;

  v_pair := v_pairs -> floor(pg_catalog.random() * pg_catalog.jsonb_array_length(v_pairs))::integer;
  delete from public.undercover_assignments where room_id = v_room.id;
  delete from public.undercover_ready where room_id = v_room.id;

  for v_player_id in
    select id from public.room_players where room_id = v_room.id order by pg_catalog.random()
  loop
    v_i := v_i + 1;
    if v_i <= (v_session.state->>'civilians')::integer then
      v_role := 'civilian'; v_word := v_pair->>0;
    elsif v_i <= (v_session.state->>'civilians')::integer + (v_session.state->>'undercover')::integer then
      v_role := 'undercover'; v_word := v_pair->>1;
    else
      v_role := 'blank'; v_word := null;
    end if;
    insert into public.undercover_assignments(room_id, player_id, role, secret_word)
    values(v_room.id, v_player_id, v_role, v_word);
    v_order := pg_catalog.array_append(v_order, v_player_id);
  end loop;

  update public.rooms set status = 'playing', updated_at = pg_catalog.now() where id = v_room.id;
  update public.game_sessions
  set phase = 'reveal',
      round_number = 1,
      state = v_session.state || pg_catalog.jsonb_build_object(
        'current_player_ids', to_jsonb(v_order),
        'current_turn_index', 0
      ),
      revision = revision + 1,
      updated_at = pg_catalog.now()
  where room_id = v_room.id;
  return true;
end;
$$;

create or replace function public.get_undercover_room_state(
  p_room_code text,
  p_player_id uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_me public.room_players;
  v_session public.game_sessions;
  v_players jsonb;
  v_ready_count integer;
  v_player_count integer;
  v_current_id uuid;
  v_current_name text;
  v_role text;
  v_word text;
  v_my_ready boolean;
  v_index integer;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and expires_at > pg_catalog.now();
  if not found or v_room.game_slug <> 'undercover' then raise exception 'Undercover room not found or expired.'; end if;
  select * into v_me from public.room_players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception 'Player access denied.'; end if;
  select * into v_session from public.game_sessions where room_id = v_room.id and game_slug = 'undercover';
  select count(*) into v_player_count from public.room_players where room_id = v_room.id;
  select count(*) into v_ready_count from public.undercover_ready where room_id = v_room.id;
  select exists(select 1 from public.undercover_ready where room_id = v_room.id and player_id = p_player_id) into v_my_ready;
  select role, secret_word into v_role, v_word from public.undercover_assignments
  where room_id = v_room.id and player_id = p_player_id;

  v_index := coalesce((v_session.state->>'current_turn_index')::integer,0);
  if v_session.phase = 'expression' then
    v_current_id := (v_session.state->'current_player_ids'->>v_index)::uuid;
    select display_name into v_current_name from public.room_players where id = v_current_id;
  end if;

  select coalesce(pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'id', p.id, 'name', p.display_name, 'is_host', p.is_host,
      'is_ready', exists(select 1 from public.undercover_ready r where r.room_id = v_room.id and r.player_id = p.id)
    ) order by p.joined_at
  ), '[]'::jsonb) into v_players
  from public.room_players p where p.room_id = v_room.id;

  return pg_catalog.jsonb_build_object(
    'room_code', v_room.code,
    'status', v_room.status,
    'phase', v_session.phase,
    'round_number', v_session.round_number,
    'players', v_players,
    'is_host', v_me.is_host,
    'player_id', v_me.id,
    'max_players', v_room.max_players,
    'mode', coalesce(v_session.state->>'mode','classic'),
    'civilians', coalesce((v_session.state->>'civilians')::integer,0),
    'undercover', coalesce((v_session.state->>'undercover')::integer,0),
    'blank', coalesce((v_session.state->>'blank')::integer,0),
    'ready_count', v_ready_count,
    'my_ready', v_my_ready,
    'my_role', v_role,
    'my_word', v_word,
    'current_player_id', v_current_id,
    'current_player_name', v_current_name,
    'turn_index', v_index,
    'turn_total', coalesce(pg_catalog.jsonb_array_length(v_session.state->'current_player_ids'),0)
  );
end;
$$;

create or replace function public.undercover_confirm_role(
  p_room_code text,
  p_player_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_count integer;
  v_total integer;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and game_slug = 'undercover' and status = 'playing' and expires_at > pg_catalog.now();
  if not found or not exists(select 1 from public.room_players where room_id = v_room.id and id = p_player_id) then
    raise exception 'Player access denied.';
  end if;
  if not exists(select 1 from public.undercover_assignments where room_id = v_room.id and player_id = p_player_id) then
    raise exception 'Your role has not been assigned.';
  end if;
  insert into public.undercover_ready(room_id, player_id) values(v_room.id,p_player_id)
  on conflict(room_id,player_id) do nothing;
  select count(*) into v_count from public.undercover_ready where room_id = v_room.id;
  select count(*) into v_total from public.room_players where room_id = v_room.id;
  if v_count = v_total then
    update public.game_sessions set phase = 'expression', updated_at = pg_catalog.now(), revision = revision + 1
    where room_id = v_room.id and phase = 'reveal';
  end if;
  return true;
end;
$$;

create or replace function public.undercover_complete_turn(
  p_room_code text,
  p_player_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_room public.rooms;
  v_session public.game_sessions;
  v_order jsonb;
  v_index integer;
  v_total integer;
begin
  select * into v_room from public.rooms
  where code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and game_slug = 'undercover' and status = 'playing' and expires_at > pg_catalog.now();
  if not found then raise exception 'Undercover room not found.'; end if;
  if not exists(select 1 from public.room_players where room_id = v_room.id and id = p_player_id) then
    raise exception 'Player access denied.';
  end if;
  select * into v_session from public.game_sessions where room_id = v_room.id and game_slug = 'undercover' for update;
  if v_session.phase <> 'expression' then raise exception 'The expression phase is not active.'; end if;
  v_order := v_session.state->'current_player_ids';
  v_index := coalesce((v_session.state->>'current_turn_index')::integer,0);
  v_total := pg_catalog.jsonb_array_length(v_order);
  if (v_order->>v_index)::uuid <> p_player_id then raise exception 'It is not your turn yet.'; end if;
  v_index := v_index + 1;
  update public.game_sessions
  set phase = case when v_index >= v_total then 'expression_complete' else 'expression' end,
      state = pg_catalog.jsonb_set(state,'{current_turn_index}',to_jsonb(v_index),true),
      updated_at = pg_catalog.now(),
      revision = revision + 1
  where room_id = v_room.id;
  return true;
end;
$$;

grant execute on function public.configure_undercover_room(text,uuid,text,integer,integer,integer) to anon, authenticated;
grant execute on function public.start_undercover_game(text,uuid) to anon, authenticated;
grant execute on function public.get_undercover_room_state(text,uuid) to anon, authenticated;
grant execute on function public.undercover_confirm_role(text,uuid) to anon, authenticated;
grant execute on function public.undercover_complete_turn(text,uuid) to anon, authenticated;
