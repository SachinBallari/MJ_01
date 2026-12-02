# TAGX spec (v2: master prompt of 2026-12-02)

Source of truth for the TAGX update. Progress lives in `docs/TAGX_PROGRESS.md`. Secrets (including the admin seed password) live only in `.env.local` / `.env`, never in this file or in source.

**Working rules:** audit first; work part by part; after each part run `pnpm lint && pnpm typecheck && pnpm build`, add a Prisma migration if the schema changed, tick the progress file, and commit `feat(tagx): <part> <summary>`. Reuse existing code. Ask before anything destructive (migrate reset, dropping tables, deleting data or source files, regenerating the lockfile, pushing). **Never push to GitHub or deploy to Vercel.**

---

## Part 1: Authentication, end to end

### 1.1 One login page for everyone
- `/login` is the single entry for Clients, Creators and Admins (email + password). `/admin/login` is the same form with admin styling.
- Redirect by role: ADMIN → `/admin`; CREATOR → `/creator` (or `/onboarding/creator` if unfinished); CLIENT → `/client` (or `/onboarding/client`).
- A `callbackUrl` wins when the role may see it.
- Password visibility toggle; "Remember me" (30-day session vs. browser session); loading and error states. One generic error: "Email or password is incorrect".

### 1.2 Admin access: allowlist + password
- Admin only when the email is on the allowlist (case-insensitive, trimmed) **and** the password matches the stored bcrypt hash: sachinballari061@gmail.com, ameyagkulkarni@gmail.com, ayushh270@gmail.com, sumitsankoji2@gmail.com.
- Initial password from `ADMIN_SEED_PASSWORD` (env only).
- `ADMIN_EMAILS` + `ADMIN_SEED_PASSWORD` validated in `lib/env.ts`.
- `pnpm admins:sync` (idempotent; also run by the seed): upsert each allowlisted email as ADMIN / ACTIVE / onboarding complete with the hashed seed password; convert existing Client/Creator accounts; demote any other Admin to Client and log it.
- Double check: role ADMIN and email on the allowlist, on every request (removed admins lose access on next request).
- Sign-up with an allowlisted email → "This email is reserved." Sign-up can never set role ADMIN.
- Admins change their own password at `/admin/settings/security` (current password required). Track `passwordChangedAt`; `admins:sync` never overwrites a changed password.
- Rate limit: 5 failed attempts per 15 min per IP + email, then a 15-min lock. Record every attempt (LoginAttempt: email, IP, user agent, success, timestamp).
- Admin sessions expire after 8 h.

### 1.3 Sign-up, password and account lifecycle
- `/signup`: "Hire talent" (Client) or "Offer my services" (Creator); name, email, password with live rules (min 8, a letter and a number, strength bar), confirm password, 18+ (required), terms (required), optional recommendations consent. Then onboarding.
- `/forgot-password` emails a single-use reset link, expires in 30 min, token hashed in the DB. Without `RESEND_API_KEY`, print the link to the server console and show it in a dev-only toast. `/reset-password/[token]` sets a new password and signs out all other sessions.
- Logout for every role; account settings per role (name, avatar, phone change with password confirmation, password change); soft-delete for Clients/Creators with a confirm dialog.
- Suspended users see "Account suspended. Contact support." and can't act.
- `middleware.ts` guards `/admin/**`, `/creator/**`, `/client/**`, `/onboarding/**`, `/book/**`, `/checkout/**`; `requireRole()` runs inside every server action and API route too.

## Part 2: TAGX product changes

### 2.1 Rebrand
- **TAGX — Talent And Gallery eXchange**; `NEXT_PUBLIC_APP_NAME=TAGX`; no hard-coded "Frameset" anywhere (metadata, OG images, emails, footer, booking codes, invoice prefixes). Booking code prefix `TX-`.
- Hero: "Find, compare and book verified creative talent." Subcopy: "Portfolio-first discovery for photographers, filmmakers, artists, DJs and more, matched to your event, budget, date and city."
- Karnataka first: Bengaluru, Hubballi, Dharwad, Belagavi, Mysuru, Mangaluru, Kalaburagi, Davanagere, Shivamogga, Udupi in a `City` table with lat/lng; other Indian cities rank after.

### 2.2 Categories, event types, styles
- Categories: Photographer, Videographer, Cinematographer, Video Editor, Artist / Illustrator, Makeup Artist, Graphic / UI Designer, Musician, DJ, Drone Operator, Event Host / Anchor, Content Creator.
- Event types: Wedding, Pre-wedding, Birthday, Corporate Event, College Fest, Product Shoot, Brand Campaign, Concert / Live Show, Real Estate, Portrait / Personal, Social Media Content, Other.
- Styles: Candid, Traditional, Cinematic, Documentary, Minimal, Editorial, Vintage, Bold / Colourful, Fine Art, Drone Aerial.
- All three admin-editable in `PlatformSetting`, on `/admin/settings`.

