# Game 06 — 反應力大考驗

## Game concept
全員同時參賽的反應力遊戲。共三種模式、每模式十題，從單次訊號逐步進入連續訊號。失誤累積計分，不淘汰玩家。

## Modes
### 01 眼明手快
- 紅色＝拍手；藍色＝舉手；綠色＝蹲下；黃色＝摸頭；灰色＝保持不動。
- 題目 01–05 單一訊號；06–10 連續訊號（2、3、4、5、6 個）。

### 02 指令陷阱
- 正向指令照文字執行。
- 否定指令使用固定替代動作：不要拍手＝舉手；不要舉手＝蹲下；不要蹲下＝摸頭；不要摸頭＝拍手。
- 不要動＝保持不動。
- 判斷以文字為準，不以背景色為準。

### 03 極限混亂
- 紅色＋圓形＝拍手；紅色＋三角形＝舉手。
- 藍色＋圓形＝蹲下；藍色＋三角形＝摸頭。
- 灰色＋任意圖案＝保持不動。

## Challenge progression
- 01–05: one signal per challenge.
- 06–10: immediate response to each signal in a chain; players do not memorize and replay the sequence.
- Signal count for 01–10: 1, 1, 1, 1, 1, 2, 3, 4, 5, 6.
- Early chain questions use predictable timing; later questions add bounded random intervals.
- The host advances between completed challenges. Signals within a challenge play automatically.
- The game provides a 3-2-1 countdown before each challenge.

## Scoring
- Correct response: 0 errors.
- Incorrect response, missed required response, or reacting to a no-action signal: +1 error.
- Every signal in a chain is scored independently.
- No elimination. Fewer cumulative errors ranks higher.
- Host-observation mode records each player's errors manually after each challenge. The browser does not claim to detect physical movements.

## Music and sound
- Three different musical moods: light/playful, tense/faster, high-pressure/fast.
- Tempo should build as the challenge number increases within each mode.
- Short signal and countdown cues should not obscure subsequent signals; correctness feedback is recorded by the host in observation mode.
- Sound can be muted without changing scoring.
- The current first implementation uses synthesized browser audio: short countdown/signal cues plus a mode-specific musical motif whose tempo increases as challenge numbers advance. It is generated in-browser rather than using mastered audio tracks; production music assets and final mixing remain a follow-up.

## Play modes
1. Host-observation mode: available as the first playable implementation. Players act together in person; host records errors.
2. Phone-sync mode: planned. Requires a provisioned realtime backend (Supabase), room/player synchronization, authoritative event timing, and cross-device testing. Do not represent it as active until those services are configured and tested.

## Current implementation
- [x] Dedicated game route and responsive host-observation UI.
- [x] Three mode rule screens and 30-challenge progression.
- [x] Single and chained signal presentation.
- [x] Host-entered per-player error recording and cumulative leaderboard.
- [x] Countdown, short synthesized signal tones, and mode-specific synthesized background motif with mute control.
- [ ] Full original background music tracks and mix/mastering.
- [ ] Supabase room creation, player join, realtime synchronized signals.
- [ ] Automatic phone-mode reaction measurement and server-authoritative scoring.
- [ ] Browser/device acceptance testing and Vercel deployment verification.

## Important implementation note
The first release intentionally does not pretend that local browser state can synchronize multiple phones. The phone-sync mode is not available until realtime infrastructure is configured. The host-observation game is usable without a backend.
