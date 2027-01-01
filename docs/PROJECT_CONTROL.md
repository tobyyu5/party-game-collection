# Project Control

This is the handoff document for continuing work across sessions. Read this file first, then check the latest commits and CHANGELOG.

## Repository
- Repository: `tobyyu5/party-game-collection`
- Default branch: `main`
- Visibility: Public
- GitHub is the source of truth for project files.

## Product requirements
1. Mobile-first responsive web experience.
2. Multiplayer support with synchronized player/game state where the game format requires it.
3. Persist data needed to resume or complete a game.
4. Maintainable architecture and documented decisions.
5. Source code and data model should be portable; avoid unnecessary vendor lock-in.
6. Each game has its own rules and can configure shared platform behavior.

## Unified room standard
- The agreed room journey and acceptance checklist for GAME 01–10 are documented in `docs/UNIFIED_ROOM_STANDARD.md`.
- GAME 11 (Time Bomb Party) is excluded and must remain a standalone legacy app.
- GAME 09 and GAME 10 are still gameplay placeholders; their room shell must not imply that their rules or playability are complete.

## Agreed technology direction
- Next.js
- Vercel
- Supabase
- GitHub

These are the agreed direction, not proof that every game uses every service.

## Game collection
The original game routes and specification documents are maintained in `docs/GAME_BACKLOG.md`. Game 11, Time Bomb Party, is kept isolated as a legacy standalone app at `/games/time-bomb`, preserving its original Firebase-based implementation. Games 01–08 have received implementation work; their tested status and multiplayer scope must be read from their individual specifications. Game 08 now uses the shared room provider and server-synchronized game sessions; cross-device acceptance testing is still pending.

## Voting behavior already discussed
For games that use player voting, the agreed default is:
- Each player gets one vote per question.
- A player may vote for themselves.
- Individual choices remain hidden while voting is in progress.
- Reveal results after everyone has voted.
- Show vote counts and percentages.
- The highest-voted player is the featured result; ties are shared.
- A specific game's documented rules may override these defaults.

## Current milestone sequence
1. [x] Commit and maintain the project control documents.
2. [x] Scaffold the Next.js application.
3. [x] Establish the shared home page and original game entry routes.
4. [x] Integrate the recovered Time Bomb Party legacy app as Game 11.
5. [x] Create individual specification records for the original games.
6. [ ] Complete and acceptance-test game implementations.
7. [ ] Connect or extend Supabase for games that need cross-device realtime state.
8. [ ] Deploy through Vercel and verify the public URL.

## Guardrails
- Do not claim a feature, deployment, database, or integration works until it has been tested.
- Do not overwrite existing user work without inspecting it first.
- Keep changes small and commit them with descriptive messages.
- Update CHANGELOG.md when meaningful project changes are made.
- Record unresolved decisions as unresolved; do not invent user approval.
