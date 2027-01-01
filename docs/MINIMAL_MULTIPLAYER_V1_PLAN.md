# Minimal Multiplayer V1 — implementation plan

Updated: 2027-01-01

## Non-negotiable product and cost goals

Party Game Collection is a personal party-game website for the owner and friends. It is not a commercial service.

- Target recurring platform spend: **US$0 / NT$0**.
- Do not upgrade Supabase to Pro or Vercel to Pro for this project.
- Do not create paid Supabase branches, paid compute, paid add-ons, or paid hosting.
- A one-time expense is only possible after explicit user approval; it is not part of this plan.
- Use the existing free tiers where possible and accept their documented limitations, including possible Supabase Free project pausing after inactivity.
- Never change production database or production deployment during preparation.

## Minimum user experience

1. A host creates a room and gets a short code.
2. Friends enter the code and a nickname to join from their own devices.
3. All participants see the same current prompt / round state.
4. Each player can submit the action required by the game (vote, answer, draw, response, etc.).
5. The host or game rules advance the round and everyone sees the result.

The following are deliberately out of scope unless a game rule absolutely needs them:
- Visible online/offline status and presence roster indicators.
- Ready/unready toggles and all-ready gating.
- Host kick-player tools.
- Host pause/resume.
- Complex reconnect and settlement orchestration.
- Separate per-game room implementations when a shared pattern already fits.

A game's actual rules, hidden information boundaries, turn-taking, voting, and synchronized results are NOT optional extras.

## Architecture target

- GitHub: source code and CI.
- Cloudflare Pages: preferred free frontend hosting candidate, only after Next.js compatibility is verified.
- Supabase Free: shared room state and database, subject to Free plan limits and inactivity pause.
- Vercel: leave current Production deployment untouched while the Cloudflare test is evaluated. No paid upgrade.

## Existing code inventory from main

11 game routes were checked:

| Implementation | Games | Minimum path |
|---|---|---|
| Shared room provider | Broken Telephone, Know Me, Ranking Chaos, Whodunit | Keep create/join, shared session read/write, private state, and game-specific game flow. |
| Custom room RPCs | Most Likely, Undercover, Fate Wheel | Keep the game-specific room, vote/role/spin and state RPCs. |
| Dedicated room RPCs | Reaction Test | Keep synchronized signal, response, scoring, and result flow. |
| Placeholder/local-only | Music Quiz, Secret Mission, Time Bomb | Not yet multiplayer-ready; implement only after the shared room flow is proven. |

## Production database read-only findings

A read-only inventory of project `uphzzljxxoljlhurkqgt` found:
- Shared tables `rooms`, `room_players`, `game_sessions`, `game_events`, `game_private_states`.
- Dedicated Undercover and Reaction Test tables.
- The project currently has no active room rows in the inspected tables.
- The applied schema includes both `create_party_room(text,text)` and `create_party_room(text,text,integer)` overloads; the latter enforces a 2–40 player capacity. The `join_party_room` function enforces the room capacity.
- The deployed cleanup function currently deletes a room if it expires, if the host has not been seen for 10 minutes, or if no player has been seen for 10 minutes. The shared frontend heartbeat is therefore not just a visual online indicator; it keeps an active room from being treated as abandoned. Do not remove it without changing and testing cleanup behavior.
- Applied migration ledger contains versions not present in the GitHub main `supabase/migrations` directory, including:
  - `20261230160122_expand_fate_wheel_modes_and_restart`
  - `20270101040758_fix_shared_room_presence`
  - `20270101041737_cleanup_inactive_party_rooms_after_ten_minutes`
- The applied ledger also contains earlier room-access/capacity migration names whose matching SQL files are absent from main.
- Do not recreate missing migration SQL from assumptions. Recover exact source from a known repository branch or audit function definitions first.
- This drift is a blocker for a clean reproducible database setup, not a reason to alter production.

## Test and delivery rules

- This branch is based on main and is separate from production.
- Do not deploy to Vercel or Cloudflare as part of this preparation.
- Do not apply SQL to production.
- Do not create paid infrastructure.
- Before a free test database is available, continue only with static source review, code simplification, local/CI build and lint, and migration-source reconciliation.
- To verify real multiplayer, a separate free Supabase project (not a paid branch) must be provisioned and loaded with the exact, complete migration history. Do not use the production database for test writes.
- A build passing is not proof of multiplayer success. Final multiplayer acceptance needs two independent browser/device sessions:
  1. host creates a room;
  2. guest joins with the code;
  3. both see the same prompt/round;
  4. game-specific action syncs;
  5. both see the result;
  6. refresh / brief disconnect does not corrupt the round.

## Acceptance status

- Source inventory: completed for all 11 game routes.
- Existing baseline `main` already avoids the extra readiness, kick, and synchronized-pause layer added on the separate `feature/unified-room-lifecycle-v1` branch. The clean branch intentionally starts from `main` rather than inheriting those 69 commits.
- GitHub Actions build and lint passed on the baseline/docs commits (#367–#370) and on the three heartbeat code commits (#371–#373).
- Clean implementation branch: created from main.
- Application code simplified: kept the existing minimal shared room baseline from main; did not carry over the separate branch's readiness, kick, or synchronized-pause additions.
- Added the small 15-second room-liveness heartbeat to Undercover, Most Likely, and Fate Wheel. This is required by the deployed 10-minute room cleanup behavior and is not a visible online-presence feature. Reaction Test already refreshes presence through its state RPC; shared-provider games already had the heartbeat.
- Database migration history reconciled: not yet.
- Free test database: blocked by the account's current two active Free projects (Party Game Collection and the separate TIME BOMB Party project). Supabase Free allows two active projects per owner/admin across organizations; do not pause or alter either existing project just to free a slot.
- Two-device multiplayer tests: not yet run.
- Production deployment: untouched.

## Minimal multiplayer acceptance matrix

| Game | Required two-device check | Keep only these game-specific mechanics |
|---|---|---|
| Broken Telephone | Host creates, guest joins, prompt/turn advances on both devices | Player-specific current turn and previous-step privacy |
| Know Me | Host configures a round, all players answer, both see the same progress/results | Private answers and group reveal |
| Ranking Chaos | Shared round starts, rankings/votes submit, both see result | Vote/ranking state and round result |
| Whodunit | Shared case starts, player actions/votes sync, both see resolution | Private clues/roles and runoff logic |
| Most Likely | Guest joins, host selects deck, everyone votes, both see tally/result | Deck selection and vote tally |
| Undercover | Guest joins, each player sees only their own role, voting and reveal sync | Hidden roles/words, vote state, faction win conditions |
| Fate Wheel | Host configures/spins, guest sees same wheel result | Shared wheel items and spin result |
| Reaction Test | Host starts signal, guest receives same signal, response and score sync | Server-timed signal, response validation, scores |

The three placeholder routes (Music Quiz, Secret Mission, Time Bomb) are not part of the first minimal multiplayer acceptance gate. They can be added later by reusing the proven room foundation.

## Free project capacity check

The Supabase organization is confirmed on the Free plan and currently has two active projects:
- Party Game Collection (uphzzljxxoljlhurkqgt)
- TIME BOMB Party (umdlwfjfhngsnodltyjg)

Supabase Free permits two active projects per owner/admin across organizations. The account is already at that limit. Do not pause, delete, or transfer either existing project to make room for a test project. Do not create a paid branch.

This means a fully isolated third Supabase test project is not currently available at $0 without changing the account's existing project allocation. Runtime multiplayer testing must wait until a safe zero-cost test backend path is selected. Production writes are not an acceptable substitute without the user's explicit approval.