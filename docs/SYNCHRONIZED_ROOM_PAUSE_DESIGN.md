# Synchronized room pause/resume — technical design

Status: design and compatibility audit only. No schema, RPC, or production data changes have been made.

## Product contract

- Only the room host can pause or resume.
- Pause is room-wide and server-authoritative; every connected client must show the paused state.
- While paused, non-host players cannot submit game actions or advance the game.
- The host may resume; resume returns clients to the exact pre-pause game phase and state.
- A pause is not a game phase, round reset, settlement, or room end. It must not increment the game-session revision or clear private player state.
- A room ending or expiring while paused still follows the normal authoritative room-end handling.

## Schema direction

Use additive room-level fields on `public.rooms`:
- `is_paused boolean NOT NULL DEFAULT false`
- `paused_at timestamptz NULL`
- Optionally `paused_by uuid NULL` only if useful for audit; host identity is already validated against `room_players`.

Do not overload `rooms.status` or `game_sessions.phase`: those currently describe room lifecycle and game-specific phases. The existing session reader already returns a room JSON object, so it can add pause metadata without changing the meaning of phase.

## RPC contract

Add a single generic `set_party_game_pause_state(p_room_code text, p_game_slug text, p_player_id uuid, p_is_paused boolean)` RPC.

Within one transaction:
1. Lock the matching `rooms` row using normalized room code and game slug.
2. Validate expiry and that `p_player_id` is a current member and host (`room_players.is_host`).
3. Permit pause only while the room is actively playing; reject lobby, finished, expired, or ended rooms.
4. Set `is_paused` and `paused_at` consistently; return the authoritative pause state.
5. Idempotent same-state requests should return success without emitting duplicate transitions.

The room row lock serializes host pause/resume against session writes and other room lifecycle operations. The implementation must establish a consistent lock order (room first, then player/session) to avoid deadlocks.

## Mandatory write-side enforcement

A UI overlay alone is not sufficient. Every RPC that mutates game state must check `rooms.is_paused = false` after acquiring the room lock, before mutating anything. The audit found these public write RPC families in the current project catalog:

- Shared provider: `save_party_game_session`, `set_party_game_private_states`, `start_party_game`.
- Undercover: `configure_undercover_room`, `start_undercover_game`, `undercover_confirm_role`, `undercover_complete_turn`, `undercover_begin_vote`, `undercover_submit_vote`, `undercover_start_next_round`.
- Fate Wheel: `configure_fate_wheel_room`, `reset_fate_wheel_room`, `spin_fate_wheel`.
- Most Likely: `set_most_likely_deck` plus any vote/answer RPCs found in the page's actual calls.
- Reaction Test is a dedicated room family and needs a separate pause state and host-only pause RPC, or an explicit common room abstraction. Its write RPCs include `reaction_test_prepare_mode`, `reaction_test_start_signal`, `reaction_test_submit_response`, `reaction_test_finalize_signal`, and `reaction_test_finish_question`.

The pause migration must not be considered complete until the full frontend RPC call-site inventory and SQL function definitions are checked. Read-only state and heartbeat RPCs remain available while paused so clients can learn the paused state and reconnect. Leave/kick/host-end must remain available so a paused room can still be exited or terminated.

## Read-side and client behavior

- Extend `get_party_game_session` room JSON with `is_paused` and `paused_at`.
- Extend custom room state readers (Undercover, Fate Wheel, Most Likely) with the same pause fields.
- Extend `reaction_test_get_state` independently.
- Polling clients render a prominent “房主已暫停遊戲” state and disable all game action controls for non-hosts and host alike; only host sees/enables “繼續遊戲”.
- The client must also handle a pause transition arriving while an action is in flight. The server-side write guard is authoritative and returns a stable paused error; the UI refreshes state and presents the paused notice.
- On resume, clients re-render the current authoritative game state. Do not locally reconstruct or replay missed actions.

## Race and failure cases

