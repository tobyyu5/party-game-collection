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

1. Commit and maintain the project control documents.
2. Scaffold the Next.js application.
3. Establish the shared home page and game entry structure.
4. Select and implement games one by one.
5. Connect Supabase when the data model and realtime needs are ready.
6. Deploy through Vercel and verify the public URL.

## Guardrails

- Do not claim a feature, deployment, database, or integration works until it has been tested.
- Do not overwrite existing user work without inspecting it first.
- Keep changes small and commit them with descriptive messages.
- Update CHANGELOG.md when meaningful project changes are made.
- Record unresolved decisions as unresolved; do not invent user approval.
