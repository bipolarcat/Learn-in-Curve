# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

## Production baseline (LIC-226, read-only)

Local dev uses the **production** database. **Never run `supabase db push`** until migration drift is closed.

To sync migration history and a declarative schema snapshot from production:

1. Add `SUPABASE_DB_PASSWORD` to `.env.local` (Dashboard → Project Settings → Database).
2. Run `npm run supabase:prod-baseline` (uses the IPv4 pooler in `eu-west-2`, `migration fetch`, `migration list`, `db pull --declarative`).

Unapplied migration SQL that must not ship lives under `JUNK/archive-2026-12-13/unapplied-migrations/`.

[Supabase](https://supabase.com) is an open source Postgres development platform.
