# Game 05 — 你真的認識我嗎？

## Current prototype gameplay

The existing route implements three modes:

1. **默契猜猜樂** — the selected player chooses one of the supplied options; other players privately guess the choice.
2. **誰最懂我** — the selected player writes a free-form answer; other players privately write their guesses.
3. **真心大考驗** — the selected player writes a statement and marks it true or false; other players guess.

- Player count: **3–8**.
- The room host selects the mode and starts each round.
- The selected player answers first. Other players submit guesses in turn.
- The answer and guesses are stored as per-player private state and are revealed only after every player has submitted.
- The current prototype awards a point for a correct guess in the choice and true/false modes; free-form answers are revealed for group comparison.

## Multiplayer implementation

- Cross-device room creation and joining.
- Shared player list, target selection, turn progression, round reveal, and leaderboard.
- Server-side completion guard prevents early reveal.
- Player-private answers and guesses are not returned to other players before reveal.

## Status

- [x] Dedicated route and current three-mode gameplay.
- [x] Cross-device room and player identity.
- [x] Private answer/guess storage and reveal gate.
- [x] Round progression and leaderboard state.
- [ ] Final user confirmation of the prototype's scoring/rule details.
- [ ] Complete cross-device play-through on separate devices.
