# Weekly Sales Dashboard — Captain Publishers

Enter the daily regional reports (Central / East / North / South), then produce the weekly report for management.
UI in English; reports and messages in Bengali. Week = Saturday–Thursday (Friday only shows if it has data). Timezone: Asia/Dhaka.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind · Prisma (PostgreSQL) · Auth.js (next-auth v4, credentials) · zod · docx · exceljs · vitest.

## Local setup

You need a PostgreSQL database. Easiest: create a free one at https://neon.tech (choose a region near you, e.g. Singapore) and copy its connection string.

```powershell
npm install
copy .env.example .env      # fill DATABASE_URL, NEXTAUTH_SECRET, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
npm run setup               # generate client + create tables + create the admin account only
npm run dev                 # http://localhost:3000
```

Optional sample data (two weeks of fake entries and sample employees; **wipes entries, holidays and employees**):
`npm run setup:sample` creates admin@captain.local / Admin@12345 and editor@captain.local / Editor@12345.

Then sign in, open **Employees → Import employee list** and upload your users sheet.

## Deploy to Vercel

1. Create the Postgres database (Neon, region Singapore recommended) and copy the connection string.
2. Create the tables and the admin once, from your computer:
   ```powershell
   $env:DATABASE_URL="<neon connection string>"; $env:SEED_ADMIN_EMAIL="you@example.com"; $env:SEED_ADMIN_PASSWORD="<strong password>"
   npm run setup
   ```
3. Push the project to a GitHub repository (`.env` is git-ignored) and import it at https://vercel.com/new, or run `npx vercel` in the project folder.
4. In Vercel → Project → Settings → Environment Variables add:
   - `DATABASE_URL` (the Neon string)
   - `NEXTAUTH_SECRET` (a long random string)
   - `NEXTAUTH_URL` (your final URL, e.g. https://your-app.vercel.app)
5. Deploy. Sign in with the admin you created, change nothing else, and import the employee list.

`vercel.json` runs the functions in Singapore (sin1), close to Dhaka and to a Singapore database.

## Environment variables

| Name | Purpose |
|------|---------|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Public URL of the app |
| `NEXTAUTH_SECRET` | Random string, e.g. `openssl rand -base64 32` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Admin created by `npm run db:init` / `npm run setup` |

## Roles

- **ADMIN** — everything, plus Users and employee list import.
- **EDITOR** — enter data, holidays, download/copy reports.
- No page or API works without signing in.

## Tests

```powershell
npm test
```

Covers week calculation, missing-report logic with holidays, best ASM/TSO, the message parser (full sample message), name matching, employee import and .docx generation.

## Layout

- `src/lib` — pure logic (dates, parser, names, week, reports, docx, employee import). All dates are `YYYY-MM-DD` strings computed in Asia/Dhaka, never UTC.
- `src/app/api` — validated (zod) route handlers.
- `src/components` — dashboard, entry modal, holiday calendar, export dialogs, charts.

## Notes

- Names saved with an entry are replaced by the employee's Bengali name when they identify exactly one person; otherwise the typed name is kept and a "Not found in employee list" warning is shown.
- Importing an employee list replaces the list only; existing reports are never changed.
- Fonts: Noto Sans Bengali is loaded from Google Fonts with Nirmala UI as the fallback.
