# Changelog

Notable project changes are recorded here.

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

## 2026-12-31
- Started Game 06, Reaction Test, with a playable host-observation implementation.
- Added three mode rule sets, 30-challenge progression, chained signals, manual error scoring, cumulative rankings, countdown, and synthesized cue sounds.
- Documented phone-sync mode as pending Supabase realtime setup; it is not represented as operational.
- Added a low-volume synthesized background motif that changes character by mode and increases tempo across challenge numbers.
- Updated the Game 06 collection card to identify the host-observation prototype.

## 2026-12-31 — Game 06 multiplayer implementation
- Added a dedicated Supabase schema and validated RPCs for Reaction Test rooms, players, signal events, scoring and question progression.
- Added a phone-sync UI with room codes, player lobby, Realtime signal delivery, response buttons, per-mode results and final ranking.
- Added branch-specific Vercel preview environment variables and a GitHub Actions lint/typecheck/build workflow.
- Full browser/cross-device acceptance testing and production deployment remain pending.
- Added database row locks to serialize room joins, player responses, missed-response finalization, and question progression.
- Added a host-validated mode transition so refreshed phones can recover at mode-result and rules intermissions.
- Fixed the repository's ESLint flat-config compatibility and retained a CI workflow for lint, type-check and production build.
- Added explicit deny RLS policies to the three Game 06 tables and removed an unused room-finish RPC.
- Added response-state recovery so a player refreshing mid-signal does not accidentally submit twice.
- Added correct/incorrect audio feedback for phone-sync responses.
