# Project Control

This is the handoff document for continuing work across sessions. Read this file first, then check the latest commits and CHANGELOG.

## Repository
- Repository: `tobyyu5/party-game-collection`
- Default branch: `main`
- GitHub is the source of truth for project files.
- Active migration branch: `cloudflare/migration-pre-release` (isolated; not production).

## Product requirements
1. Mobile-first responsive experience, Traditional Chinese first.
2. Multiplayer support with synchronized player/game state where the format requires it.
3. Persist state needed to resume or complete a game.
4. Keep game-specific rules separate from shared room infrastructure.
5. Preserve portability and avoid unnecessary vendor lock-in.
6. Do not claim a feature or deployment works until it has been tested.

## Unified room standard
- GAME 01–08 use multiplayer room state where documented.
- GAME 09 and GAME 10 remain local/client-side until their gameplay scope is confirmed.
- GAME 11 (Time Bomb) remains a standalone embedded implementation; do not merge it with the separate TIME BOMB Party project.

## Technology direction
- **Current live production:** Vercel + Supabase. Keep unchanged for rollback until explicit cutover approval.
- **Target:** Cloudflare Pages + Workers + SQLite-backed Durable Objects + WebSocket; D1 only for content/catalogue data if needed.
- **GitHub:** source of truth and isolated pre-release migration branch.
- Do not delete or pause the live Supabase project until the Cloudflare release gates pass and the owner explicitly authorizes deletion.

## Voting behavior already discussed
For games that use player voting, the agreed default is:
- Each player gets one vote per question unless the game's rules explicitly permit a change.
- Individual choices remain hidden while voting is in progress.
- Reveal results only when the documented completion conditions are met.
- Show vote counts and percentages where the game's specification requires them.
- Game-specific rules override platform defaults.

## Current milestone sequence
1. [x] Maintain project control and game specification documents.
2. [x] Build the original game collection and standalone Game 11 integration.
3. [x] Create isolated Cloudflare migration branch from the pinned source snapshot.
4. [x] Document target Cloudflare architecture and release gates.
5. [x] Add initial Worker/DO room foundation and port first-pass handlers for shared room, Undercover, Fate Wheel and Reaction Test.
6. [x] Replace Supabase browser SDK calls in the migrated client pages with the Cloudflare API adapter.
7. [ ] Complete remaining backend behavior parity and browser-level tests.
8. [x] Static export, 11 route-file checks, Worker typecheck, 13 unit tests, and Wrangler dry-run pass in GitHub Actions.
9. [ ] Deploy only to an isolated Cloudflare preview and run multi-client acceptance.
10. [ ] Stop at pre-release gate; request explicit approval before production cutover or Supabase deletion.

## Guardrails
- Do not modify the production `main` branch or Vercel Production during migration.
- Do not trigger public release or merge the Cloudflare test PR if it triggers deployment.
- Do not overwrite existing user work without inspecting it first.
- Keep changes isolated and commit them with descriptive messages.
- Update CHANGELOG and QA log when meaningful changes are made.
- Record unresolved behavior as unresolved; do not invent user approval.
