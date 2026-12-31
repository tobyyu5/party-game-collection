# Game 06 — 反應力大考驗

## Game concept
全員同時參賽，共三種模式、每模式十題。前五題為單次訊號，後五題為即時連續反應；玩家每看到一個訊號就立即反應，不需要記憶整串。失誤累積計分，不淘汰玩家。

## Modes
### 01 眼明手快
- 紅色＝拍手；藍色＝舉手；綠色＝蹲下；黃色＝摸頭；灰色＝保持不動。
- 題目 01–05 單一訊號；06–10 連續訊號（2、3、4、5、6 個）。

### 02 指令陷阱
- 正向指令照文字執行。
- 否定指令採固定替代動作：不要拍手＝舉手；不要舉手＝蹲下；不要蹲下＝摸頭；不要摸頭＝拍手。
- 不要動＝保持不動。
- 題目 01–02 先熟悉正向指令；03–05 加入部分否定指令；06–10 加入完整否定指令池。
- 背景顏色會變化作為干擾，判斷以文字為準。

### 03 極限混亂
- 紅色＋圓形＝拍手；紅色＋三角形＝舉手。
- 藍色＋圓形＝蹲下；藍色＋三角形＝摸頭。
- 灰色＋任意圖案＝保持不動。
- 未列出的顏色／圖案組合＝保持不動。
- 題目 03 起加入綠色、黃色干擾組合；題目 06 起加入正方形與星形圖案，未列出的組合均不得反應。

## Challenge progression
- 01–05: one signal per challenge.
- 06–10: immediate response to each signal in a chain; players do not memorize and replay the sequence.
- Signal count for 01–10: 1, 1, 1, 1, 1, 2, 3, 4, 5, 6.
- Early chain questions use predictable timing; later questions add bounded random intervals.
- The host advances between completed challenges. Signals within a challenge play automatically.
- A 3-2-1 countdown starts each challenge.

## Scoring
- Correct response: 0 errors.
- Incorrect response, missed required response, or reacting to a no-action signal: +1 error.
- Every signal in a chain is scored independently.
- No elimination. Fewer cumulative errors ranks higher.
- Host-observation mode records each player's errors manually after each challenge. The browser does not claim to detect physical movements.
- Phone-sync mode records each player's first button response per signal; the server validates the expected action and records missed responses at signal finalization.

## Music and sound
- Three distinct musical moods: light/playful, tense/faster, high-pressure/fast.
- Tempo increases with challenge number within each mode.
- Synthesized browser audio provides mode-specific musical motifs and short countdown/signal cues. Music volume is reduced during review screens.
- Sound can be muted without changing scoring.
- These are generated tones, not mastered production tracks; original background music assets and final mixing remain a follow-up.

## Play modes
1. Host-observation mode: players act together in person; host records each player's errors after every challenge.
2. Phone-sync mode: each player opens the same game on their own phone, creates or joins an 8-character room code, and responds using four on-screen action buttons. Supabase Realtime broadcasts each signal; response feedback is returned privately to the responding player, and the host receives cumulative scores at question boundaries. The host controls challenge progression.

## Multiplayer architecture and security
- Dedicated tables: `reaction_test_rooms`, `reaction_test_players`, and `reaction_test_events`.
- RPCs create/join rooms, retrieve member-scoped state, start signals, submit one response per player/signal, finalize missed responses, serialize scoring/room transitions, and prepare the next mode.
- The database stores the expected action; the broadcast payload omits it. The server validates responses and calculates reaction time from the server-side signal timestamp to server receipt.
- Room tables have RLS enabled, explicit deny policies for anon/authenticated, and no direct anon/authenticated table grants. Public RPC functions validate the 8-character room code and random player UUID token. The room code and player token should be treated as private join credentials.
- Broadcast topics are public and named `reaction:<room-code>`; anyone who knows the room code can subscribe. Do not share room codes publicly. This is suitable for casual party play, not sensitive data or high-stakes competition.
- The client stores the current room/player token in localStorage to restore the session after a refresh, including an active signal, an already-submitted response, a question review, or a mode-result intermission. Transient RPC/network failures no longer erase these credentials; the client retains the session and retries authoritative state refresh.
- The mode transition to the next rules screen is also a host-validated RPC; players do not rely on an unverified client broadcast to change modes.
- Signal finalization is guarded by the database deadline and a server-side finalized timestamp. The database rejects early or duplicate finalization, starting the next signal before the previous one is finalized, skipping signal indices, ending a question before its final required signal, skipping questions/modes, ending the game before mode 03 question 10, and player responses outside an active, unfinalized signal (including null/invalid actions), and null player tokens cannot pass any host-only RPC authorization check. The repeatable rollback-only regression script is [supabase/tests/reaction_test_progression.sql](../supabase/tests/reaction_test_progression.sql); it exercises the full 30-question / 75-signal progression, plus rejection paths, missed-response scoring, and both no-action response outcomes. It was executed successfully against the linked Supabase project.
- Reaction time includes network transit to the database; it is an automatic comparative measure, not a laboratory-grade reflex measurement.

## Current implementation
- [x] Dedicated route and responsive host-observation UI.
- [x] Three modes and 30-challenge progression.
- [x] Single and chained signal presentation, with increasing difficulty and timing variation.
- [x] Manual host scoring and cumulative leaderboard.
- [x] Mode-specific synthesized background audio and mute control.
- [x] Supabase multiplayer schema and RPC migrations applied, including concurrency locking and host-validated mode transitions. All 15 Game 06 migration filenames now match the exact versions recorded by the linked Supabase project.
- [x] Room creation/join, lobby, Realtime signal delivery, response recording, missed-response scoring, response recovery, per-mode results and final ranking UI implemented.
- [x] Server-side deadline guard, mandatory finalization sequencing, and exact 30-question / 75-signal progression enforced by database RPCs.
- [x] Transient disconnect recovery preserves the room/player session credentials and retries state refresh.
- [x] Branch-specific Vercel preview environment variables configured.
- [x] Automated GitHub Actions lint/typecheck/build workflow added.
- [ ] Complete cross-device browser acceptance testing (see [Preview Acceptance Checklist](./GAME_06_PREVIEW_ACCEPTANCE.md)).
- [x] CI run #43 passed lint, TypeScript, and production build on the earlier implementation commit. A later run was cancelled during production build after lint and TypeScript passed; CI status for the current branch head has not been confirmed. Verify a complete latest-head run before release. Supabase advisor warnings are documented and assessed (public anon RPC execution is intentional for guest play and each RPC validates room/player credentials).
- [ ] Production deployment and public URL verification (intentionally not started).

## Deployment status
Implementation is on branch `game-06/reaction-test-complete`. It has not been merged into `main` as part of this work. Do not describe the phone-sync mode as production-verified until cross-device testing succeeds.
