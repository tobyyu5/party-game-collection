# Product Vision

## Purpose

Create a collection of social party games that friends can open on their phones and play together, without requiring a native app installation.

## Experience goals

- Joining a game should be quick and understandable.
- Interfaces should work well on small screens.
- Host and player roles should be clear.
- Game progress should stay synchronized for everyone in a room.
- Results should be presented clearly and at the right moment.
- Games should be independently understandable and maintainable.

## Platform principles

- A shared shell provides navigation, room entry, player identity, and common status.
- Individual games own their rules, phases, and scoring logic.
- Reusable components should not force identical rules onto every game.
- Persistent and realtime behavior should be designed explicitly for each feature.

## Voting defaults

Where a game uses the shared voting pattern: one vote per player per question; self-voting is allowed; choices are hidden until all players finish; then show counts and percentages; ties remain ties.

## Non-goals

- Do not assume every game needs the same mechanics.
- Do not treat a prototype or local-only demo as a completed multiplayer product.
- Do not promise literal permanent uptime from any hosting provider. Preserve portability through source control, documented infrastructure, and exportable data.
