# Cloudflare Migration Architecture — Pre-release Track

Status: design baseline; implementation and acceptance are still required.
Scope: isolated Party Game Collection migration only. TIME BOMB Party remains separate.
Source baseline: `59873e965def2e8db24a5f67e9bb20d380b20e6f` (the snapshot currently referenced by the isolated Cloudflare test workflow).
Working branch: `cloudflare/migration-pre-release`.
Production safety: do not change `main`, the Vercel Production project, or the live Supabase project during this track. Do not deploy a public release or delete/pause Supabase until all gates below pass and the owner explicitly authorizes cutover.

## Target architecture

- **Cloudflare Pages** serves the exported Next.js client. Static routes and game-specific UI remain in the existing app.
- **Cloudflare Workers** exposes a same-origin `/api/*` backend. The browser must not hold database credentials or privileged API tokens.
- **Durable Objects (SQLite-backed)** are the authoritative store for each live room. One object is addressed by the normalized room code. It owns room membership, host identity, game state, per-player private state, event sequencing, presence, expiry, and atomic game transitions.
- **WebSocket** is the primary room update transport. Clients receive room/game snapshots or versioned events; reconnect performs an authenticated snapshot fetch and resumes from the current revision.
- **D1** is optional and reserved for durable content/catalog data (for example, the 214 Undercover word pairs) if embedding a versioned read-only JSON asset is not preferable. It is not the live room-state store.
- No Supabase SDK, URL, key, RPC, Realtime channel, or dependency remains in the final Cloudflare client/backend bundle.

## Why Durable Objects

Room state needs a single serialization point for concurrent host/player actions. A room-scoped Durable Object provides transactional storage and per-room ordering without recreating PostgreSQL row-lock semantics in stateless Worker requests. It also supports WebSocket fan-out and alarms for expiry. A single global object is explicitly avoided.

## Compatibility boundary

During migration, expose a typed RPC compatibility adapter to reduce UI churn:
- Browser calls `gameApi.rpc(name, args)` and receives the existing `{ data, error }` shape.
- Worker validates the function name, argument schema, room/player credentials, game slug, lifecycle, and authority before dispatching to the room object.
- Unknown RPC names fail closed.
- The compatibility adapter is transitional; direct Supabase imports are forbidden after migration.

RPC families to port from the live project:
1. Shared room/session: create/join/get state/get session/save session/private state/heartbeat/leave/start/reveal/vote/deck.
2. Undercover: configure/start/get state/confirm role/complete turn/begin vote/submit vote/vote state/result/next round.
3. Fate Wheel: get state/configure/reset/spin.
4. Reaction Test: create/join/get state/prepare mode/start signal/submit response/finalize signal/finish question.

The implementation must preserve the live RPC contracts and response shapes used by the current UI until each UI caller is migrated and covered by tests. Do not infer missing behavior from table names alone.

## Room and security invariants

- Room codes remain six uppercase alphanumeric characters for the shared room system; Reaction Test's current eight-character codes must remain compatible until its UI is unified.
- Display names are trimmed and limited to 1–20 characters; duplicates within a room are rejected.
- Shared room capacity remains bounded to 2–40. Game-specific UI limits remain authoritative where lower (e.g. Fate Wheel draw mode is capped at 30).
- Every action proves room membership. Player IDs are unguessable bearer credentials and must never be logged.
- Host-only actions validate the room's host identity inside the Durable Object, not in client UI.
- Private state is returned only to its owner until the exact game/phase reveal rule permits otherwise. Whodunit runoff exposes only vote fields; Broken Telephone reveals the prior step only to the player whose turn it is.
- Stale revisions are rejected; state mutation and revision increment are atomic.
- Expired/ended rooms reject all reads and writes. Alarms remove expired room data.
- Explicit leave marks the player disconnected but preserves room membership and the existing host identity, matching the live backend. Host transfer is not automatic; a host can reconnect with their player credential until room expiry. If the host permanently leaves, the room may remain without an active host and must be abandoned after expiry unless a separately approved host-transfer feature is added.
- No client-supplied timestamp, player count, host flag, or phase transition is trusted without server validation.
- API errors are structured and actionable; never swallow the original backend error behind a generic message.

## Game inventory and migration grouping