### 2.3 Onboarding fixes
**2.3.1 Phone:** `react-phone-number-input` + `libphonenumber-js` (full metadata) everywhere; flags, default IN, any country, national format/placeholder. Validate with `isValidPhoneNumber()` client-side and in a shared Zod `phoneSchema` (`lib/validation/phone.ts`); message "Enter a valid {Country} mobile number."; reject when `getNumberType` is known and not MOBILE / FIXED_LINE_OR_MOBILE. Store E.164 in `User.phone` + ISO in `User.phoneCountry`; display with `formatPhoneNumberIntl`. Required in both onboardings. Migrate existing rows (default IN; invalid → null).

**2.3.2 Phone locked in booking:** Session details + checkout show the phone read-only with a lock icon and "This is your verified account number." from `User.phone`. No phone in the booking payload; server copies `User.phone` into `Booking.contactPhone` at creation; immutable afterwards. Phone changes only in `/client/settings` or `/creator/settings`, with current password, never touching existing bookings. No valid phone → block "Proceed" and link to settings.

**2.3.3 Other:** sign-up 18+ checkbox (required) + optional recommendations consent (`User.recommendationConsent` default false, `User.consentAt`). Creator onboarding adds event types, styles, service city (City table), radius km (5–500), price range (min/max ₹), and a private ID upload (Aadhaar/PAN/DL image or PDF to Vercel Blob, admin-only, mandatory masking note). Portfolio min 3, 6 recommended.

### 2.4 Requirement-first discovery, matching and booking
Flow: need → mandatory filters → candidates → weighted score → rank + explain → portfolio review → book or refine.

**2.4.1 `/find`:** main CTA on home + client dashboard. One-page stepper: category*, event type*, date* (no past), start time + duration hours, city*, budget min–max ₹*, styles (optional multi), notes. Submits to `/find/results?…` with all inputs in the URL.

**2.4.2 `lib/matching/score.ts`** (pure, unit-tested): Zod inputs. Candidates: profile APPROVED, user ACTIVE, offers the category. Hard filters: unavailable on the date/time (rules, exceptions, bookings, holds) or city outside service radius (haversine). Scores 0–1:
- S = 0.6 × Jaccard(styles) + 0.4 × [eventType ∈ creator.eventTypes]; no client styles → Jaccard part 0.5
- B = 1 in [min,max]; above max: max(0, 1 − (price − max)/max); below min: 0.8
- L = 1 − distance/radius; same city 1
- A = 1 if whole window free, else fraction free
- R = (avg × n + 4.0 × 5) / (n + 5) / 5
- V = mean[ID verified, phone valid, portfolio ≥ 6, profile complete]
- Score = 0.30S + 0.20B + 0.20L + 0.15A + 0.10R + 0.05V; weights in `PlatformSetting.matchWeights`, editable (sum to 1).
- Three strongest reasons as human strings. Sort by score, tie-break verification then newer creator. Diversity: ≤ 3 consecutive with identical top style.

**2.4.3 `/find/results`:** criteria chips + "Refine"; ranked PersonCards (match %, 3 reason chips, rating dots, "from ₹X", Verified badge, Shortlist heart, Compare checkbox); "Newly verified" lane (verified ≤ 30 days, < 3 reviews); empty state naming the filter that removed everyone with widen-date/budget/radius actions.

**2.4.4 Shortlist & compare:** `/client/shortlist` grouped by originating search; `/compare?ids=a,b,c` (2–3) table: price for chosen service, rating avg+count, distance, availability on date, styles, event types, verification, delivery days, 3 thumbnails; "Request booking" per column.

**2.4.5 Booking lifecycle:** REQUESTED → QUOTED → PENDING_PAYMENT → CONFIRMED → IN_PROGRESS → DELIVERED → COMPLETED, plus DECLINED, EXPIRED, CANCELLED, REFUNDED, DISPUTED.
- Client "Request booking" → session-details form prefilled from the search; phone locked; creates REQUESTED holding the slot 48 h.
- Creator: Accept at listed price (→ QUOTED), Send quotation (amount, line items, validity date, message → QUOTED), Decline with reason (→ DECLINED, slot released).
- No response in 48 h → EXPIRED, applied lazily on read and in the daily cron.
- Client: Accept (→ PENDING_PAYMENT → existing checkout), Decline, or ask in chat.
- Payment via existing adapter (mock default, Razorpay optional); pricing computed server-side from the accepted quotation.
- After CONFIRMED unchanged. Update transitions, status pill colours, dashboard filter pills, notifications, emails, tests.
- Pre-booking chat: Enquiry thread from profile or results, linked to the booking once requested; reuse message UI.

