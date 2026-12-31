# Game 04 — 崩壞傳聲筒

## Confirmed gameplay

The game has three modes and one shared prompt pool. All modes begin with a text prompt and finish with a written description. No generated images are used.

1. **畫畫接力**
   - Flow: 文字描述 → 畫圖 → 畫圖 → …… → 文字描述
   - The first player rephrases the original prompt in text.
   - Every middle player draws only from the immediately preceding contribution.
   - The final player writes a description based only on the previous drawing.

2. **圖文交替**
   - Flow: 文字描述 → 畫圖 → 文字描述 → 畫圖 → …… → 文字描述
   - Text and drawing alternate, with a written description as the final step.
   - This mode currently requires an odd number of players so the final step is text.

3. **動作接力**
   - Flow: 文字描述 → 比手畫腳 → 比手畫腳 → …… → 文字描述
   - The first player rephrases the original prompt in text.
   - The middle players perform and reinterpret the previous player's gestures without speaking.
   - The final player writes a description based on the final performance.

## Shared prompt pool

- 100 **簡單** prompts: familiar real-world objects and things, chosen to be recognizable without being overly trivial.
- 100 **地獄** prompts: one subject + one action, with a few descriptive or situational modifiers. Avoid stacking multiple actions or story beats.
- Both difficulty levels are shared by all three modes.
- A prompt is randomly selected from the chosen difficulty at the start of each round.

## Current implementation

- Local pass-and-play flow on one device, with a handoff screen between players.
- 3–12 player name setup.
- Mode and difficulty selection.
- Drawing canvas for drawing steps.
- Text input for description steps.
- Charades handoff steps for in-person gesture play.
- Final reveal timeline showing the original prompt and all recorded text/drawing steps.
- The charades performances are physical and are not recorded as media; the app records the turn marker only.

## Design boundaries / not yet implemented

- This version is local pass-and-play; online rooms and cross-device synchronization are not included.
- No timer, scoring, winner, or automatic round count has been added.
- The app does not capture video or audio for charades.
- For **圖文交替**, the player count must be odd (3, 5, 7, 9, or 11) to keep the final step as text.

## Acceptance checks

- [x] Exactly 100 easy prompts and 100 hell prompts are included.
- [x] All three modes share the same prompt pool.
- [x] Each mode starts with text and ends with text.
- [x] The drawing mode can submit a drawing and pass it to the next player.
- [x] The final reveal shows the chain in order.
- [ ] Run production build and fix any type or lint errors.
- [ ] Test a complete round on mobile.
- [ ] Test each mode with multiple player counts.
