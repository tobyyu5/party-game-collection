# Party Game Collection

A mobile-first collection of party games designed for friends gathered in person, with synchronized multiplayer rooms where the game format requires them.

## Product principles

- Traditional Chinese first, with English as a secondary language.
- Mobile-first controls and responsive layouts.
- Multiplayer rooms with authoritative server-side state.
- Keep game-specific rules separate from shared room infrastructure.
- Preserve the standalone TIME BOMB Party implementation as a separate legacy game.
- Keep the code portable and avoid unnecessary vendor lock-in.

## Technology direction

- Next.js 15 / React 19 for the web application.
- Cloudflare Pages for the target static frontend.
- Cloudflare Workers + SQLite-backed Durable Objects for multiplayer room APIs and state.
- WebSocket for live room updates.
- D1 only for persistent content/catalogue data if needed.
- GitHub as the source of truth.

The current live site still uses Vercel and Supabase while the isolated Cloudflare migration is in progress. Do not infer that the Cloudflare migration is deployed or release-ready from a passing build.

## Project status

Game specifications and the project handoff are tracked in `docs/GAME_BACKLOG.md` and `docs/PROJECT_CONTROL.md`. The migration status, safety boundaries and release gates are in `docs/CLOUDFLARE_MIGRATION_ARCHITECTURE.md`.

## Development

Install dependencies with `npm install`, then run `npm run dev`. Use `npm run build` and `npm run lint` for the app checks. Worker code and tests live in `cloudflare/worker` and use that package's own scripts.
