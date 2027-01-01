-- Draft only. Do NOT apply to production.
-- Target: Supabase project uphzzljxxoljlhurkqgt
-- Purpose: atomic host/guest leave semantics and safer generic room cleanup.
-- Preconditions:
--   1) Validate against an isolated Supabase branch or disposable clone.
--   2) Recheck FK cascade behavior and exact function grants immediately before apply.
--   3) Coordinate frontend rollout; this migration preserves the existing generic
--      leave_party_game_room(text,text,uuid) signature.
--   4) Reaction Test uses its own room graph and dedicated leave RPC.
--
-- Intended semantics:
--   - Guest leaves: mark generic room_players.is_connected=false.
--   - Host leaves: delete the room root; verified room/player/session dependencies
--     cascade, invalidating the room code and removing game state.
--   - Reaction Test guest leaves: delete only their player row (their event rows
--     cascade); host leaves: delete reaction_test_rooms root, not host player first.
--   - Generic cleanup must NOT delete a room merely because its host heartbeat is
--     stale while another player is still active.

begin;

create or replace function public.leave_party_game_room(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms%rowtype;
  v_player public.room_players%rowtype;
begin
  -- Lock order: room first, then player. All lifecycle writers must use this order.
  select r.*
    into v_room
  from public.rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
  for update;

  if not found or v_room.expires_at <= pg_catalog.now() then
    return false;
  end if;

  select rp.*
    into v_player
  from public.room_players rp
  where rp.id = p_player_id
    and rp.room_id = v_room.id
  for update;

  if not found then
    return false;
  end if;

  if v_player.id = v_room.host_player_id or v_player.is_host then
    -- Delete the root so the room code is immediately invalidated. Do not delete
    -- host_player first: room_players may be referenced by host_player_id.
    delete from public.rooms r where r.id = v_room.id;
    return true;
  end if;

  update public.room_players rp
  set is_connected = false
  where rp.id = v_player.id and rp.room_id = v_room.id;

  return found;
end;
$function$;

create or replace function public.cleanup_expired_party_rooms()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_deleted integer;
begin
  delete from public.rooms r
  where r.expires_at <= pg_catalog.now()
     or not exists (
       select 1
       from public.room_players active_player
       where active_player.room_id = r.id
         and active_player.last_seen_at >= pg_catalog.now() - interval '10 minutes'
     );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

create or replace function public.reaction_test_leave_room(
  p_room_code text,
  p_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.reaction_test_rooms%rowtype;
  v_player public.reaction_test_players%rowtype;
begin
  -- Dedicated Reaction Test room graph; lock room before player.
  select r.*
    into v_room
  from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
  for update;

  if not found or v_room.expires_at <= pg_catalog.now() then
    return false;
  end if;

  select p.*
    into v_player
  from public.reaction_test_players p
  where p.id = p_player_id
    and p.room_id = v_room.id
  for update;

  if not found then
    return false;
  end if;

  if v_player.id = v_room.host_player_id or v_player.is_host then
    -- Delete the room root first; host_player_id has an ON DELETE NO ACTION FK.
    delete from public.reaction_test_rooms r where r.id = v_room.id;
    return true;
  end if;

  -- Player deletion cascades only that player's reaction events.
  delete from public.reaction_test_players p
  where p.id = v_player.id and p.room_id = v_room.id;

  return found;
end;
$function$;

-- New RPC is intentionally not PUBLIC. Existing Reaction Test room RPCs are
-- exposed to anon; add authenticated only if the final caller/role audit requires it.
revoke all on function public.reaction_test_leave_room(text, uuid) from public;
grant execute on function public.reaction_test_leave_room(text, uuid) to anon;

commit;

-- Rollback guidance (run only after coordinated frontend rollback):
-- 1) Restore the previous leave_party_game_room definition recorded in the
--    production catalog audit (it only sets is_connected=false).
-- 2) Restore the previous cleanup_expired_party_rooms definition recorded in
--    the production catalog audit (including the host-stale predicate).
-- 3) Drop function public.reaction_test_leave_room(text, uuid);
-- No automatic down migration is provided because reverting cleanup semantics
-- can reintroduce active-room deletion and must be an explicit operator decision.

