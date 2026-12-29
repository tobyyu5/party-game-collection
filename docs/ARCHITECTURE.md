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
 Supabase (database, auth/identity as needed, realtime)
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

## Portability

The GitHub repository should contain application source, configuration templates, database migrations, and operational documentation. Avoid committing credentials. Document how to export and restore data before relying on a production database.

## Not yet established

The exact authentication model, schema, realtime channel design, and deployment environment variables remain to be decided during implementation. Do not represent them as configured.
