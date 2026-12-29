# Game 01 — 誰最有可能？

## Confirmed rules
- Players create a room and join using a room code.
- Players enter a nickname.
- Questions are selected randomly.
- Each player gets one vote per question.
- Self-voting is allowed.
- Votes remain hidden while voting is in progress.
- Results are revealed after all players have voted.
- Show vote counts and percentages.
- The player with the most votes is the featured result.
- Ties are shared; there is no forced tie-breaker.

## Current implementation milestone
A first interactive UI flow has been added for setup, lobby, voting, and results. The current UI uses local in-browser demo state only. It is not yet a real multiplayer room and must not be described as such.

## Remaining work
1. Provision/connect Supabase project and configure environment variables.
2. Create database schema and row-level security policies for rooms, players, questions, and votes.
3. Implement realtime room membership and synchronized game phases.
4. Enforce one vote per player per question server-side, allow self-voting, and prevent vote disclosure before reveal.
5. Add host controls and robust room lifecycle handling.
6. Test with multiple devices and verify deployment.

## Acceptance tests
- Two or more devices can join the same room using its code.
- Duplicate nicknames are handled.
- Players see synchronized lobby membership.
- Each player can submit exactly one vote per question, including a vote for themselves.
- No player's selection is visible before reveal.
- Results display accurate counts and percentages.
- Ties display all tied players.
