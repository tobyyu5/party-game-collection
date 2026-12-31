# Game 04 — 崩壞傳聲筒

## Confirmed gameplay

The game has three modes and one shared prompt pool. All modes begin with a text prompt and finish with a written description. No generated images are used.

1. **畫畫接力** — 文字描述 → 畫圖 → 畫圖 → …… → 文字描述。
2. **圖文交替** — 文字描述 → 畫圖 → 文字描述 → 畫圖 → …… → 文字描述。This mode requires an odd number of players.
3. **動作接力** — 文字描述 → 比手畫腳 → 比手畫腳 → …… → 文字描述。Physical performances are not recorded as media.

## Shared prompt pool

- 100 **簡單** prompts: familiar real-world objects and things.
- 100 **地獄** prompts: one subject + one action, with a few descriptive or situational modifiers.
- Both difficulty levels are shared by all three modes.

## Current implementation

- Cross-device room creation and joining; **4–8 players**.
- The host selects mode and difficulty, then starts the round.
- The original prompt is private to the first player.
- Each player sees only the immediately preceding contribution on their own turn.
- Each turn is saved as that player's private state; the previous contribution is only returned to the current player.
- The final reveal shows the original prompt and the complete text/drawing chain.
- Drawing canvas for drawing steps; text input for description steps.
- No timer, scoring, winner, or automatic round count.

## Acceptance

- [x] Exactly 100 easy prompts and 100 hell prompts are included.
- [x] All three modes share the same prompt pool.
- [x] Each mode starts and ends with text.
- [x] Cross-device room, player list, and turn progression are implemented.
- [x] Previous-step and original-prompt privacy are enforced by the shared session RPC.
- [x] Final reveal waits for all player submissions.
- [ ] Complete cross-device play-through on separate devices.
- [ ] Mobile drawing usability acceptance.
