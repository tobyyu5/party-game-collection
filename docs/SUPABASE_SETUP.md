# Legacy Supabase setup reference

> **Legacy only.** This file is retained for rollback/history while the live production site still uses Supabase. Do not use these instructions for new environments. The Cloudflare migration track is documented in [CLOUDFLARE_MIGRATION_ARCHITECTURE.md](./CLOUDFLARE_MIGRATION_ARCHITECTURE.md).

The Supabase project remains active until Cloudflare preview and multiplayer acceptance pass, the production cutover is explicitly approved, and a rollback window has elapsed. Do not pause or delete it during development.

The original SQL migration files under `supabase/migrations/` are preserved as historical source material for reconstructing and verifying game rules. They are not to be replayed into a new environment as a shortcut for the Cloudflare port.

For rollback only, retain the current project URL/key in the existing secure environment configuration. Never commit credentials or put a service-role key in browser code.
