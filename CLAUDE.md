# TAGX

TAGX (Talent And Gallery eXchange) is a creator-booking marketplace: clients find, compare and book verified creative talent (photographers, filmmakers, artists, DJs…), with a Karnataka-first focus. It was formerly branded "Frameset".

Read docs/TAGX_SPEC.md and docs/TAGX_PROGRESS.md before working; continue from the first item not marked ✅. Local setup notes are in docs/SETUP_STATUS.md.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · Prisma 6 + PostgreSQL · Auth.js (next-auth v5, credentials) · Tailwind CSS 4 · Zod · react-hook-form · Vitest · Playwright · pnpm 10 (`packageManager` pinned).

Code layout: `app/` routes, `features/<domain>/` actions + domain components, `lib/` shared helpers, `components/ui/` design-system primitives, `prisma/` schema, migrations and seed.

## Commands
- `pnpm dev` (needs the local Postgres running; see docs/SETUP_STATUS.md)
- `pnpm build` (runs `prisma generate && prisma migrate deploy && next build`; stop `pnpm dev` first on Windows, as it locks the Prisma engine file)
- `pnpm lint` / `pnpm typecheck`
- `pnpm test` (Vitest unit tests)
- `pnpm test:e2e` (Playwright)
- `pnpm db:seed`

## Guardrails
- Keep the locked design system exactly as it is: tokens in `app/globals.css`, `components/ui` primitives, AppShell, lime/ink/canvas palette, Inter Tight / Inter / Geist Mono. New screens use only those primitives.
- Never hard-code secrets or passwords. Put them in `.env.local` / `.env` (git-ignored) and document them in `.env.example`.
- Never run `prisma migrate reset`, delete the database, force-push, delete source files or regenerate the lockfile without asking the user first.
- **Never push to GitHub or deploy to Vercel.** Commit locally only.
- If a spec item conflicts with existing code, follow the spec and note the decision in docs/TAGX_PROGRESS.md.
- Keep docs/TAGX_PROGRESS.md accurate before stopping, so the next session can continue.
- After each spec section: migration if the schema changed (`pnpm prisma migrate dev --name tagx-s<n>`), then `pnpm lint && pnpm typecheck && pnpm build`, tick items in TAGX_PROGRESS.md, commit `feat(tagx): §<n> <summary>`.
