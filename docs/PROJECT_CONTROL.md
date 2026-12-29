# Project Control

This is the handoff document for continuing work across sessions. Read this file first, then check the latest commits and CHANGELOG.

## Repository
- Repository: `tobyyu5/party-game-collection`
- Default branch: `main`
- Visibility: Public
- GitHub is the source of truth for project files.

## Product requirements
1. Mobile-first responsive web experience.
2. Multiplayer support with synchronized player/game state.
3. Persist data needed to resume or complete a game.
4. Maintainable architecture and documented decisions.
5. Source code and data model should be portable; avoid unnecessary vendor lock-in.
6. Each game has its own rules and can configure shared platform behavior.

## Agreed technology direction
- Next.js
- Vercel
- Supabase
- GitHub

These are the agreed direction, not proof that services have already been provisioned or connected.

## Ten-game collection
All ten game routes and individual specification documents have been scaffolded. See `docs/GAME_BACKLOG.md` for current status and links. Games 02–10 have placeholder entry pages only; their mechanics remain unconfirmed and must be discussed with the user before implementation. Game 01 has a local UI prototype only, not real multiplayer.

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
3. [x] Establish the shared home page and ten game entry routes.
4. [x] Create individual specification records for all ten games.
5. [ ] Confirm rules and detailed interaction flows game by game.
6. [ ] Connect Supabase when the data model and realtime needs are ready.
7. [ ] Deploy through Vercel and verify the public URL.

## Guardrails
- Do not claim a feature, deployment, database, or integration works until it has been tested.
- Do not overwrite existing user work without inspecting it first.
- Keep changes small and commit them with descriptive messages.
- Update CHANGELOG.md when meaningful project changes are made.
- Record unresolved decisions as unresolved; do not invent user approval.
