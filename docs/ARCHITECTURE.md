# Architecture

## Agreed direction

- **Web framework:** Next.js
- **Hosting/deployment:** Vercel
- **Database and realtime:** Supabase
- **Source control:** GitHub

## High-level shape

```
Mobile / Desktop Browser
        |
     Next.js app
        |
 Shared platform UI + individual game modules
        |
 Supabase (database, RPCs, realtime broadcast)
```

## Design requirements

- Keep game-specific rules separate from shared room and player infrastructure.
- Treat server-side validation as authoritative for multiplayer actions.
- Validate room membership and player permissions before accepting state changes.
- Use realtime subscriptions for synchronized state where appropriate.
- Persist durable game state in the database; do not rely only on one browser's memory.
- Keep secrets in environment variables, never in committed source files.
- Document database schema changes and provide migration files.
- Keep deployment configuration reproducible and source-controlled.

## Current Supabase setup

- A shared Supabase project is provisioned for the party-game collection.
- Public browser configuration uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never expose a secret/service-role key in browser code.
- Shared room infrastructure exists for other multiplayer games. Game 06 uses isolated `reaction_test_*` tables and RPCs to avoid changing their data model.
- Game 06 stores room, player and response events in dedicated tables. RLS is enabled with explicit deny policies for anon/authenticated and direct client table access is revoked; clients use validated RPCs.
- Realtime Broadcast sends room-scoped events on `reaction:<room-code>` topics. Room codes and player UUIDs are bearer credentials; keep them private.
- The Game 06 migration files are in `supabase/migrations/`, including transaction locks for room joins and per-signal scoring, plus a host-validated mode-transition RPC.

## Portability

The GitHub repository contains application source, configuration templates, database migrations, and operational documentation. Credentials are not committed. Export and restore procedures should be documented before relying on the shared database for important records.

## Verification and deployment

- Game 06 changes are being developed on `game-06/reaction-test-complete`.
- GitHub Actions runs lint, TypeScript checking, and a Next.js production build.
- Production deployment is a separate final step and must not be claimed until explicitly performed and verified.
