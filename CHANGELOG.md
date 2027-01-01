# Changelog

Notable project changes are recorded here.

## 2027-01-01
- Added the shared room-flow standard for GAME 01–10; GAME 11 Time Bomb Party remains a standalone legacy integration and is excluded.
- Added reusable room entry, room invitation, and room player-list components, and applied them across the first ten game routes.
- Added visible room code and invitation URL, one-tap copy actions, native share with clipboard fallback, and invite-code prefill on the matching game route.
- Made incoming invite links take priority over saved sessions, then clear the consumed query after a successful join so normal reconnect/resume continues to work.
- Added host setup synchronization and read-only lobby summaries for games with configurable modes or settings.
- GAME 09 and GAME 10 now use the shared room lobby shell only; gameplay rules remain unconfirmed and no start action is exposed.
- Added docs/UNIFIED_ROOM_STANDARD.md as the reusable room-flow specification for future games.
- No Supabase schema or RLS changes were made. Production deployment and cross-device manual acceptance remain pending.

## 2026-12-31
- Began GAME 08 “排名大亂鬥” on the isolated `feature/game-08-ranking-chaos` branch.
- Replaced the Game 08 placeholder with a playable same-device pass-and-play flow.
- Added three selectable ranking modes, five question categories, fixed-option and player-ranking prompts, four system-selected ranking formats, round scoring, a final leaderboard, and browser save/resume.
- Documented the initial Game 08 rules, implementation scope, and remaining acceptance checks.
- Verified the Game 08 branch with a successful GitHub Actions production build and ESLint run; no Vercel Production deployment was performed.
- No Vercel deployment was performed.

## 2026-12-30
- Added the initial project entry point and control documentation.
- Recorded the agreed Next.js, Vercel, Supabase, and GitHub direction.
- Documented mobile-first, multiplayer, persistence, maintainability, and portability requirements.
- Recorded the agreed default voting behavior.
- Created dedicated route scaffolds and specification documents for Games 02–10.
- Updated the home page to list all ten planned games.
- Expanded the game backlog to track all ten games and distinguish scaffolding from completed gameplay.
- Kept unconfirmed game rules explicitly open rather than inventing mechanics.
- Recovered the original Time Bomb Party source from `tobyyu5/Time-bomb` and integrated its `index2.html` as Game 11 at `/games/time-bomb`, preserving the existing standalone implementation and Firebase-based sync.
- Updated Game 04 “崩壞傳聲筒” with a three-mode selector: drawing telephone, whisper telephone, and mixed mode. Recorded high-level flows while keeping detailed mechanics explicitly unconfirmed.


## 2027-01-01 — Cloudflare migration foundation

- Added isolated `cloudflare/migration-pre-release` branch based on the pinned Cloudflare test source snapshot.
- Documented the Cloudflare Pages + Workers + Durable Objects + WebSocket target architecture and release gates.
- Added a first-pass room Durable Object, shared-room/Undercover/Fate Wheel/Reaction Test RPC handlers, and the live Undercover word-pair catalogue.
- Added a Cloudflare API client adapter and migrated the shared room provider plus the four multiplayer game clients away from the Supabase SDK.
- Removed the Supabase browser client module and package dependency from the migration branch. The live Supabase project remains untouched for rollback.
- Kept Fate Wheel draw mode capped at 30 participants.
- This is a development milestone only; backend parity, CI, full tests and Cloudflare preview acceptance remain incomplete.


## 2027-01-01 — Cloudflare pre-release validation milestone

- GitHub Actions passed the Next.js static build and generated all 11 game route files.
- Cloudflare Worker TypeScript check passed; 13 unit tests passed across 3 test files.
- Wrangler `deploy --dry-run` passed (Worker bundle 79.68 KiB / 16.07 KiB gzip); no Cloudflare deployment was made.
- Added serialized Durable Object mutation/persistence queue, authenticated WebSocket handshake (player ID sent in first auth frame, not URL), allowed-origin checks, and reconnect backoff in the client adapter.
- Added cryptographic randomness for Undercover assignments, round order and Fate Wheel spins; retained 30-person / 10-team draw constraints.
- Production Vercel remains on `main` at the previously verified commit; migration branch preview builds are now ignored by Vercel to avoid consuming preview build quota.
- Still pre-release: browser network inspection, real Cloudflare preview deployment, and multi-device acceptance are not complete. Supabase remains active and unchanged.
