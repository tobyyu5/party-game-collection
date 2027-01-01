# Cloudflare Worker

This Worker is the isolated backend for the Party Game Collection migration track.

## Local commands

From this directory:

- `npm install`
- `npm run dev` — local Wrangler development server.
- `npm run typecheck` — TypeScript check.
- `npm test` — unit and room/game RPC tests.
- `npm run dryRun` — compile the Worker without deploying.
- `npm run deploy` — deploys the Worker; do not run this as part of routine validation.

## Bindings

- `ROOMS`: SQLite-backed Durable Object namespace. Each room code maps to one object.
- `APP_ORIGIN`: exact Pages origin permitted by CORS. Preview Pages origins are restricted to names containing `party-game-collection`.
- `ALLOWED_ORIGINS`: optional comma-separated additional origins for local/preview use.

## WebSocket authentication

The browser upgrades to `/api/rooms/:roomCode/ws`, then sends a one-time JSON auth frame containing its player ID. Credentials are not placed in the URL. The Durable Object validates room membership before sending the authenticated snapshot. Client WebSocket messages cannot mutate state; all writes use validated RPCs.

## Safety

- Never put Cloudflare API tokens or privileged credentials in source files or browser variables.
- Do not deploy from this branch to a public production environment.
- The current live Supabase project is retained for rollback until explicit cutover approval.
- A successful local typecheck or dry-run is not proof of multi-device acceptance.
