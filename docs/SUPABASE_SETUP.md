# Supabase setup

This project uses Supabase for room persistence and Realtime. The standalone Time Bomb Party project is not part of this setup.

## 1. Create a Supabase project

Create a new project in the Supabase dashboard. Keep the project URL and publishable/anon key available. Never put a service-role key in browser code or commit secrets to GitHub.

## 2. Apply the database migration

Open **SQL Editor** and run:

`supabase/migrations/202612300001_party_game_core.sql`

It creates:
- `rooms`: room code, selected game, lifecycle and expiry
- `room_players`: room members and host marker
- `game_sessions`: current game phase, round and JSON state
- `game_events`: append-only game actions for audit/replay
- `create_party_room` and `join_party_room`: narrow RPC entry points for anonymous and signed-in clients

Direct table access is blocked by RLS. Do not add broad public SELECT policies just to make Realtime appear to work; participant-scoped read access and write RPCs must be implemented before exposing room state to clients.

## 3. Configure the app

Add these environment variables to the Vercel **Preview** environment first:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase publishable/anon key

The anon key is designed for browser use with correctly configured RLS. Never use `SUPABASE_SERVICE_ROLE_KEY` in client components.

## 4. Integration sequence

1. Install `@supabase/supabase-js` and add a typed browser client.
2. Replace local-only room creation/join in `app/games/most-likely/page.tsx` with the two RPCs.
3. Add participant-scoped room reads and game-state update RPCs.
4. Subscribe to room/player/session changes through Supabase Realtime.
5. Test two separate browsers/devices: create, join, host start, cast one vote per player, reveal results, disconnect/reconnect.
6. Only after those tests pass should the UI be labelled multiplayer-ready.

## Current boundary

The migration is committed as a database foundation only. It does not connect the current game UI to Supabase, and it does not by itself provide safe participant-scoped Realtime reads. The game must remain labelled as a local prototype until the integration and two-device tests are complete.
