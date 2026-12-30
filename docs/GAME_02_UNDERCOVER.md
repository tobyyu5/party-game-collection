# Game 02 — 臥底就在我們之中（UNDERCOVER）

## Modes and word decks

- **經典臥底**：玩家輪流用語言描述自己的詞語，不可以直接說出答案。題庫共 200 組繁體中文詞語配對。
- **動作臥底**：玩家不能說話，以肢體動作表演自己的題目。獨立題庫共 14 組，與經典題庫分開。
- **音樂臥底**：外部服務 https://musicimpostor.com/，由第三方製作及營運，非 PARTY GAME CLUB 自製。

The two first-party modes share the multiplayer room, role assignment, reveal, expression, voting, elimination, and result flow. The selected mode determines which private word pair is randomly drawn. Civilians receive word A, undercover players receive word B, and blank players receive no word.

## Action deck (14 pairs)

| # | 題目 A | 題目 B |
|---:|---|---|
| 1 | 打氣筒打氣 | 通馬桶 |
| 2 | 拉弓射箭 | 拉彈弓 |
| 3 | 划船 | 滑雪 |
| 4 | 釣竿收網 | 風箏收線 |
| 5 | 轉開瓶蓋 | 轉開水龍頭 |
| 6 | 搖調酒雪克杯 | 搖骰盅 |
| 7 | 用螺絲起子鎖螺絲 | 用鑰匙開門 |
| 8 | 打羽毛球 | 打網球 |
| 9 | 揮蒼蠅拍 | 揮球拍 |
| 10 | 投籃 | 丟垃圾進垃圾桶 |
| 11 | 剝橘子 | 剝水煮蛋 |
| 12 | 硬舉 | 吊單槓 |
| 13 | 磨抹茶粉 | 用打蛋器打發 |
| 14 | 使用電鑽 | 使用衝鋒槍 |

## Shared setup and round flow

- Room capacity: 4–12 players.
- Host creates a room and selects Classic or Action.
- Host configures civilian, undercover, and blank counts; the total must equal the player count.
- Secret assignments are stored server-side. Each player retrieves only their own role and word.
- Flow: create/join room → choose mode and roles → private reveal → expression turns → vote → tie runoff when needed → elimination / win check → next round or results.
- The host is a player and receives only their own secret.

## Reliability notes

- Keep the existing room, voting, elimination, and result RPC flow unchanged.
- Word pairs are stored in a mode-specific database table; client roles never receive the full deck.
- Cross-device multiplayer acceptance testing is still required after deployment.
