# Game Backlog

This is the source of truth for game selection and implementation status.

## Status definitions

- Proposed: idea recorded, not yet approved for implementation.
- Selected: user has chosen it as the next game.
- In progress: implementation has started.
- Complete: acceptance criteria have been tested.

## Shared platform work

- [ ] Next.js application scaffold
- [ ] Mobile-first home page / game directory
- [ ] Shared room creation and joining flow
- [ ] Player identity and room membership
- [ ] Realtime state synchronization
- [ ] Persistent game state
- [ ] Deployment and production verification

## Game-specific backlog

No first game is marked as selected in this document yet. Add each game with its rules, player count, round flow, edge cases, and acceptance criteria before implementation.

## Voting behavior reference

For games that use voting, the current default is one vote per player per question, self-voting allowed, hidden choices until all players finish, then display counts and percentages. Highest vote wins; ties are shared. Individual games may specify different rules.
