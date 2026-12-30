# Game 04 — 崩壞傳聲筒

## Purpose
訊息在傳遞過程中會變成什麼模樣？玩家透過不同表達方式接力，觀察原始訊息如何逐步變形。

## Confirmed information
- This game is part of the agreed initial collection of ten party games.
- The game includes three selectable modes in one game entry:
  1. **畫圖傳聲筒** — drawing and text-guessing alternate as the message is passed.
  2. **口耳相傳** — players whisper a message from one person to the next.
  3. **混合崩壞版** — drawing, text description, and guessing alternate.
- The player should choose one of the three modes for a game.
- A dedicated route and a first mode-selection interface have been created.

## Rules and flow
**Status: Partially defined; detailed rules still require user confirmation.**

The high-level mode concepts are recorded, but do not finalize:
- minimum / maximum player count;
- player order and whether the order is randomized;
- whether a player can see earlier steps or only the immediately preceding contribution;
- drawing canvas tools, undo, and time limits;
- whisper privacy / passing method for remote players;
- exact mixed-mode step sequence;
- round count, scoring, winner, or reveal rules;
- host controls, room recovery, and replay behavior.

## Experience and screens
- Entry / mode selection: all three modes are available under this game.
- Lobby / player list: to be designed after multiplayer rules are confirmed.
- Main gameplay: mode-specific interaction.
- Reveal: compare the original prompt with each step in the message chain (subject to confirmation).
- Replay / return to game collection.

## Technical requirements to assess
- Realtime multiplayer and private per-player prompts.
- Persisting each chain step so players can resume after refresh or reconnect.
- Drawing canvas storage and access control.
- Turn ownership, server-side validation, and timer behavior.
- Host / moderator role and room lifecycle.

## Current implementation status
- [x] Dedicated route scaffold created.
- [x] Three modes represented in the mode-selection interface.
- [x] High-level flow descriptions added for each mode.
- [ ] Detailed rules confirmed.
- [ ] Multiplayer lobby and room state.
- [ ] Drawing canvas and message passing.
- [ ] Turn sequencing, timer, and reveal.
- [ ] Persistence and reconnect handling.
- [ ] Cross-device and acceptance testing.

## Open decisions
All detailed gameplay mechanics listed above remain open until discussed and confirmed with the user.