**2.4.6 Reviews and reports:** reviews unchanged. Report on creator profiles, portfolio items, reviews: reason (Fake portfolio, Misleading info, Inappropriate content, Spam, Other) + details; `Report` model OPEN / ACTIONED / DISMISSED.

### 2.5 Admin additions (built inside Part 3)
- `/admin/verification`: pending creators, ID document viewer (signed URL, admin only), portfolio, services; Verify ID, Approve, Reject with reason, Request changes; public Verified badge + `verifiedAt`.
- `/admin/reports`: queue with content preview; hide, warn, suspend, dismiss, each with a note.
- `/admin/evaluation`: `MatchEvent` per search (criteria, top-10 ids, latency ms) + clicks, shortlists, requests, bookings — only for users with `recommendationConsent`; aggregates only otherwise. Show top-5 acceptance rate (target ≥ 70%), median search time (target < 3 s), funnel (search → view → shortlist → request → paid), CSV export.
- Weights editor (sum to 1) and the three lists on `/admin/settings`. Every admin action writes `AuditLog`.

## Part 3: Information architecture
One shared AppShell by role: icon rail + top bar on desktop; bottom tab bar + slide-out menu on mobile. Every page exists, loads real data, has loading/empty/error states.

**Public:** `/`, `/find`, `/find/results`, `/compare`, `/creators`, `/creators/[handle]`, `/how-it-works`, `/pricing`, `/login`, `/signup`, `/forgot-password`, `/terms`, `/privacy`, 404/error.

**Client `/client`:** Overview (greeting, upcoming, Find talent, quotations awaiting reply, recent messages) · Bookings (tabs Requested / Quoted / Upcoming / Completed / Cancelled; detail with timeline, receipt, actions) · Shortlist & Compare · Messages · Notifications (mark all read) · Settings (profile, phone, password, delete).

