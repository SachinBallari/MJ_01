# TAGX progress

Legend: ✅ done · 🟡 partial · ❌ missing. Spec: `docs/TAGX_SPEC.md`. Update this file before stopping.

Audit date: 2026-12-02 (after commit `3a39801`).

## Part 1: Authentication ✅
| Item | Status | Evidence |
|---|---|---|
| 1.1 Single `/login` for all roles; `/admin/login` styled variant | ✅ | `lib/auth.ts`, `features/auth/auth-form.tsx` |
| 1.1 Role + onboarding redirects, callbackUrl only when role allowed | ✅ | `lib/auth-rules.ts#loginDestination` (unit-tested) |
| 1.1 Password toggle, Remember me (30 d vs browser session), loading/error states | ✅ | `auth-form.tsx`, `lib/auth.config.ts` (token expiry + `tagx_bs` session cookie) |
| 1.1 Generic "Email or password is incorrect" | ✅ | `GENERIC_LOGIN_ERROR` |
| 1.2 ADMIN_EMAILS / ADMIN_SEED_PASSWORD validated | ✅ | `lib/env.ts`, defaults in `lib/admins.ts` |
| 1.2 `pnpm admins:sync` (create, convert, demote + audit, keep changed passwords) | ✅ | `lib/admins-sync.ts`, `scripts/admins-sync.ts`; seed calls it |
| 1.2 Allowlist + role re-checked every request | ✅ | `middleware.ts`, `lib/rbac.ts` |
| 1.2 "This email is reserved." | ✅ | `features/auth/actions.ts#signup` |
| 1.2 Admin password change + `passwordChangedAt` | ✅ | `/admin/settings/security`, `changePassword` |
| 1.2 DB-backed lockout 5 / 15 min per IP+email, 15-min lock; LoginAttempt with UA + role | ✅ | `lib/auth-rules.ts#lockedUntil`, `lib/auth.ts` |
| 1.2 Admin sessions 8 h | ✅ | `sessionLength` |
| 1.3 Sign-up: role, live rules, strength bar, confirm, 18+, terms, consent | ✅ | `auth-form.tsx`, `signup` |
| 1.3 Forgot/reset: hashed DB token, 30 min, single use, dev link + toast | ✅ | `PasswordResetToken`, `lib/reset.ts` |
| 1.3 Reset signs out all sessions | ✅ | sessionVersion increment |
| 1.3 Settings: name, avatar, phone (password required), password, delete dialog | ✅ | `components/shell/settings.tsx`, `features/clients/account-actions.ts` |
| 1.3 Soft delete (`deletedAt`) | ✅ | `closeAccount` |
| 1.3 Suspended screen copy | ✅ | `app/suspended/page.tsx` |
| 1.3 Middleware guards incl. `/onboarding/**` | ✅ | `middleware.ts` |

Verified in the browser: the 4 admin emails → `/admin` from `/login`; wrong password → generic error; client blocked from `/admin`; admin-email sign-up rejected; forgot → reset → login; reused link refused.