- Pause racing a game action: whichever transaction locks the room first wins. If pause wins, action is rejected. If action wins, it completes before pause takes effect.
- Two pause/resume requests: row lock serializes; final state matches the last accepted host request.
- Non-host pause/resume: denied server-side even if a client calls RPC manually.
- Non-member, wrong game slug, expired room: denied.
- Host leaves while paused: existing host-end flow deletes/ends the room; all clients clear the local session.
- Transient network error: do not assume pause or resume succeeded; retain room credentials, refresh authoritative state, show retry notice.
- Player reconnects during pause: state reader returns paused flag; player remains unable to act until host resumes.
- A paused room must not be kept alive indefinitely solely because pause is active; existing room expiry and presence cleanup rules continue to apply.

## Test gates

- Host pause is visible on every client within one polling interval.
- Every game-specific write RPC is rejected while paused, including direct RPC calls bypassing the UI.
- Non-host pause and resume are rejected.
- Host resume restores the same phase, round, timer/state, private roles/answers, and player roster.
- Pause during each major game phase is tested.
- Pause/resume racing with a submitted answer, vote, spin, or reaction is deterministic.
- Reconnect during pause and host departure during pause behave correctly.
- At least two independent devices/browsers are required for end-to-end confirmation.

## Current architectural finding

The shared session reader exposes `rooms.status` and game phase but currently has no pause field. The shared write RPC locks the room row, which provides a suitable serialization point. The custom games use separate write RPCs and Reaction Test has its own room/player tables; therefore implementing only the shared provider would create inconsistent behavior. This design intentionally blocks a partial “UI-only” pause feature.

## Frontend RPC call-site inventory

The branch's four custom-room pages were scanned for direct Supabase RPC calls. The write paths that need server-side pause guards include:

| Game family | Frontend write RPCs to guard |
|---|---|
| Undercover | `configure_undercover_room`, `start_undercover_game`, `undercover_submit_vote`, `undercover_begin_vote`, `undercover_start_next_round` |
| Fate Wheel | `configure_fate_wheel_room`, `reset_fate_wheel_room`, `spin_fate_wheel` |
| Most Likely | `set_most_likely_deck`, `submit_party_vote` |
| Reaction Test | `reaction_test_start_signal`, `reaction_test_submit_response`, `reaction_test_prepare_mode`, `reaction_test_finalize_signal`, `reaction_test_finish_question` |

Read/presence/readiness/lifecycle calls are intentionally not blocked: `get_undercover_room_state`, `get_fate_wheel_room_state`, `get_party_room_state`, `reaction_test_get_state`, `touch_party_game_player`, readiness readers/writers as appropriate, `leave_party_game_room`, `reaction_test_leave_room`, and kick RPCs. Their exact authorization and whether readiness mutation is allowed during pause must be specified per operation before implementation.

The shared provider pages use `save_party_game_session` and `set_party_game_private_states` for game mutations; both require a paused-room guard. Start/reset RPCs must also reject while paused, except the explicit resume RPC.

This inventory is based on direct frontend call sites. Before writing the migration, compare it against the complete database function catalog and inspect each function body to find indirect or legacy mutation paths.

## SQL function-body findings from read-only inspection

The current live definitions reveal a race-control gap that must be addressed in the migration:

- `submit_party_vote` reads the room without `FOR UPDATE`, then locks only `game_sessions`. A pause RPC that locks the room cannot serialize reliably against this vote until the vote function is updated to lock the room first.
- `undercover_submit_vote` reads the room without `FOR UPDATE`, then locks the session. It must adopt the same room-first lock order.
- Several Undercover host/game transitions validate host and room status but do not consistently lock the room row before mutating session state.
- Reaction Test write functions generally lock `reaction_test_rooms` with `FOR UPDATE`, which is a useful serialization point for a dedicated pause field/RPC. Every dedicated write function still needs an explicit paused-state check.
- Fate Wheel functions generally lock the generic room row, but currently do not check a pause flag.
- Shared `save_party_game_session` already locks the generic room row before the session; `set_party_game_private_states` and `start_party_game` must be checked and brought into the same room-first ordering.

Consequently, adding a pause column and pause RPC alone would not guarantee the promised race behavior. The migration must update all mutation functions so every operation acquires the same room-row lock first, checks pause state, and only then locks/updates game-specific rows. This is a required correctness gate, not optional optimization.

