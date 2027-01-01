# Architecture

## Stack

- **Web framework:** Next.js
- **Hosting/deployment:** Vercel
- **Database and guest-room backend:** Supabase
- **Source control:** GitHub

## Shared multiplayer model

- `rooms` stores the game slug, room code, host, capacity, and room status.
- `room_players` stores each guest identity, display name, host role, and heartbeat.
- `game_sessions` stores public game phase, round number, state, and an optimistic revision.
- `game_private_states` stores per-player private answers, roles, rankings, and turn submissions. RLS is enabled and direct anon table reads/writes are not granted.

### Shared RPCs

- `create_party_room` / `join_party_room`: create or join a room.
- `get_party_game_session`: validates room membership and returns the public state plus only the caller's private state until the appropriate reveal phase.
- `save_party_game_session`: validates membership, expected revision, host permissions, and game-specific completion before advancing protected reveal/result phases.
- `set_party_game_private_states`: host-only initialization of player-private payloads.
- `touch_party_game_player`: heartbeat for reconnect and player presence.

The shared-room client polls the session once per second and sends a heartbeat every 15 seconds. This is the current synchronization transport for GAME 04, 05, 07, and 08. GAME 01, 02, and 03 retain their existing game-specific RPC/state models; GAME 06 retains its dedicated Realtime flow and its separate in-person host-observation mode. The shared `RoomInviteActions` component provides copy-code, copy-link, and native-share controls across these room implementations. Invite URLs preserve the current game route and carry only the room code in the `room` query parameter; the matching game route pre-fills the join field. GAME 09 and GAME 10 use the shared room provider as a lobby shell while their gameplay rules remain unconfirmed and start controls are intentionally absent. GAME 11 remains isolated.

### Privacy and integrity

- Private game payloads are stored separately from public session state.
- The RPC only returns the caller's private payload during private turns.
- GAME 04 reveals the turn chain only after all players submit; the previous step is returned only to the current player during play.
- GAME 05 reveals answers and guesses only after all players submit.
- GAME 07 reveals only vote fields during runoff and reveals roles/case truth after the result.
- GAME 08 reveals rankings only after every player submits the active round.
- Session writes use optimistic revision checks to reject stale concurrent updates.
- Security-definer RPCs use an empty search path, schema-qualified objects, and explicit membership/host checks.

## Design requirements

- Keep game-specific rules separate from shared room and player infrastructure.
- Treat server-side validation as authoritative for protected phase transitions.
- Persist durable game state in Supabase rather than relying on one browser's memory.
- Keep secrets in environment variables, never in committed source files.
- Keep database schema changes in source-controlled migrations.

## Deployment and acceptance

- Preview and Production Supabase environment variables are configured in Vercel.
- Production SSO/deployment protection must remain enabled.
- GitHub Actions Build check includes the Next.js production build and ESLint.
- A passing build is not the same as a real cross-device acceptance test. Final testing with separate phones/browsers remains a user acceptance step.

## Not yet established

- The app uses guest nicknames and room membership rather than a full user-account authentication model.
- Cross-device behaviour still needs final real-device acceptance.
- Vercel deployment availability is subject to the project's plan quota.