## Part 2: TAGX product ✅ (admin screens for 2.5 land in Part 3)
| Item | Status | Evidence / gap |
|---|---|---|
| 2.1 Brand constants, TX- prefix, hero copy, no "frameset" in source | ✅ | `lib/config.ts`, `components/marketing/hero.tsx` (CTA → `/find`) |
| 2.1 City table, Karnataka first (`rank`) + other metros | ✅ | migrations `tagx_cities`, `tagx_p2_product`; `lib/cities.ts` |
| 2.2 Lists + `matchWeights` in PlatformSetting | ✅ | `lib/settings.ts` |
| 2.3.1 Phone input (flags, live error), E.164, mobile-only, migration | ✅ | `lib/validation/phone.ts`, `components/ui/phone-field.tsx`, `pnpm phones:migrate` (ran: 9 normalised, 1 invalid left for the user to fix) |
| 2.3.2 Phone locked in booking, `contactPhone` copied from account | ✅ | `features/booking/components/picker.tsx`, `features/booking/reserve.ts` |
| 2.3.3 18+ / consent | ✅ | Part 1 sign-up |
| 2.3.3 Creator onboarding: event types, styles, service city, radius 5–500, price range, private ID upload + masking note, portfolio min 3 / 6 recommended | ✅ | `app/onboarding/*`, `lib/id-documents.ts` (private Blob, DB bytes fallback) |
| 2.4.1 `/find` one-page form, all inputs in URL | ✅ | `app/(marketing)/find/page.tsx` |
| 2.4.2 Matching engine (pure, Zod, S/B/L/A/R/V, filters, reasons, tie-breaks, diversity) | ✅ | `lib/matching/score.ts`, 17 tests in `tests/unit/matching.test.ts` |
| 2.4.2 DB search + consented MatchEvent/MatchOutcome (VIEW, SHORTLIST, REQUEST, PAID); aggregates only otherwise | ✅ | `lib/matching/search.ts` |
| 2.4.3 `/find/results`: chips, Refine, match %, 3 reasons, Verified, heart, compare, Newly verified lane, empty state with widen actions | ✅ | `app/(marketing)/find/results/page.tsx`, `features/matching/components/result-card.tsx` |
| 2.4.4 `/client/shortlist` grouped by search; `/compare` (2–3) with Request booking | ✅ | `app/client/[section]/page.tsx`, `app/(marketing)/compare/page.tsx` |
| 2.4.5 REQUESTED → QUOTED → PENDING_PAYMENT lifecycle, 48 h request expiry (lazy + cron), accept at listed price, line-item quotation, decline with reason, client accept/decline, price from quotation | ✅ | `features/booking/{state,transition,actions,reserve}.ts`, `components/quote.tsx`, `detail.tsx` |
| 2.4.5 Status pill colours, filter pills, notifications + emails | ✅ | `app/globals.css`, `app/creator/page.tsx`, `app/client/page.tsx` |
| 2.4.5 Pre-booking enquiry chat, linked to bookings | ✅ | `features/enquiries/*`, `/client/messages`, `/creator/messages`, `/api/enquiries/[id]/messages` |
| 2.4.6 Reports on profiles, portfolio items, reviews | ✅ | `features/reports/*` |
| 2.5 Verification / reports / evaluation / weights admin pages | ❌ | Part 3 (data + `loadIdDocument` ready) |

Verified in the browser (Playwright, `.local/smoke/flow.mjs`): /find/results ranks 3 Bengaluru photographers with reasons → request booking with locked phone and prefilled time → creator accepts at listed price → client sees quotation → Accept → checkout.

Known gaps carried forward:
- Creators cannot yet edit event types, styles, radius or price range after onboarding (Part 3 creator Profile page).
- Seed creators all look "newly verified" because the migration stamped `approvedAt` = migration time; the Part 7 seed sets realistic dates.
- `tests/e2e/*` still describe the old instant-booking flow (Part 7).

## Part 3: Information architecture
| Item | Status | Evidence / gap |
|---|---|---|
| AppShell (rail, top bar, bottom tabs, menu) | ✅ | `components/shell/AppShell.tsx` |
| Public pages | 🟡 | missing `/find`, `/find/results`, `/compare` |
| Client: Overview / Bookings / Shortlist / Messages / Notifications / Settings | 🟡 | overview, saved, notifications, settings; no Bookings page, Messages |
| Creator pages | 🟡 | `app/creator/[section]`; no Requests, Messages, Notifications, status banner check |
| Admin Overview | 🟡 | `app/(admin)/admin/page.tsx`; missing user counts, open reports |
| Admin Users, Login Activity, Data Sync, Evaluation, Reports, Verification | ❌ | |
| Admin Creators, Clients, Bookings, Payments, Payouts, Reviews, Settings, Audit | 🟡 | `app/(admin)/admin/[section]/page.tsx` |