| Game | Route | Current backend shape | Target |
|---|---|---|---|
| 01 Most Likely | `/games/most-likely` | Shared room RPC + private states/votes/deck | Room DO |
| 02 Undercover | `/games/undercover` | Dedicated room/game RPCs + word-pair table | Room DO + versioned word-pair data |
| 03 Fate Wheel | `/games/fate-wheel` | Dedicated RPCs, shared room tables | Room DO |
| 04 Broken Telephone | `/games/broken-telephone` | Shared session/private states | Room DO |
| 05 Know Me | `/games/know-me` | Shared session/private states | Room DO |
| 06 Reaction Test | `/games/reaction-test` | Dedicated tables/RPCs + Realtime broadcast | Room DO + WebSocket |
| 07 Whodunit | `/games/whodunit` | Shared session/private states + runoff redaction | Room DO |
| 08 Ranking Chaos | `/games/ranking-chaos` | Shared session/private states | Room DO |
| 09 Music Quiz | `/games/music-quiz` | Shared room/lobby only; gameplay specification pending | Preserve room lifecycle; do not invent gameplay |
| 10 Secret Mission | `/games/secret-mission` | Shared room/lobby only; gameplay specification pending | Preserve room lifecycle; do not invent gameplay |
| 11 Time Bomb | `/games/time-bomb` | Static embedded game | Preserve and regression-test |

## Migration sequence

1. Freeze and record the source baseline; retain all game UI and content.
2. Build the Worker/DO contract and tests before replacing any client call.
3. Port shared room lifecycle and privacy rules.
4. Port Undercover, Fate Wheel, and Reaction Test dedicated game rules.
5. Replace Supabase imports and Realtime channels with the compatibility adapter/WebSocket transport.
6. Add local integration tests for room isolation, concurrent actions, reconnect, expiry, host departure, privacy, and every RPC.
7. Run static export, typecheck, lint, and route checks in GitHub Actions without production credentials.
8. Run Cloudflare preview-only deployment and real multi-client acceptance after the owner has confirmed Cloudflare secrets/permissions. This is still pre-release testing, not public release.
9. Cutover requires a separate explicit approval. Only after stable production observation may the old Supabase project be deleted.

## Release gates (all required)

- [x] Supabase browser SDK dependency and browser client module removed from the migration branch; multiplayer UI now uses the Cloudflare API adapter.
- [ ] Verify no Supabase RPC/Realtime requests in browser network traces.
- [x] Static export generates all 11 game route files.
- [ ] Every multiplayer game passes create/join/lobby/start/play/result/replay/leave flows in browser acceptance.
- [ ] Two or more independent browser contexts stay synchronized.
- [x] Unit tests cover room lifecycle, non-member denial, private-state isolation/Whodunit runoff redaction, stale revisions/concurrent writes, host disconnect semantics, WebSocket authentication, Undercover roles/turns/voting, Fate Wheel spin/draw limits, and Reaction Test signal/response/finalization.
- [ ] Cross-room, expired-room, and all game-specific private-state cases are verified.
- [ ] Reconnect and refresh restore the correct player/session state in browser acceptance.
- [x] GitHub Actions passes Next.js static build, all route-file checks, Worker TypeScript check, 13 unit tests, and Wrangler deployment dry-run (no deployment).
- [ ] Cloudflare preview acceptance is complete; no public release has been triggered.
- [ ] Supabase cutover/deletion remains blocked until explicit owner approval.

## Known source-history risk
The pinned migration baseline `59873e965def2e8db24a5f67e9bb20d380b20e6f` is 99 commits ahead of the production `main` branch at `5f9aa6bc4afdad1971fea8d518faf1b4ef30929d`. Those commits contain the shared room/lobby rollout and related multiplayer updates. This migration branch is therefore a forward release candidate, not a direct mirror of the currently deployed Vercel Production commit. A final release PR would include those 99 commits plus the Cloudflare migration; review/reconcile that scope before merging.


The live Supabase migration ledger has applied versions not all represented by same-version SQL files in the current production `main` tree. The Cloudflare port must be based on verified live RPC behavior and the pinned source snapshot, not on blindly replaying incomplete SQL migration history. Capture RPC contracts and regression tests before retiring Supabase.

## Current state

This document records the approved target design. It does not claim that the Worker, Durable Objects, or migration have been implemented. The live Supabase project remains unchanged.
