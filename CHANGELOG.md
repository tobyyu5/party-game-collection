# Changelog

Notable project changes are recorded here.

## 2026-12-31
- Began GAME 08 “排名大亂鬥” on the isolated `feature/game-08-ranking-chaos` branch.
- Replaced the Game 08 placeholder with a playable same-device pass-and-play flow.
- Added three selectable ranking modes, five question categories, fixed-option and player-ranking prompts, four system-selected ranking formats, round scoring, a final leaderboard, and browser save/resume.
- Documented the initial Game 08 rules, implementation scope, and remaining acceptance checks.
- Verified the Game 08 branch with a successful GitHub Actions production build and ESLint run; no Vercel Production deployment was performed.
- No Vercel deployment was performed.

## 2026-12-30
- Added the initial project entry point and control documentation.
- Recorded the agreed Next.js, Vercel, Supabase, and GitHub direction.
- Documented mobile-first, multiplayer, persistence, maintainability, and portability requirements.
- Recorded the agreed default voting behavior.
- Created dedicated route scaffolds and specification documents for Games 02–10.
- Updated the home page to list all ten planned games.
- Expanded the game backlog to track all ten games and distinguish scaffolding from completed gameplay.
- Kept unconfirmed game rules explicitly open rather than inventing mechanics.
- Recovered the original Time Bomb Party source from `tobyyu5/Time-bomb` and integrated its `index2.html` as Game 11 at `/games/time-bomb`, preserving the existing standalone implementation and Firebase-based sync.
- Updated Game 04 “崩壞傳聲筒” with a three-mode selector: drawing telephone, whisper telephone, and mixed mode. Recorded high-level flows while keeping detailed mechanics explicitly unconfirmed.
