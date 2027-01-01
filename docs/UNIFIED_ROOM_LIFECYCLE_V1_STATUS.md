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
