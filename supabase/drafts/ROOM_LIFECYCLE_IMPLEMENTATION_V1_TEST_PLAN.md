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
