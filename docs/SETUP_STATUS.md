# Setup status (new laptop, 2026-12-02)

## Machine
- OS: Windows 11 Home (10.0.26300)
- Node: v24.21.0 (no `.nvmrc` or `engines.node` in the repo; Next 15.5 runs fine on 24. Node 20 LTS was not installed.)
- pnpm: 10.32.1 via corepack (`packageManager` field)
- git: 2.54.0.windows.1, `core.autocrlf=true`, working tree clean of line-ending noise
- Docker: not installed

## Database
- Type: PostgreSQL 19 (embedded-postgres Windows binaries, no system install)
- Location: data directory `.local/postgres`, listening on `127.0.0.1:55432`, database `frameset` (connection string in `.env`, git-ignored)
- The data directory was copied from the previous laptop and contains the existing seeded data.
- Cold backup taken before applying migrations: `.local/postgres-backup-20261202`
- Server log: `.local/pg.log`

## Start from scratch
```powershell
# 1. Start Postgres (each time the laptop restarts)
$root = "C:\Users\Sachin\Downloads\MJ_01\MJ_01"
$bin  = "$root\.local\tools\node_modules\@embedded-postgres\windows-x64\native\bin"
& "$bin\pg_ctl.exe" -D "$root\.local\postgres" -o "-p 55432 -c listen_addresses=127.0.0.1" -l "$root\.local\pg.log" -w start
# stop:  & "$bin\pg_ctl.exe" -D "$root\.local\postgres" -w stop

# 2. App
corepack enable
pnpm install --frozen-lockfile
pnpm prisma migrate deploy
pnpm dev            # http://localhost:3000
```

## Status
| Step | Status | Notes |
|---|---|---|
| Install | ✅ | `node_modules` removed and reinstalled from the lockfile |
| Env | ✅ | `.env` has DATABASE_URL, DIRECT_URL, AUTH_SECRET, AUTH_URL, ADMIN_EMAILS, ADMIN_SEED_PASSWORD, PAYMENTS_MODE=mock, CRON_SECRET. `.env.local` only holds a Vercel OIDC token. Optional keys (Razorpay, Blob, Resend) empty. |
| DB | ✅ | Embedded Postgres started with the copied data |
| Migrations | ✅ | 4/4 applied (`tagx_cities`, `tagx_catalog` were pending and are additive) |
| Seed | 🟡 | Users and settings upsert fine; re-running fails on `Booking (creatorId, startAt)` unique constraint because bookings already exist. The seed is not idempotent; this was already the case (fix in §7). |
| Lint | ✅ | |
| Typecheck | ✅ | after fixing stale imports in `lib/discovery-week.ts` |
| Build | ✅ | |
| Unit tests | ✅ | 20/20 after adding the `@` alias to `vitest.config.ts` |
| Dev server | ✅ | `/`, `/login`, `/admin/login`, `/creators`, `/creators/<handle>` → 200; `/book/<handle>` → redirect to login when signed out |
| Logins | ✅ | client@demo.app → /client, creator@demo.app → /creator, admin (ADMIN_EMAILS) → /admin |

## Fixes made during setup (move/refactor leftovers only)
- `lib/discovery-week.ts` imported `./bookings/transition` and `./slots`, which an earlier refactor had moved to `features/booking/`. Imports updated; the empty `lib/bookings/` folder was removed.
- `vitest.config.ts` had no `@/` path alias, so every unit test file failed to load. Alias added.

## Errors that already existed (left for later)
- `prisma/seed.ts` is not idempotent (see Seed row above).
- `ADMIN_EMAILS` in `.env` still points at the old admin address. §4 replaces it.
- Strings "frameset" remain in `.env` (DB name/user) and `.vercel/project.json` (Vercel project name). Both are git-ignored local config, not source.
- Prisma warns that `package.json#prisma` is deprecated (move to `prisma.config.ts` before Prisma 7).
