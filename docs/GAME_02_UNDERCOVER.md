# Game 02 — 臥底就在我們之中（UNDERCOVER）

## Confirmed product scope

The game entry contains three choices:

1. **經典臥底** — first-party mode; players describe their secret word without saying it.
2. **動作臥底** — first-party mode; players act out their secret word without speaking, mouthing words, or writing clues.
3. **音樂臥底** — third-party link to https://musicimpostor.com/. Credit: Music Impostor / 職業學生. Clearly disclose that it is made and operated by the third party, not PARTY GAME CLUB. Open the external site rather than reproducing its game.

This implementation milestone covers modes 1 and 2 together. Both use one shared room, role configuration, secret assignment, voting, elimination, and results system. The only mode-specific core difference is the expression phase (spoken description versus silent acting).

## Shared setup and role configuration

- Multiplayer room capacity: 4–12 players.
- Host creates the room and chooses Classic or Action.
- Civilian is required; the host chooses the number of civilians, undercover players, and blank players. Undercover and blank counts are independently configurable, including zero.
- Show a recommended role setup alongside the controls, based on total player count. Recommendations are presets, not restrictions; host edits are allowed.
- The sum of all selected roles must equal the locked player count. Do not start while counts are invalid.
- Lock the roster and role counts when the host starts the game.
- The host is also a player and receives only their own role/word. Host status must not grant access to other players' secrets.

## Recommended role presets

| Players | Civilian | Undercover | Blank |
|---:|---:|---:|---:|
| 4 | 2 | 1 | 1 |
| 5 | 3 | 1 | 1 |
| 6 | 4 | 1 | 1 |
| 7 | 5 | 1 | 1 |
| 8 | 5 | 2 | 1 |
| 9 | 6 | 2 | 1 |
| 10 | 7 | 2 | 1 |
| 11 | 7 | 2 | 2 |
| 12 | 8 | 2 | 2 |

These are starting recommendations only. The host can change the counts.

## Secret assignment

- Civilians share one word.
- Undercover players share a different, related word.
- Blank players receive no word.
- Each player can retrieve only their own role and word. Never send the complete secret-role mapping to the browser and hide it with CSS.
- Secret assignment is generated once per game and remains stable after refresh/reconnect.

## Shared round flow

Room creation → mode and role setup → players join → host locks roster and starts → private role/word reveal → expression phase → vote → reveal elimination → evaluate win conditions → next round or final results.

Provisional implementation now exists for voting and elimination: each active player casts one private vote; a first-round tie triggers a runoff among tied candidates; a second tie causes no elimination. Faction win conditions and the blank-role special rule remain intentionally unset until confirmed.

## Mode-specific expression

### Classic Undercover
- Each active player takes a turn and gives one spoken description of their word.
- The player must not say, spell, or directly reveal the word.
- After all active players have described, proceed to the shared vote phase.

### Action Undercover
- Same roles and word-pair mechanism as Classic.
- Each active player silently acts out their word in their turn.
- No speech, sound hints, lip spelling, writing, or directly tracing letters/numbers.
- After all active players have acted, proceed to the shared vote phase.

## Technical and security requirements

- Reuse PARTY GAME CLUB's existing multiplayer room foundation and the same Supabase project used by the collection.
- Keep game-specific state separate from shared room/player infrastructure.
- Server-side RPCs must validate room membership, host-only configuration/start actions, role-count totals, one-time secret assignment, and each player's access to private role data.
- Poll/realtime state must synchronize all clients; refresh/reconnect must restore the player's own state.
- Keep secrets out of public room state and event payloads.
- Preserve the homepage, Game 01, and the standalone Time Bomb Party project/database.

## Implementation status

- [x] User confirmed three-mode structure and external Music Impostor attribution.
- [x] User confirmed Classic and Action should be implemented together.
- [x] Development branch created from `homepage-refine-v2`.
- [x] Shared room integration for Undercover.
- [x] Host role-count controls and recommended presets.
- [x] Private role/word assignment and recovery (player-ID based RPC access; stronger player authentication still required).
- [x] Classic description phase.
- [x] Action silent-acting phase.
- [x] Shared voting, one runoff on a tie, elimination record, and host-controlled next round.
- [ ] Confirm faction win conditions and blank-role special rule.
- [ ] Strengthen player identity checks; current SECURITY DEFINER RPCs accept client-supplied player IDs and Supabase advisors flag public execution.
- [ ] Multiplayer security and cross-device acceptance tests.
- [ ] Production deployment after verification.