## Part 4: Data mirror ✅ (Excel workbook active; Google Sheets optional)
| Item | Status | Evidence |
|---|---|---|
| Sheets client, env, "Not configured" state with steps | ✅ | `lib/sheets/client.ts`, `/admin/data-sync` |
| Tabs created if missing; frozen bold header, filters, ₹ format, auto-sized columns | ✅ | `ensureTabs` |
| Row builders; no passwords/hashes/tokens/ID docs/full IPs; formula-injection guard | ✅ | `lib/sheets/rows.ts`, `tests/unit/sheets.test.ts` |
| Outbox `SheetSyncJob` on user, creator, booking, payment, login | ✅ | `lib/sheets/outbox.ts`, migration `20261202140000_tagx_p4_sheets` |
| Worker: batched upsert by first column, backoff on 429/5xx, failed after 5 | ✅ | `lib/sheets/worker.ts` |
| Sync now, Resync everything, cron `/api/cron/sheets-sync` (daily), after admin page loads | ✅ | `features/sheets/actions.ts`, `vercel.json`, `components/shell/workspace.tsx` |
| README setup | ✅ | README "Google Sheets mirror" |
| Excel target (user request): `SYNC_TARGET=excel`, `EXCEL_FILE_PATH` | ✅ | `lib/sheets/excel.ts`, `lib/sheets/sink.ts`; verified: resync wrote 31 users, 17 creators, 41 bookings, 41 payments, 33 logins, matching the DB |
| Live write to Google Sheets | ❌ (optional) | needs `GOOGLE_SERVICE_ACCOUNT_EMAIL` + `GOOGLE_PRIVATE_KEY`, `SYNC_TARGET=google` |

## Part 5: Design
| Item | Status | Evidence / gap |
|---|---|---|
| Tokens in globals.css | 🟡 | colours only; spacing/radius/type not tokenised |
| `pnpm lint:tokens` | ❌ | |
| Responsive pass + screenshots | ❌ | |
| Slop removal | 🟡 | homepage "in numbers" uses real counts; review copy and visuals |

## Part 6: Core flow
❌ end-to-end quotation flow not yet possible.

## Part 7: Tests and seed
| Item | Status |
|---|---|
| Unit tests (20 existing: pricing, signature, slots, state) | 🟡 |
| E2E specs | 🟡 (`tests/e2e/*` cover old instant flow) |
| Seed per spec, idempotent | ❌ |

## Decisions log
- The dev database is the embedded Postgres in `.local/postgres` (see SETUP_STATUS). No reset was done; data changes go through migrations and the idempotent seed.
- Part 1: admins:sync demoted the old `admin@frameset.app` to CLIENT (spec §1.2) and converted the existing `sachinballari061@gmail.com` account to ADMIN.
- Part 1: login lockout is DB-backed (LoginAttempt rows) so it works across serverless instances, instead of the old in-memory limiter.
- Part 2: a booking request stores an estimate at the listed price; the creator's accepted quotation replaces subtotal/fee/GST, and the Payment row is created only when the client accepts (spec: price from the accepted quotation).
- Part 2: quotations are valid until the creator's chosen date (end of day IST) but never past the event start; default 48 h for "accept at listed price".
- Part 2: phone migration is non-destructive: unparseable numbers stay as they are and the user is prompted in Settings before requesting a booking.
- Part 2: ID documents use private Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, otherwise bytes in `IdDocument.data` (local dev).
- Part 4: uses `@googleapis/sheets` (official per-API package, same client as `googleapis`) to keep the serverless bundle small.
- Part 4: Login Activity has a leading "Login ID" column so retries update rather than duplicate rows (upsert matches the first column).
- Part 4: `moderateCreator` now sets `approvedAt` on approval (needed for "Approved on" and the Newly verified lane).
- Migrations: `prisma migrate dev` reports the p2 migration checksum as modified and asks for a reset. Do not reset; create migrations with `prisma migrate diff --from-url $DIRECT_URL --to-schema-datamodel prisma/schema.prisma --script` and apply with `prisma migrate deploy`.
- Part 4: at the user's request the mirror writes to a local Excel workbook (`C:/Users/Sachin/Downloads/TAGX_Excel.xlsx`) instead of Google Sheets. Same outbox, worker and tabs; the target is chosen by `SYNC_TARGET`. Excel is local-only (needs a writable disk).
- Admin credentials live in `.env` / `.env.local` (git-ignored). Scripts load `.env.local` before `.env`.
