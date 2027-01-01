# Game Backlog

This is the source of truth for the game collection and implementation status.

## Status definitions
- Proposed: recorded in the collection; detailed rules are not yet confirmed.
- Selected: user has chosen it as the next game.
- In progress: implementation has started.
- Complete: acceptance criteria have been tested.

## Shared platform work
- [x] Next.js application scaffold
- [x] Mobile-first home page / ten-game directory
- [ ] Shared room creation and joining flow across GAME 01–10
- [x] Shared room invitation UI (copy code, copy link, native share, invite-code prefill)
- [ ] Player identity and room membership acceptance across all multiplayer games
- [ ] Realtime state synchronization
- [ ] Persistent game state
- [ ] Deployment and production verification

## Game-specific backlog

| No. | Game | Status | Route | Specification |
|---|---|---|---|---|
| 01 | 誰最有可能？ | In progress | `/games/most-likely` | [GAME_01_MOST_LIKELY.md](GAME_01_MOST_LIKELY.md) |
| 02 | 臥底就在我們之中 | In progress | `/games/undercover` | [GAME_02_UNDERCOVER.md](GAME_02_UNDERCOVER.md) |
| 03 | 命運轉盤 | In progress | `/games/fate-wheel` | [GAME_03_FATE_WHEEL.md](GAME_03_FATE_WHEEL.md) |
| 04 | 崩壞傳聲筒 | In progress | `/games/broken-telephone` | [GAME_04_BROKEN_TELEPHONE.md](GAME_04_BROKEN_TELEPHONE.md) |
| 05 | 你真的認識我嗎？ | In progress | `/games/know-me` | [GAME_05_KNOW_ME.md](GAME_05_KNOW_ME.md) |
| 06 | 反應力大考驗 | In progress | `/games/reaction-test` | [GAME_06_REACTION_TEST.md](GAME_06_REACTION_TEST.md) |
| 07 | 誰是兇手？ | In progress | `/games/whodunit` | [GAME_07_WHODUNIT.md](GAME_07_WHODUNIT.md) |
| 08 | 排名大亂鬥 | In progress | `/games/ranking-chaos` | [GAME_08_RANKING_CHAOS.md](GAME_08_RANKING_CHAOS.md) |
| 09 | 音樂搶答王 | Proposed | `/games/music-quiz` | [GAME_09_MUSIC_QUIZ.md](GAME_09_MUSIC_QUIZ.md) |
| 10 | 秘密任務 | Proposed | `/games/secret-mission` | [GAME_10_SECRET_MISSION.md](GAME_10_SECRET_MISSION.md) |
| 11 | Time Bomb Party | Integrated (legacy standalone app) | `/games/time-bomb` | [GAME_11_TIME_BOMB.md](GAME_11_TIME_BOMB.md) |

## Notes
- Games 01–08 have implementation work beyond their initial route scaffolds; consult each game specification and the current branch before describing their tested status.
- Game 08 now uses the shared room provider and server-synchronized game sessions; cross-device acceptance testing is still pending.
- Game 11 preserves the recovered `index2.html` implementation from `tobyyu5/Time-bomb` as a standalone static app embedded at `/games/time-bomb`. It includes six modes, a large display view, a blind controller view, Web Audio effects, and Firebase Realtime Database REST/SSE synchronization. This is an integration of the legacy implementation, not a rewrite into the shared platform. Production behavior still requires browser/device testing.
- Game 01 has an interactive prototype; verify its current multiplayer integration and database behavior before making claims.
- For voting games, the current default is one vote per player per question, self-voting allowed, hidden choices until all players finish, then display counts and percentages. Highest vote wins; ties are shared. Individual games may specify different rules.
