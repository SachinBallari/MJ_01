# TAGX — Talent And Gallery eXchange

TAGX is an INR creator-booking marketplace with separate client, creator and admin workspaces. The public directory lists approved, active creators. Clients reserve services against real PostgreSQL availability, pay, message their creator and review completed work. Creators manage their studio and availability. Admins handle approvals, refunds, disputes, payouts and platform settings.

## Run locally

Use Node.js 22.12 or later and pnpm 10. The repository pins pnpm through Corepack. On Windows, `corepack.cmd pnpm` works wherever the commands below use `pnpm`.

1. Install dependencies with `pnpm install`.
2. Start PostgreSQL with `docker compose up -d`, or create a Neon database.
3. Copy `.env.example` to `.env`. For the supplied Docker service, set both database URLs to `postgresql://tagx:tagx_local@localhost:5432/tagx`. Set `AUTH_URL=http://localhost:3000`, choose an admin password of at least eight characters, and set independent secrets for Auth.js and cron. Run `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` once per secret.
4. Run `pnpm exec prisma migrate deploy` and `pnpm db:seed`.
5. Run `pnpm dev` and open [TAGX locally](http://localhost:3000). For a production build, use `pnpm build` followed by `pnpm start`.

### Demo access

| Workspace | Sign in | Email | Password |
| --- | --- | --- | --- |
| Client | `/login` | `client@demo.app` | `Demo@1234` |
| Creator | `/login` | `creator@demo.app` | `Demo@1234` |
| Admin | `/admin/login` | An ID in `ADMIN_EMAILS` | The initial `ADMIN_SEED_PASSWORD` |

The seed is repeatable. It creates 12 approved, three pending and one rejected creator, eight clients, 40 bookings, matching payment history, reviews and payouts. Reseeding preserves existing account passwords and actions taken on existing bookings. A new seed places sessions relative to its execution date. Demo accounts and portfolio examples are illustrative.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Runtime PostgreSQL URL. Use Neon's pooled URL on Vercel. |
| `DIRECT_URL` | Direct, unpooled URL for migrations to the same database. |
| `AUTH_SECRET` | Session and reset signing secret, at least 32 characters. |
| `AUTH_URL` | Full application origin, including protocol. |
| `ADMIN_EMAILS` | Comma-separated admin login allowlist. |
| `ADMIN_SEED_PASSWORD` | Required when seeding. Sets the initial password of new allowlisted admins. |
| `PAYMENTS_MODE` | `mock` or `razorpay`. Defaults to mock. |
| `RAZORPAY_KEY_ID` | Server-side Razorpay test key ID. |
| `RAZORPAY_KEY_SECRET` | Server-side API secret. |
| `RAZORPAY_WEBHOOK_SECRET` | Signing secret configured on the webhook endpoint. |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public Checkout key ID corresponding to the server key. |
| `BLOB_READ_WRITE_TOKEN` | Optional token for a public Vercel Blob store. Enables validated JPG, PNG and WebP uploads up to 5 MB. HTTPS image URLs are also supported. |
| `RESEND_API_KEY` | Optional Resend key. Without a key, email is written to server output, including development password reset links. |
| `EMAIL_FROM` | Sender name and address. Verify this sender’s domain when using Resend. |
| `CRON_SECRET` | Bearer secret for the maintenance endpoint, at least 16 characters. |
| `NEXT_PUBLIC_APP_NAME` | Application name, default `TAGX`. |
| `NEXT_PUBLIC_SHOW_DS` | Set to `1` before building to allow `/design-system` in production. Defaults to `0`. |

## Booking and payment behavior

All amounts are integer paise. For each booking, the server rounds the platform fee, calculates GST on that fee and stores a price snapshot. The creator payout at completion equals the subtotal minus the platform fee. Stored timestamps are UTC and the interface displays India Standard Time.

PostgreSQL serializes reservations per creator. The transaction checks a full interval against service duration, weekly rules, date exceptions and existing bookings. A partial unique index on creator and start time protects occupied slots and preserves cancelled and refunded records when a slot is rebooked.

The default hold lasts ten minutes. Availability reads release expired holds. The scheduled maintenance route also releases expired holds and completes deliveries awaiting acceptance after 72 hours. A client cancelling at least the configured number of hours before a confirmed session receives a full refund. Later client cancellations retain the payment. Creator cancellation of a confirmed session refunds the client.

### Razorpay test mode

Start in mock mode to exercise success and failure through the test payment sheet. To enable the gateway, set `PAYMENTS_MODE=razorpay` and provide all four Razorpay variables. Enable automatic capture on the test account. In Razorpay Dashboard, register `https://YOUR-DOMAIN/api/payments/razorpay/webhook` for `payment.captured` and use the same webhook secret in Vercel. Redeploy after changing public variables. The server checks the checkout HMAC, gateway capture, order, currency and amount. Webhooks verify the raw request signature. Late captured charges after hold expiry are refunded. Refund requests reuse an idempotency key. [Razorpay Checkout documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps)

## Checks

- `pnpm lint` checks the source with ESLint.
- `pnpm typecheck` checks strict TypeScript.
- `pnpm test` runs the Vitest pricing, interval, state-machine and signature suites.
- `pnpm build` generates Prisma Client, deploys pending migrations, and builds Next.js.
- `pnpm db:migrate` creates a development migration. `pnpm db:reset` resets the selected development database.
- `pnpm test:e2e` builds a production app, migrates and seeds the test database, starts the server on port 3100 and runs Playwright.

For e2e, create a separate database with a name ending in `_test`. Copy the example environment into `.env.test`, point both URLs at that test database, and supply test-only admin and signing credentials. The runner enforces mock checkout and disables external email and uploads. Install Chromium with `pnpm exec playwright install chromium`; on Windows it also supports installed Google Chrome. The runner accepts an alternate environment file through `TAGX_TEST_ENV`. Test accounts and transactions remain in the test database for inspection.

## Data mirror (Excel or Google Sheets)

Postgres is the source of truth. Users, Creators, Bookings, Payments and Login Activity are copied one way into a spreadsheet; the app never reads it back.

**Excel (default locally):** set `EXCEL_FILE_PATH` in `.env.local` (for example `C:/Users/you/Downloads/TAGX_Excel.xlsx`) and `SYNC_TARGET=excel`, restart, then open **Admin → Data sync** and press **Resync everything**. Each data type gets its own tab with a bold frozen header, filters and ₹ formatting; Users are grouped Client → Creator → Admin. Close the workbook in Excel before syncing, because Excel locks open files (the sync retries automatically). The Excel target needs a writable disk, so it is for local use, not Vercel.

### Google Sheets (optional, `SYNC_TARGET=google`)

Postgres is the source of truth. Users, Creators, Bookings, Payments and Login Activity are copied one way into the Google Sheet in `GOOGLE_SHEETS_ID`; the app never reads from it. Passwords, password hashes, reset tokens, ID documents, card data and full IP addresses are never written.

1. In Google Cloud Console, create a project and enable the **Google Sheets API**.
2. Create a **service account**, add a JSON key and download it.
3. Share the spreadsheet with the service account's `client_email` as **Editor**.
4. In `.env.local` set `GOOGLE_SERVICE_ACCOUNT_EMAIL` (the `client_email`) and `GOOGLE_PRIVATE_KEY` (the `private_key`, in double quotes, keeping the `
` sequences).
5. Restart the app, open **Admin → Data sync** and press **Resync everything** to fill every tab.

How it runs: every change writes a `SheetSyncJob` row (outbox). Jobs are processed after admin page loads, by **Sync now**, and by the daily cron `/api/cron/sheets-sync` (Bearer `CRON_SECRET`). Rows are matched on the first column (update or append); 429/5xx errors back off (1, 2, 4, 8 min) and a job is marked failed after 5 tries. Without the env vars sync is disabled, jobs stay queued and the app works normally.

## Deploy to Vercel

1. Import the repository into a Vercel project using the Next.js preset and the repository root. The lockfile selects pnpm.
2. Install Neon from Vercel Marketplace. Connect the dedicated database to the project’s **Production** environment without a custom prefix. The Vercel build and app use the integration’s `DATABASE_URL_UNPOOLED` when `DIRECT_URL` is unset. For previews, connect an isolated database or branch. [Neon integration guide](https://neon.com/docs/guides/vercel-managed-integration)
3. Configure the remaining required environment variables above. Use the production HTTPS origin for `AUTH_URL`, private random secrets, and `PAYMENTS_MODE=mock` for a demo. The Hobby deployment requests maintenance once daily at 00:00 UTC. Opening the booking calendar also releases expired holds. Automatic acceptance runs on the first daily maintenance pass after the 72-hour delivery window. [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)
4. Deploy. The build applies migrations using the direct connection and validates configuration. For the initial demo deployment, run `vercel deploy --prod --build-env TAGX_SEED_DEMO=1` to run the seed inside the hosted build. Omit this build-only flag on subsequent deployments. You can also run `pnpm db:seed` from a trusted environment configured for the intended database.
5. Visit the public directory, sign in with the demo accounts, and verify that the scheduled request to `/api/cron/release-holds` succeeds. Vercel sends the configured `CRON_SECRET` as a bearer token.

### Operational details

Login throttling is in memory per application instance, behind the `RateLimiter` interface. Instances persist login attempts and booking and administrative audit records in PostgreSQL. Payouts record a manually completed transfer and its reference. Use an external provider account to verify real gateway transactions, Blob uploads and Resend delivery. For demo imagery, portfolio records retain the original Picsum URLs and the UI serves matching local thumbnails to avoid a network dependency.

## Screenshots

| Marketing | Studio | Booking |
| --- | --- | --- |
| [Homepage](docs/screenshots/home.png) | [Creator dashboard](docs/screenshots/studio.png) | [Slot picker](docs/screenshots/booking.png) |

Homepage photographs are by [Jyothisha R](https://unsplash.com/photos/cKINQxn-LGw), [Simone Hutsch](https://unsplash.com/photos/kxXnow2zBCA), [Pedro Farto](https://unsplash.com/photos/rD0ghUeQvok), and [Marek Piwnicki](https://unsplash.com/photos/HHlk_J3E1p8).
