# Unified Room Lifecycle v1 — implementation status

Branch: `feature/unified-room-lifecycle-v1`
Base: `main` at `5f9aa6bc4afdad1971fea8d518faf1b4ef30929`
Status: frontend integration and SQL draft in progress; no production database changes.

## Implemented in this branch

- Shared `PartyGameRoomProvider` now routes leave through the existing `leave_party_game_room(text,text,uuid)` RPC. Local credentials are cleared only after the server confirms success.
- Shared provider heartbeat prevents overlapping calls and verifies membership after a false heartbeat before clearing the local session.
- Undercover, Most Likely, and Fate Wheel now call `touch_party_game_player` every 15 seconds, with in-flight protection and authoritative reader verification after a false heartbeat.
- Undercover, Most Likely, and Fate Wheel leave controls call the generic leave RPC and only clear local state after a successful server response.
- Reaction Test leave controls call the dedicated `reaction_test_leave_room(text,uuid)` RPC; local session state is cleared only after a successful response.
- SQL implementation draft and isolated behavior matrix are in `supabase/drafts/ROOM_LIFECYCLE_IMPLEMENTATION_V1.sql` and `supabase/drafts/ROOM_LIFECYCLE_IMPLEMENTATION_V1_TEST_PLAN.md`.

## Room families covered by frontend changes

| Room implementation | Games | Leave / heartbeat path |
|---|---|---|
| Shared provider | Broken Telephone, Know Me, Ranking Chaos, Whodunit | Generic leave RPC; provider heartbeat |
| Generic custom room | Undercover, Most Likely, Fate Wheel | Generic leave RPC; 15-second generic heartbeat |
| Dedicated room | Reaction Test | Dedicated leave RPC draft; dedicated state-read presence refresh |

## Important limitations

- The generic leave and cleanup SQL changes are drafts only. The existing production generic leave function still only marks a player disconnected; host-room deletion is not live until the migration is safely tested and applied.
- `reaction_test_leave_room(text,uuid)` does not yet exist in production. The Reaction Test frontend call will require the matching migration before runtime deployment.
- No production Supabase migration has been applied and no Supabase branch has been created.
- GitHub Actions success validates build and ESLint only. It does not prove database RPC availability, multi-device synchronization, host deletion, FK cascade behavior, or concurrent leave behavior.
- Host departure, guest departure, stale heartbeat, room expiry, reconnect, and race cases must pass the isolated SQL test matrix before rollout.
- This branch does not yet implement the full ready/unready, host pause/resume, per-player settlement, late join, kick, and room-wide end lifecycle specifications. Those remain subsequent workstreams.

## Rollout gates

1. Finish source integration and verify build/lint.
2. Run SQL syntax and catalog compatibility checks in an isolated Supabase environment.
3. Run all SQL matrix cases, including concurrency and FK deletion.
4. Deploy the migration and frontend together to the isolated Cloudflare test environment.
5. Complete real multi-device tests.
6. Only then propose a production rollout; do not merge to main or deploy production automatically.

## Follow-up verification on 2027-01-01

- Confirmed live table columns (read-only) for `rooms`, `room_players`, `reaction_test_rooms`, `reaction_test_players`, and `reaction_test_events`. The draft's referenced `expires_at`, `host_player_id`, `is_host`, `is_connected`, and `last_seen_at` columns exist in the current catalog.
- Confirmed Reaction Test has its own room/player/event graph; the draft correctly deletes the room root for host departure (the host-player FK is NO ACTION) and deletes only the guest player for guest departure.
- Found and fixed a Most Likely session lifecycle gap: it previously did not persist/restore its room credential, and its leave handler attempted to remove a key that was never written. It now writes `most-likely-player-session` after successful room entry and restores/validates the session on page load; server-confirmed leave clears that same key.
- Latest CI before the Most Likely persistence fix: runs #305–#308 all succeeded. Run #309 was queued for commit `e22b7e9f72fe9269f2b61e4e0d266305d48bc3a9` at the time of this update.
- Production database remains unchanged. The catalog checks above were read-only; the SQL remains an unexecuted draft.

## Host-end notification handling

