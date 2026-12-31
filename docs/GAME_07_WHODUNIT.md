# Game 07 — 誰是兇手？

## Current prototype gameplay

The existing route currently implements a social deduction case:

- Player count: **4–10**.
- One killer, one detective, one witness, and the remaining players as suspects.
- Each player privately views their own role and profile.
- The room progresses through briefing, clues, witness statement, detective question, discussion, secret vote, optional runoff, and result.
- The killer receives the case truth and motive privately; the detective receives a private investigation hint; the witness receives a private witness statement.
- Only the witness can publish the witness statement. Only the detective can draw the special question.
- Votes remain private until the result; during runoff, only vote fields are returned. Roles and case truth are revealed at the final result.

The current route mechanics are carried forward as an implementation prototype; final rule wording and balance remain subject to user acceptance.

## Multiplayer implementation

- Cross-device room creation and joining.
- Host controls case setup and phase progression.
- Role/profile/case secrets are stored per player and returned only to the intended player before the result.
- Vote and runoff completion are checked server-side before revealing the result.
- Session revisions prevent stale simultaneous writes.

## Status

- [x] Dedicated gameplay route.
- [x] Cross-device room and player list.
- [x] Private roles and role-specific information.
- [x] Secret voting, runoff, and result reveal.
- [ ] User confirmation of the prototype rules and case balance.
- [ ] Complete cross-device play-through on separate devices.
