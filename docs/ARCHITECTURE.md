# Architecture

## Current production boundary

- **Application:** Next.js 15 / React 19.
- **Current live hosting:** Vercel Production.
- **Current live multiplayer backend:** Supabase project retained for rollback until Cloudflare cutover is explicitly approved.
- **Source control:** GitHub.
- **Migration branch:** `cloudflare/migration-pre-release`; this is isolated from `main` and must not be treated as a production release.

## Target Cloudflare architecture

- **Cloudflare Pages:** static export of the Next.js client.
- **Cloudflare Workers:** server-side `/api/rpc` entry point and request validation.
- **Durable Objects (SQLite-backed):** one authoritative object per room; serializes state transitions, stores player membership/private state, enforces host and member permissions, handles room expiry and broadcasts updates.
- **WebSocket:** room event transport, with authenticated snapshot/reconnect and periodic RPC refresh as recovery.
- **D1:** optional catalogue store for persistent content only. Live room state remains in room-scoped Durable Objects.
- **TIME BOMB Party:** remains a separate legacy game and is not merged into the Party Game Collection backend.

## Room and game model

A room-scoped Durable Object owns:
- Room code, game slug, host, capacity, lifecycle and expiry.
- Player identities, names, join order and presence timestamps.
- Public session phase, round, revision and state.
- Per-player private state and game-specific records.
- Game-specific transitions for Most Likely, Undercover, Fate Wheel, shared-session games, and Reaction Test.

The browser uses `lib/game-api/client.ts` for JSON RPC and WebSocket channel calls. The adapter preserves the existing `{ data, error }` response shape while the backend is ported. New code must not import Supabase.

## Multiplayer games

| Game | Route | Target backend |
|---|---|---|
| 01 Most Likely | `/games/most-likely` | Room Durable Object |
| 02 Undercover | `/games/undercover` | Room Durable Object + versioned word-pair catalogue |
| 03 Fate Wheel | `/games/fate-wheel` | Room Durable Object |
| 04 Broken Telephone | `/games/broken-telephone` | Room Durable Object |
| 05 Know Me | `/games/know-me` | Room Durable Object |
| 06 Reaction Test | `/games/reaction-test` | Room Durable Object + WebSocket |
| 07 Whodunit | `/games/whodunit` | Room Durable Object |
| 08 Ranking Chaos | `/games/ranking-chaos` | Room Durable Object |
| 09 Music Quiz | `/games/music-quiz` | Shared room/lobby shell only; gameplay specification pending |
| 10 Secret Mission | `/games/secret-mission` | Shared room/lobby shell only; gameplay specification pending |
| 11 Time Bomb | `/games/time-bomb` | Preserve standalone embedded implementation |

## Security and integrity requirements

- Every read/write validates room membership and expiry inside the Durable Object.
- Host-only actions validate the stored host identity server-side.
- Player IDs are unguessable credentials; never log them.
- Private state is returned only to its owner until each game's documented reveal phase.
- Whodunit runoff must reveal only vote fields; Broken Telephone must redact the prior step except for the current player.
- State transitions are serialized per room; stale revisions are rejected.
- Explicit leave marks the player disconnected but preserves the room and host identity, matching the live backend. Host transfer is not automatic; reconnection uses the original player credential until room expiry.
- API input, room capacity, game phase, vote eligibility, and action sequence are validated server-side.
- Secrets stay in Cloudflare/GitHub secret storage and never enter browser bundles or committed source.

## Migration status (not release-ready)

- [x] Isolated source branch created from the exact snapshot used by the Cloudflare test workflow.
- [x] Target architecture documented.
- [x] Initial Durable Object and shared-room RPC foundation added.
- [x] First-pass Undercover, Fate Wheel and Reaction Test handlers added.
- [x] Client adapter added; Most Likely, Undercover, Fate Wheel, Reaction Test and shared-room provider migrated to it.
- [ ] Complete remaining shared-session RPC behavior and edge-case parity.
- [ ] Type-check and automated test all Worker/game handlers.
- [ ] Verify all 11 routes and game-specific UI flows.
- [ ] Test concurrent actions, private-state isolation, reconnect, host departure and room expiry.
- [ ] Deploy Worker and Pages to an isolated Cloudflare preview only after credentials/permissions are confirmed.
- [ ] Complete independent multi-client browser acceptance.
- [ ] Remove historical Supabase code/config only after a verified cutover and explicit owner approval.

## Release policy

No change to Vercel Production, no merge to the production branch, no public Cloudflare release, and no Supabase pause/deletion is authorized by this migration work. Stop at the pre-release acceptance gate and request explicit approval before cutover.