- Added authoritative room-end detection to shared-provider polling and the Undercover, Most Likely, Fate Wheel, and Reaction Test custom polling paths.
- When the server reader returns its known room-missing/expired or membership-denied response after host deletion, the client clears the matching local session and returns to the game entry with a host-ended message.
- Transient polling/network failures do not trigger this cleanup path. Reaction Test already retained credentials on transient failures; its poll now separately handles the authoritative room-missing/expired messages.
- Added UI-HOST / UI-NET / UI-RESTORE cases to the test plan. These are test requirements, not claims of completed multi-device tests.
- Most Likely now persists the session credential, fixing its previously ineffective leave cleanup and missing reload recovery.
- Latest CI runs #309 and #310 passed before the host-end polling commits. Runs #311–#314 were in progress at the last check; verify the newest run after the documentation update.

## Host-only player removal

- Added generic `kick_party_game_player(text,text,uuid,uuid)` draft RPC. It locks the room, validates the host membership and target membership in the same room, rejects host/self removal, then deletes only the target player row.
- Added dedicated `reaction_test_kick_player(text,uuid,uuid)` draft RPC. It locks the Reaction Test room, validates host and target, and deletes only a non-host target; this respects the dedicated host-player FK (NO ACTION).
- Added host-only removal controls to the shared-provider lobby and custom Undercover, Most Likely, Fate Wheel, and Reaction Test lobbies.
- Generic player deletion cascades game-private state, Undercover assignment/ready/vote records, while event player references use SET NULL. Reaction Test player deletion cascades that player's event rows.
- Removed players are rejected by the existing authoritative state readers and should return to entry. This behavior is covered by new KICK test cases, but still requires real multi-device verification.
- Corrected room-end error matching and changed Undercover / Most Likely session restoration so transient network failures preserve stored credentials rather than deleting them.
- No production SQL was applied. Both kick RPCs remain draft-only pending isolated database testing.

## Session recovery hardening

- Fixed escaped error-message matchers so authoritative room-missing / membership-denied responses are actually recognized.
- Shared provider, Undercover, Most Likely, and Fate Wheel now preserve stored room credentials when a heartbeat returns false but the authoritative follow-up read fails for a transient reason. Credentials are cleared only when that reader returns a known definitive room/membership error.
- Undercover and Most Likely restore paths likewise preserve stored credentials on transient network failures.

## Shared-room readiness (first rollout slice)

- Added an additive `room_players.is_ready` column with a default of true, so existing and newly joined members start ready after migration.
- Added `set_party_game_player_ready`, validating active room, game slug, membership, and lobby phase while locking the room and the caller's player row.
- Added `get_party_game_readiness` as a separate read RPC so the existing session reader's privacy and phase logic does not need to be replaced.
- Added host-only `reset_party_game_readiness`; a host resetting a game to setup returns all members to ready.
- Shared provider now merges readiness state into the roster, shows per-player status and ready count, and lets each player toggle their own status in setup.
- Start buttons for Broken Telephone, Know Me, Ranking Chaos, and Whodunit ask the host to confirm when any player is unready. Host may proceed after confirmation; cancelling leaves the game untouched.
- The SQL remains draft-only and is not applied to production. Frontend readiness depends on applying the draft migration in an isolated test database before end-to-end verification.

## Readiness integration and pause design audit — 2027-01-01

- Extended readiness UI and synchronized readiness reads to the custom-room game pages: Fate Wheel, Most Likely, Undercover, and Reaction Test. Undercover keeps lobby readiness in a separate `lobby_ready` field so it does not collide with its existing role-confirmation `is_ready` state.
- Latest branch commit `850acb89930afddeb43c6297b5fff09806b79685` passed GitHub Actions build (run #356). Earlier intermediate commits failed due malformed escaped line breaks; those were corrected. Build success is not a database or multiplayer test.
- Read-only Supabase catalog inspection confirmed `rooms`, `room_players`, `game_sessions`, `reaction_test_rooms`, `reaction_test_players`, and `reaction_test_events` structures. No SQL changes were executed.
- Confirmed the shared `get_party_game_session` reader currently returns room status but not pause metadata. `save_party_game_session` already locks the room row, giving a possible serialization point for pause-vs-action races.
- Identified distinct game-specific write RPCs for Undercover, Fate Wheel, and Reaction Test. Therefore pause must be enforced in every write RPC, not just hidden/disabled in the browser. Reaction Test has its own room/player graph and requires dedicated handling.
- Added `docs/SYNCHRONIZED_ROOM_PAUSE_DESIGN.md` defining the server-authoritative pause contract, schema direction, RPC contract, write-side enforcement inventory, read-side UI behavior, race handling, and test gates.
- Pause remains design-only. No migration, RPC, schema change, or production data was modified. Do not deploy a UI-only pause implementation.