-- 4) Host-only player removal for generic party rooms.
-- Deleting the room_players row cascades that player's private state,
-- Undercover assignment/ready/vote records; game_events.player_id is SET NULL.
-- The room itself and all other players remain intact.
create or replace function public.kick_party_game_player(
  p_room_code text,
  p_game_slug text,
  p_host_player_id uuid,
  p_target_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms%rowtype;
  v_host public.room_players%rowtype;
  v_target public.room_players%rowtype;
begin
  select r.* into v_room
  from public.rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
    and r.expires_at > pg_catalog.now()
  for update;

  if not found then return false; end if;

  select rp.* into v_host
  from public.room_players rp
  where rp.room_id = v_room.id and rp.id = p_host_player_id
  for update;

  if not found or not v_host.is_host then return false; end if;
  if p_target_player_id = p_host_player_id then return false; end if;

  select rp.* into v_target
  from public.room_players rp
  where rp.room_id = v_room.id and rp.id = p_target_player_id
  for update;

  if not found or v_target.is_host then return false; end if;

  delete from public.room_players rp
  where rp.room_id = v_room.id and rp.id = p_target_player_id;

  return found;
end;
$function$;

revoke all on function public.kick_party_game_player(text,text,uuid,uuid) from public;
grant execute on function public.kick_party_game_player(text,text,uuid,uuid) to anon, authenticated;

-- 5) Host-only player removal for the dedicated Reaction Test room family.
-- Deleting a guest player cascades that player's reaction_test_events.
-- Never delete the host player row: reaction_test_rooms.host_player_id is NO ACTION.
create or replace function public.reaction_test_kick_player(
  p_room_code text,
  p_host_player_id uuid,
  p_target_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.reaction_test_rooms%rowtype;
  v_host public.reaction_test_players%rowtype;
  v_target public.reaction_test_players%rowtype;
begin
  select r.* into v_room
  from public.reaction_test_rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now()
  for update;

  if not found then return false; end if;

  select p.* into v_host
  from public.reaction_test_players p
  where p.room_id = v_room.id and p.id = p_host_player_id
  for update;

  if not found or not v_host.is_host then return false; end if;
  if p_target_player_id = p_host_player_id then return false; end if;

  select p.* into v_target
  from public.reaction_test_players p
  where p.room_id = v_room.id and p.id = p_target_player_id
  for update;

  if not found or v_target.is_host then return false; end if;

  delete from public.reaction_test_players p
  where p.room_id = v_room.id and p.id = p_target_player_id;

  return found;
end;
$function$;

revoke all on function public.reaction_test_kick_player(text,uuid,uuid) from public;
grant execute on function public.reaction_test_kick_player(text,uuid,uuid) to anon;

-- 6) Shared-room readiness state (additive; existing room readers remain compatible).
-- New and existing players default to ready. A player may toggle only their own
-- state while the room is still in lobby. The host can still start with unready
-- players after the frontend displays an explicit confirmation.
alter table public.room_players
  add column if not exists is_ready boolean not null default true;

create or replace function public.set_party_game_player_ready(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid,
  p_is_ready boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms%rowtype;
  v_player_id uuid;
begin
  select r.* into v_room
  from public.rooms r
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
    and r.expires_at > pg_catalog.now()
    and r.status = 'lobby'
  for update;

  if not found then return false; end if;

  select rp.id into v_player_id
  from public.room_players rp
  where rp.room_id = v_room.id and rp.id = p_player_id
  for update;

  if not found then return false; end if;

  update public.room_players
  set is_ready = p_is_ready
  where room_id = v_room.id and id = p_player_id;

  return found;
end;
$function$;

create or replace function public.get_party_game_readiness(
  p_room_code text,
  p_game_slug text,
  p_player_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_id uuid;
  v_players jsonb;
begin
  select r.id into v_room_id
  from public.rooms r
  join public.room_players me on me.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
    and me.id = p_player_id
    and r.expires_at > pg_catalog.now();

  if not found then raise exception 'Room not found or player is not a member.'; end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('id', rp.id, 'is_ready', rp.is_ready)
      order by rp.joined_at, rp.id
    ), '[]'::jsonb
  ) into v_players
  from public.room_players rp
  where rp.room_id = v_room_id;

  return pg_catalog.jsonb_build_object('players', v_players);
