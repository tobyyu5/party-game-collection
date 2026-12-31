# Game 08 — 排名大亂鬥

## Product concept

A social ranking party game in which players arrange options or people, compare their opinions, predict another player's preferences, and compete for ranking accuracy.

## Confirmed design decisions

- Three selectable modes: Subjective Ranking, Guess the Ranking, and Competitive Ranking.
- Players may select any combination of modes; each round randomly chooses from the selected modes.
- Five selectable categories: Friends & Daily Life, Love & Relationships, Absurd & Fun, Values & Choices, and Knowledge.
- Questions can rank fixed options or other players.
- The system chooses full ranking, top three, bottom three, or first-and-last.
- **3–12 players** and **3, 5, 8, or 10 rounds**.

## Multiplayer implementation

- Each player joins the same room from their own device.
- The host configures modes, categories, and round count, then starts and advances rounds.
- In Guess the Ranking, the target privately submits the true ranking first; each other player privately submits a guess.
- In Subjective and Competitive Ranking, each player's ranking is stored privately.
- The server refuses to reveal a round until every player has submitted.
- Private submissions are returned to all players only in the result phase; scores and the leaderboard are shared.
- Competitive-mode answer keys stay in the host private state and are not included in public session data until the result phase.

## Modes and scoring

- **Subjective Ranking:** the group consensus ranking is calculated from submitted rankings.
- **Guess the Ranking:** the target's ranking is compared with each guess.
- **Competitive Ranking:** knowledge questions use a stored answer key; other questions use group consensus.
- Exact position earns 3 points, one position away earns 1 point, and a larger difference earns 0.

## Remaining acceptance

- [x] Dedicated GAME 08 route and all three modes.
- [x] Five categories and round-count settings.
- [x] Cross-device room and player turns.
- [x] Per-player private ranking submissions.
- [x] Server-side all-player submission guard before reveal.
- [ ] Complete cross-device play-through on separate devices.
- [ ] Final question-bank fact review and balance pass.
