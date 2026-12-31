# Game 08 — 排名大亂鬥

## Product concept

A social ranking party game in which players arrange a set of options or people, compare their opinions, predict another player's preferences, and compete for ranking accuracy.

## Confirmed design decisions

- Three selectable modes: Subjective Ranking, Guess the Ranking, and Competitive Ranking.
- Players may select any combination of modes. Selecting multiple modes creates a mixed game in which each round randomly chooses one of the selected modes.
- Five selectable categories: Friends & Daily Life, Love & Relationships, Absurd & Fun, Values & Choices, and Knowledge.
- Questions can rank fixed options or other players.
- The system chooses the ranking format for each round: full ranking, top three, bottom three, or first-and-last.
- The game supports 3–12 players and 3, 5, 8, or 10 rounds.
- The first implementation is pass-and-play on one shared device. Each player receives a private turn and hands the device to the next player. It does not claim cross-device realtime multiplayer.

## Modes

### 1. Subjective Ranking

Every player independently ranks the same question. After all submissions, the game reveals the group's average/consensus order. Players earn points based on how close their ranking is to the consensus.

### 2. Guess the Ranking

The game selects one player as the target. The target privately ranks the options first. Every other player then predicts the target's order without seeing the target's answer. The target's true ranking is revealed after all guesses. Exact position earns 3 points; one position away earns 1 point; other positions earn 0.

### 3. Competitive Ranking

Players independently rank a fixed-option question. Knowledge questions use a stored answer key; other categories use the group's consensus order as the benchmark. Players earn points for accurate placements.

## Ranking formats and scoring

The system randomly chooses one format per round:
- Full ranking: score all positions.
- Top three: score the first three positions.
- Bottom three: score the final three positions.
- First and last: score only the first and final positions.

For each scored item, an exact position earns 3 points, a one-position difference earns 1 point, and any larger difference earns 0 points. Final standings are sorted by total points.

## Question bank

The initial bank includes fixed-option and player-ranking prompts across all five categories. Questions are selected randomly from the categories and modes selected at setup. Competitive mode currently uses fixed-option questions only.

## Player flow

1. Enter 3–12 unique player names.
2. Select one or more modes, one or more categories, and a round count.
3. Start the game. The system randomly chooses a question, mode, and ranking format each round.
4. Players take private turns on the shared device. In Guess the Ranking, the target player ranks first, followed by the other players guessing.
5. Reveal the ranking and round points.
6. Continue until the final leaderboard and champion are shown.
7. The game state is saved in browser local storage and can be resumed after a refresh on the same device.

## Technical notes and limitations

- Implemented as a client-side Next.js game route.
- Uses browser local storage for same-device save/resume.
- No database migration or Supabase RPC is required for the current pass-and-play implementation.
- No cross-device synchronization, room code, host permissions, or server-authoritative scoring is implemented in this version.
- The knowledge answer key is intentionally limited to questions whose ordering is sufficiently stable for a party-game quiz; the question bank should be reviewed and expanded before release.

## Acceptance checklist

- [x] Dedicated GAME 08 route uses an interactive game instead of the placeholder.
- [x] Three modes can be selected independently or combined.
- [x] Five categories can be selected independently.
- [x] Fixed-option and player-ranking question types are supported.
- [x] Ranking formats are selected by the system.
- [x] Player setup, round progression, scoring, results, and final leaderboard are implemented.
- [x] Same-device state persistence and resume prompt are implemented.
- [x] TypeScript, lint, and production build checks (GitHub Actions run passed on 2026-12-31).
- [ ] Mobile layout and complete play-through acceptance testing.
- [ ] Final question-bank fact review and balance pass.