end;
$function$;

revoke all on function public.set_party_game_player_ready(text,text,uuid,boolean) from public;
grant execute on function public.set_party_game_player_ready(text,text,uuid,boolean) to anon, authenticated;
revoke all on function public.get_party_game_readiness(text,text,uuid) from public;
grant execute on function public.get_party_game_readiness(text,text,uuid) to anon, authenticated;

create or replace function public.reset_party_game_readiness(
  p_room_code text,
  p_game_slug text,
  p_host_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room public.rooms%rowtype;
  v_is_host boolean;
begin
  select r.* into v_room
  from public.rooms r
  join public.room_players host_player on host_player.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.game_slug = p_game_slug
    and host_player.id = p_host_player_id
    and host_player.is_host
    and r.expires_at > pg_catalog.now()
  for update of r;

  if not found then return false; end if;

  update public.room_players
  set is_ready = true
  where room_id = v_room.id;

  return true;
end;
$function$;

revoke all on function public.reset_party_game_readiness(text,text,uuid) from public;
grant execute on function public.reset_party_game_readiness(text,text,uuid) to anon, authenticated;


-- 7) Reaction Test has a dedicated room/player schema; keep its readiness
-- independent from public.room_players and from gameplay response state.
alter table public.reaction_test_players
  add column if not exists is_ready boolean not null default true;

create or replace function public.reaction_test_set_ready(
  p_room_code text,
  p_player_id uuid,
  p_is_ready boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_id uuid;
begin
  select r.id into v_room_id
  from public.reaction_test_rooms r
  join public.reaction_test_players me on me.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.status = 'lobby'
    and r.expires_at > pg_catalog.now()
    and me.id = p_player_id
  for update of r;

  if not found then return false; end if;

  update public.reaction_test_players
  set is_ready = p_is_ready
  where room_id = v_room_id and id = p_player_id;

  return found;
end;
$function$;

create or replace function public.reaction_test_get_readiness(
  p_room_code text,
  p_player_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_id uuid;
  v_players jsonb;
begin
  select r.id into v_room_id
  from public.reaction_test_rooms r
  join public.reaction_test_players me on me.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now()
    and me.id = p_player_id;

  if not found then raise exception '房間不存在或已過期'; end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('id', p.id, 'is_ready', p.is_ready)
      order by p.joined_at, p.id
    ), '[]'::jsonb
  ) into v_players
  from public.reaction_test_players p
  where p.room_id = v_room_id;

  return pg_catalog.jsonb_build_object('players', v_players);
end;
$function$;

create or replace function public.reaction_test_reset_readiness(
  p_room_code text,
  p_host_player_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_room_id uuid;
begin
  select r.id into v_room_id
  from public.reaction_test_rooms r
  join public.reaction_test_players host_player on host_player.room_id = r.id
  where r.code = pg_catalog.upper(pg_catalog.btrim(p_room_code))
    and r.expires_at > pg_catalog.now()
    and host_player.id = p_host_player_id
    and host_player.is_host
  for update of r;

  if not found then return false; end if;

  update public.reaction_test_players
  set is_ready = true
  where room_id = v_room_id;

  return true;
end;
$function$;

revoke all on function public.reaction_test_set_ready(text,uuid,boolean) from public;
grant execute on function public.reaction_test_set_ready(text,uuid,boolean) to anon;
revoke all on function public.reaction_test_get_readiness(text,uuid) from public;
grant execute on function public.reaction_test_get_readiness(text,uuid) to anon;
revoke all on function public.reaction_test_reset_readiness(text,uuid) from public;
grant execute on function public.reaction_test_reset_readiness(text,uuid) to anon;
