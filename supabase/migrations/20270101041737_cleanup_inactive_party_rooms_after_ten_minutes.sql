-- Automatically purge disposable party rooms after ten minutes of inactivity.
-- A room is removed when its host has not heartbeated for ten minutes,
-- when every player has been inactive for ten minutes, or when its hard expiry passed.
-- Foreign keys cascade from rooms to room_players and game_sessions, and from those
-- rows to game_private_states, so deleting the room removes the complete room payload.

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.cleanup_expired_party_rooms()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.rooms r
  where
    r.expires_at <= pg_catalog.now()
    or not exists (
      select 1
      from public.room_players host_player
      where host_player.id = r.host_player_id
        and host_player.room_id = r.id
        and host_player.last_seen_at >= pg_catalog.now() - interval '10 minutes'
    )
    or not exists (
      select 1
      from public.room_players active_player
      where active_player.room_id = r.id
        and active_player.last_seen_at >= pg_catalog.now() - interval '10 minutes'
    );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_expired_party_rooms() from public;
revoke all on function public.cleanup_expired_party_rooms() from anon;
revoke all on function public.cleanup_expired_party_rooms() from authenticated;

-- Replace an earlier job with the same stable name, if present.
do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname = 'party-game-room-cleanup'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
end;
$$;

select cron.schedule(
  'party-game-room-cleanup',
  '* * * * *',
  'select public.cleanup_expired_party_rooms();'
);