**Creator `/creator`:** Overview (KPIs: bookings this month, earnings, rating; today's schedule; new requests) · Requests & Bookings (accept / quote / decline, then start and deliver) · Services (CRUD, activate/deactivate) · Availability (weekly + blocked dates) · Portfolio (upload, reorder, delete) · Earnings (chart + payouts) · Reviews · Messages · Notifications · Profile · Settings. Unapproved creators see a status banner ("Under review", "Changes requested", "Rejected: reason"), can edit, are hidden publicly.

**Admin `/admin`:** Overview (KPIs with 30-day change: users, clients, creators, pending approvals, bookings, revenue, open reports; bookings/revenue chart; pending approvals; activity feed) · Users (searchable/filterable table: role, status, joined, last login; detail drawer; suspend/reactivate, send reset link, login history) · Creators & Verification (queue with profile, portfolio, services, ID doc; approve, reject, request changes, verify ID, feature) · Clients (table + bookings) · Bookings (filter by status, date, creator, client; timeline; cancel/refund/resolve with note) · Payments & Payouts (list, refunds, mark payout paid with reference, CSV) · Reports & Moderation · Login Activity (filters: failed, admin logins) · Data Sync (Sheets status, errors, Sync now) · Evaluation · Settings (fee %, tax %, lists, weights, cancellation window; Security tab) · Audit Log. Every admin action audited.

## Part 4: Google Sheets mirror
- Sheet ID in `GOOGLE_SHEETS_ID` (currently `1-CqcHd1On2R14KZlEepUOuzxdElvkkdV5-2roNGXMIQ`). Postgres is the source of truth; the sheet is a one-way mirror. The app never reads from it.
- `googleapis` + service account: `GOOGLE_SHEETS_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` (handle `\n`). README setup steps.
- Env missing → sync disabled; app works; Admin → Data Sync shows "Not configured" with steps.
- Create tabs if missing, frozen bold header:
  - Users: User ID, Name, Email, Role, Status, Phone, City, Signed up (IST), Last login (IST), Onboarding complete
  - Creators: User ID, Handle, Name, Categories, City, Price from (₹), Rating, Reviews, Approval status, ID verified, Approved on
  - Bookings: Booking code, Status, Client email, Creator handle, Service, Event type, Event date & time (IST), City, Total (₹), Created (IST), Updated (IST)
  - Payments: Booking code, Provider, Status, Amount (₹), Paid at (IST), Refunded at
  - Login Activity: Time (IST), Email, Role, Success, IP (last octet masked)
- Never write passwords, hashes, reset tokens, ID documents, card data or full IPs.
- Outbox: `SheetSyncJob` row on create/change of user, creator, booking, payment, and on login. Worker upserts by first column (update or append), batched; backoff on 429/5xx; failed after 5 tries.
- Worker runs from the admin Sync now button, `/api/cron/sheets-sync` (CRON_SECRET), and "Resync everything" (rebuild each tab).
- Sync failures never block sign-up, login, booking or payment.
- Vercel Hobby: crons at most daily (vercel.json); near-real-time via Sync now and processing pending jobs at the end of admin page loads. Same daily limit for existing crons; holds expire lazily on read.

## Part 5: Tokens, responsive, no AI slop
**5.1 Tokens:** all colour/type/spacing/radius/shadow/motion as CSS variables in `app/globals.css`, mapped into the Tailwind theme. Locked palette: ink #0B0B0C, canvas #EEF0F5, surface #FFFFFF, line #E4E6EB, muted #6B7080, lime #D6F26A, sky #1E7FE8 → #7DB9F2, status colours. Fonts Inter Tight, Inter, Geist Mono. Replace hard-coded hex, arbitrary Tailwind values and inline styles with tokens. `pnpm lint:tokens` fails on hex or arbitrary values outside globals.css. 4px spacing scale; radii 24 cards / 16 inputs / full pill buttons+chips; type scale 12/14/16/18/22/28/36/48/64.

**5.2 Responsive:** every page at 360, 390, 768, 1024, 1280, 1440; no sideways scroll except carousels. Tables → stacked cards < 768; filters in a bottom sheet on mobile; booking summary is a sticky bottom bar on mobile. Tap targets ≥ 44 px, inputs 16 px, visible focus rings, WCAG AA. Playwright screenshots of key pages at 390 and 1440 into `docs/screens/`, reviewed and fixed.

**5.3 Remove AI slop:** no filler phrases ("Unlock", "Elevate", "Seamless", "Revolutionize", "Your journey starts here", "Empower", "cutting-edge"), lorem ipsum, "John Doe". Plain, specific copy (Karnataka first); verb button labels. No made-up stats/ratings/testimonials/logos; honest empty states. No purple/blue decorative gradients, glassmorphism, sparkle/rocket emoji icons, glows, blobs, identical 3-column icon grids, oversized shadows, badge clutter. Lime sparingly. One icon set (lucide) at one stroke width; one button component; one card style; consistent page header (title, short description, primary action right); real seed images or clearly marked samples. Every list: empty state with one next action, skeleton, error with retry.

## Part 6: Core flows work completely
sign-up → onboarding → login → /find → ranked results with reasons → compare → request → creator quotes/accepts → client accepts → pay (mock) → confirmed → deliver → complete → review, visible in all three dashboards and mirrored to the sheet. Server-side prices, no double bookings (transaction + unique slot), IST times, phone locked.

## Part 7: Tests
**Unit (Vitest):** phone validation (IN, US, UK, invalid, landline); every score component, full score, hard filters, reasons, diversity; all booking transitions; admin allowlist + password check; role redirects; password rules; reset token expiry; sheet row mapping (no secret fields); outbox retry logic.

**E2E (Playwright):** 4 admin emails log in at `/login` → `/admin`; wrong admin password fails; non-admin can't reach `/admin`; admin-email sign-up rejected; client sign-up → onboarding → book → mock pay → confirmed and visible to client, creator, admin; creator sign-up → admin approves → public; forgot → reset → log in; works with Sheets disabled; 390 px no horizontal overflow; onboarding phone (invalid IN rejected, valid +91 accepted, US changes format); session-details phone read-only and tamper-proof; full TAGX path through review; 48 h request expiry; report → admin hides content.

**Seed:** 4 admins; demo client/creator (`client@demo.app`, `creator@demo.app`, `Demo@1234`); 24 approved creators across all 12 categories and Karnataka cities with event types, styles, radius, price ranges and availability in the next 14 days (~6 newly verified with < 3 reviews); 4 pending creators with dummy ID docs; 8 clients; bookings covering every status incl. quotations and expired requests.

## Done means
`pnpm lint && pnpm lint:tokens && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e` pass; `grep -ri frameset` empty outside git history; `/admin` works for the four admin emails only; the sheet fills once configured; every page responsive and slop-free; README + CLAUDE.md updated (overview, Mermaid flow, matching formula, env vars, Sheets setup). Final summary: what was built, bugs fixed, env vars still needed, login list.
