# Unified room lifecycle v1 — isolated verification plan

Status: implementation draft; not applied to any database.

## Scope

This plan validates the proposed SQL in `ROOM_LIFECYCLE_IMPLEMENTATION_V1.sql` and the subsequent frontend integration. It does not authorize a production migration.

## Preconditions before execution

- Use an isolated Supabase branch or disposable project, never the production project.
- Reconcile the branch schema against the live project, especially the three migration-ledger entries whose source SQL is missing from GitHub main.
- Recheck FK delete actions for generic rooms and Reaction Test.
- Capture exact EXECUTE grants for the current generic leave/cleanup functions and all Reaction Test functions.
- Confirm the expected caller role for `reaction_test_leave_room(text,uuid)`; the draft grants anon only, matching the currently observed Reaction Test create/join RPC exposure.
- Keep the existing function signatures and verify no client version depends on host-stale cleanup behavior.

## SQL behavior matrix

| ID | Setup | Action | Expected result |
|---|---|---|---|
| GL-01 | Generic room, host and one guest both recently active | Host calls leave | Room root deleted; room code no longer resolves; dependent player/session/game rows cascade |
| GL-02 | Generic room with host and two guests | One guest calls leave | Only that guest becomes disconnected; room and other players remain |
| GL-03 | Generic room; host heartbeat older than 10 minutes, guest heartbeat recent | Run cleanup | Room remains |
| GL-04 | Generic room; every player's heartbeat older than 10 minutes | Run cleanup | Room deleted |
| GL-05 | Generic room past expires_at | Host or guest calls leave | Returns false; no mutation |
| GL-06 | Generic room, caller UUID not in room | Call leave | Returns false; no mutation |
| GL-07 | Generic room; concurrent guest leave and host leave | Run concurrently | Room ends once; no orphan player/session rows or unhandled FK error |
| RT-01 | Reaction Test room with host and guest | Host calls dedicated leave | Room root deleted; room code invalid; dependent players/events cascade |
| RT-02 | Reaction Test room with host and two guests | One guest calls dedicated leave | Only guest and that guest's events deleted |
| RT-03 | Reaction Test room; caller UUID not in room | Call dedicated leave | Returns false; no mutation |
| RT-04 | Reaction Test room past expires_at | Call dedicated leave | Returns false; no mutation |
| RT-05 | Host leaves while event rows exist | Call dedicated leave | Deleting room root succeeds; no attempt to delete host player first |
| RT-06 | Two concurrent leave requests for same room | Run concurrently | One succeeds; subsequent request returns false without corrupting state |

## Frontend integration tests (after SQL is deployed to isolated branch)

- Shared Provider: guest leave calls generic RPC and clears local storage only after server returns true.
- Shared Provider: host leave calls generic RPC, receives success, clears local state, and other clients receive room-not-found/ended state.
- Undercover, Most Likely, Fate Wheel: custom room pages use the same generic lifecycle contract; no local-only exit path remains.
- Reaction Test: exit uses dedicated RPC; host deletion respects its separate FK graph.
- Network error: keep local session credentials and show retryable error; do not falsely claim successful leave.
- Rejoin: a guest who left cannot keep mutating the room with the stale local session.
- Browser refresh: host/guest state restoration does not resurrect a deleted room.
- Regression: create/join signatures, room code format, game slug routing and existing game RPC behavior remain unchanged.

## Current known blockers / follow-up

1. The SQL draft changes generic cleanup behavior intentionally; test GL-03/GL-04 before considering rollout.
2. The current Reaction Test client only clears local state. It must be wired to the new dedicated RPC in a coordinated frontend change; until then, do not deploy the SQL alone as a complete UX fix.
3. Generic host leave should use the existing generic leave RPC signature so current clients can be upgraded without changing its parameters.
4. The migration is not ready for production: syntax, grants, FK behavior, concurrency and full source build must all be verified in isolation.

## Host-ended notification and recovery checks

- UI-HOST-01: For each shared-provider game (Broken Telephone, Know Me, Ranking Chaos, Whodunit), host leaves while guests are in lobby; guests receive the authoritative room-not-found response, clear the matching local session, and return to game entry with the host-ended message.
- UI-HOST-02: Repeat UI-HOST-01 for Undercover, Fate Wheel, and Most Likely custom room pages.
- UI-HOST-03: Repeat UI-HOST-01 for Reaction Test's dedicated room RPC.
- UI-NET-01: Simulate a transient network interruption while a room still exists; every client keeps its stored room credential and stays recoverable.
- UI-NET-02: Restore network after UI-NET-01; polling reconnects and refreshes the room roster/state without forcing a new room.
- UI-RESTORE-01: Reload each custom room page with a valid stored session; it restores membership and state.
- UI-RESTORE-02: Reload during a transient network failure; preserve stored credentials and retry instead of silently deleting the session.
- UI-RESTORE-03: Reload after host termination or room expiry; only the authoritative room-not-found/expired response clears the stored credential.
- UI-GUEST-01: A guest leaves; remaining players see the roster/presence change and the room remains usable.
- UI-HOST-04: Host leaves while a guest is in active gameplay or settlement; guest is returned to entry and must not continue using stale room state.

These UI checks still require a real browser session and at least two independent player sessions. CI build/lint does not satisfy them.

## Host-only kick / player removal checks

- KICK-01: Host removes a non-host player from a generic shared-provider room; the target is deleted from the roster and their private state is cascaded.
- KICK-02: Host removes a non-host player from Undercover; assignment, ready, and vote rows for that player are cascaded, and other players remain in the room.
- KICK-03: Host removes a non-host player from Most Likely; remaining room state and other players remain intact.
- KICK-04: Host removes a non-host player from Fate Wheel; target loses membership and the room remains active.
- KICK-05: Reaction Test host removes a guest; only the guest player and their event rows are deleted. The host row must not be deleted because the room's host-player FK is NO ACTION.
- KICK-06: Non-host attempts generic or Reaction Test kick; RPC returns false and no rows change.
- KICK-07: A player attempts to remove the host or self; RPC returns false.
- KICK-08: A player ID from another room is supplied; RPC returns false and no cross-room deletion occurs.
- KICK-09: Expired room kick attempt returns false.
- KICK-10: Concurrent host kick and guest leave serialize safely on the room row.
- KICK-11: Kicked client receives authoritative membership-denied state and returns to entry; a transient network error must not clear its stored credentials.
- KICK-12: Kicked player's rejoin attempt follows normal room status/capacity rules and cannot reuse the deleted player ID.

The SQL functions in this document are drafts only and have not been applied to the production database.

## Shared-room readiness checks

- READY-01: New room host defaults to ready.
- READY-02: Newly joined player defaults to ready.
- READY-03: Each player can toggle only their own ready state while the room is in lobby.
- READY-04: Non-member, expired-room, or non-lobby toggle is rejected.
- READY-05: All clients receive the same readiness roster through the readiness reader.
- READY-06: Host start with everyone ready proceeds without an extra warning.
- READY-07: Host start with one or more unready players displays the exact unready count and requires confirmation.
- READY-08: Cancelling the warning leaves the room in lobby and does not mutate game session.
- READY-09: Host may confirm and start even while some players are unready.
- READY-10: Returning to setup for a new round resets all room members to ready.
- READY-11: A player removed from the room cannot toggle readiness or reappear in the readiness roster.
- READY-12: Concurrent readiness toggles for different players do not overwrite each other's state.
- READY-13: Existing room rows receive the default ready value when the additive column migration is applied.