## Verified live database function audit (read-only)

The live public function catalog was inspected through read-only SQL on 2027-01-01. No database writes were performed.

### Confirmed missing room-first lock and pause guard

The following generic room-family write functions currently do not acquire a `rooms` row lock and have no pause guard:

- `start_party_game(text,uuid)`
- `submit_party_vote(text,uuid,uuid)`
- `set_most_likely_deck(text,uuid,text)`
- `configure_undercover_room(text,uuid,text,integer,integer,integer)`
- `start_undercover_game(text,uuid)`
- `undercover_confirm_role(text,uuid)`
- `undercover_begin_vote(text,uuid)` (locks session only)
- `undercover_complete_turn(text,uuid)` (locks session only)
- `undercover_start_next_round(text,uuid)` (locks session only)
- `undercover_submit_vote(text,uuid,uuid)` (locks session only)

These must be rewritten to lock and validate the generic room row first, then lock session/player rows in a consistent order, then check pause state before mutation.

### Existing room-first locking, but still no pause guard

- Shared: `save_party_game_session`, `set_party_game_private_states`
- Fate Wheel: `configure_fate_wheel_room`, `reset_fate_wheel_room`, `spin_fate_wheel`
- Reaction Test: `reaction_test_prepare_mode`, `reaction_test_start_signal`, `reaction_test_submit_response`, `reaction_test_finalize_signal`, `reaction_test_finish_question`

The Fate Wheel and shared functions lock `public.rooms`; Reaction Test functions lock `public.reaction_test_rooms`. Add the pause guard after the room lock and after membership/host validation, before any state mutation. The Reaction Test family needs its own `is_paused` field and dedicated host-authorized pause RPC unless it is migrated to a shared room abstraction.

### Read-side gap

The shared `get_party_game_session` return payload does not currently include pause metadata in its room object. The custom readers `get_undercover_room_state`, `get_fate_wheel_room_state`, and `get_party_room_state` must expose the generic room pause fields. `reaction_test_get_state` must expose the dedicated Reaction Test pause field.

### Migration completeness requirements

1. Include exact current function signatures and preserve all existing validation, response shapes, grants, and side effects.
2. Add room pause columns and host-only pause RPC(s).
3. Rewrite every write RPC listed above with room-first lock ordering and pause rejection.
4. Add paused metadata to all state readers.
5. Ensure lifecycle operations (leave, kick, cleanup, host end) remain usable while paused.
6. Check all additional write functions in the full catalog and all frontend RPC call sites, including any dynamic RPC invocation not found by literal search.
7. Validate function grants and SECURITY DEFINER search_path settings; do not broaden execute access.
8. Prepare rollback SQL and test direct RPC bypass attempts.
9. Do not execute this migration against the production project. The next execution stage requires an isolated database branch; stop and obtain explicit cost approval before creating one.

This audit corrects the earlier preliminary list: `submit_party_vote` is the actual Most Likely vote RPC, and several Undercover functions that appeared to lock a row only lock the session, not the room.

## Security and grant preservation findings

The read-only ACL/configuration inspection shows all affected functions are SECURITY DEFINER, but their execute grants and search_path settings are not uniform:

- Most shared, Fate Wheel, and Reaction Test functions explicitly grant execute to anon (and sometimes authenticated) while revoking or not granting PUBLIC.
- Several Undercover functions show the default PUBLIC execute ACL (`=X/postgres`) in addition to anon/authenticated.
- `reset_fate_wheel_room` also shows default ACL and uses `search_path=public`; other functions generally pin an empty search_path and schema-qualify references.
- The migration must preserve or intentionally tighten grants with explicit review; do not blindly copy grants across game families.
- For any rewritten SECURITY DEFINER function, preserve the current safe search_path discipline (prefer empty search_path plus schema-qualified object references). Any function that depends on unqualified objects needs a complete body review before changing search_path.
- No ACL or function configuration was modified during this inspection.

This is a security-sensitive migration: the isolated test must verify direct RPC authorization as anon/authenticated, non-host denial, non-member denial, and paused-state denial. A successful browser test alone is not sufficient.
