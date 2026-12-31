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

## Game collection
The original ten game routes and individual specification documents have been scaffolded. Game 11, Time Bomb Party, has been added from the recovered legacy repository `tobyyu5/Time-bomb`. Its original `index2.html` is preserved at `public/time-bomb/index.html` and displayed through `/games/time-bomb`. This keeps the legacy implementation isolated from the Next.js app while making it part of the collection. The legacy app uses Firebase Realtime Database REST/SSE plus BroadcastChannel; this is separate from the planned shared Supabase platform. See `docs/GAME_BACKLOG.md` for current status. Games 02–05 and 07–10 remain placeholders; Game 01 remains a local UI prototype. Game 06 is implemented on the dedicated work branch with host-observation and Supabase phone-sync modes; cross-device acceptance testing is pending.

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
3. [x] Establish the shared home page and ten original game entry routes.
4. [x] Integrate the recovered Time Bomb Party legacy app as Game 11.
5. [x] Create individual specification records for all ten original games.
6. [ ] Confirm rules and detailed interaction flows game by game.
7. [x] Provision the shared Supabase backend and connect public browser configuration.\n8. [x] Add Game 06 isolated multiplayer schema, RPCs and Realtime broadcast flow, including server-validated mode transitions, concurrency locks, explicit deny policies and reconnect response recovery.\n9. [ ] Complete cross-device QA and resolve CI findings.
10. [ ] Merge the verified Game 06 branch and deploy through Vercel; verify the public URL.

## Guardrails
- Do not claim a feature, deployment, database, or integration works until it has been tested.
- Do not overwrite existing user work without inspecting it first.
- Keep changes small and commit them with descriptive messages.
- Update CHANGELOG.md when meaningful project changes are made.
- Record unresolved decisions as unresolved; do not invent user approval.
