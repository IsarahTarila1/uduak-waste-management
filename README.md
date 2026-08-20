# Waste Management

A small waste management app built with Next.js (App Router, TypeScript, Tailwind)
on Postgres. It tracks customers, their bins, the waste logged into each bin, and
the collections that empty them.

## Running it

1. Create a Postgres database. Any provider works — Neon, Vercel Postgres,
   Supabase, or a local server.
2. Copy `.env.example` to `.env.local` and put your connection string in
   `DATABASE_URL`.
3. Create the tables and load the sample data:

   ```bash
   npm run db:setup
   ```

   Pass `-- --no-seed` to create the schema without the sample rows. Re-running
   the setup drops the existing tables, so it starts clean each time.

4. Start the app:

   ```bash
   npm run dev
   ```

Then open http://localhost:3000.

Other scripts: `npm run build`, `npm start`, `npm run lint`.

## Deploying

The app is stateless — everything lives in Postgres — so it runs on serverless
hosts. Set `DATABASE_URL` in the host's environment variables (on Vercel:
Project → Settings → Environment Variables), and run `npm run db:setup` once
against that database before the first visit.

## What it does

- **Dashboard** (`/`) — totals, share of waste diverted from landfill, bins at or
  above 80% capacity, and recent deposits.
- **Bins** (`/bins`) — log waste into a bin, add bins for a customer, see fill
  levels, request a collection.
- **Pickups** (`/pickups`) — mark a pickup collected (which empties the bin and
  records the weight) or cancel it; completed and cancelled pickups move to history.
- **Customers** (`/customers`) — add customers and see what each one owes.

## Rules the app enforces

- A bin only accepts the waste type it was created for.
- A deposit that would exceed the bin's capacity is rejected, with the free space
  reported back in the form.
- A bin at or above **80%** full is flagged for collection; "Request all due
  pickups" raises one request per full bin.
- A bin can only have one pickup pending at a time — enforced in the database by a
  partial unique index, not just in application code.
- Completing a pickup records what was in the bin and resets it to empty.
- Charges are per kilogram deposited: general $0.35, recyclable $0.10,
  organic $0.15, hazardous $1.20.

Rates and the collection threshold live in [src/lib/domain.ts](src/lib/domain.ts);
the table definitions and constraints are in [db/schema.sql](db/schema.sql).

## Project structure

```
db/
  schema.sql          tables, constraints, id sequences
  seed.sql            sample customers, bins and deposits
scripts/
  setup-db.mjs        runs schema.sql and seed.sql against DATABASE_URL
src/
  app/
    page.tsx          dashboard
    bins/page.tsx     bins + deposit and bin forms
    pickups/page.tsx  pending pickups and history
    customers/page.tsx  customers and charges
    actions.ts        server actions used by every form
  components/         forms, tables, badges, fill bars
  lib/
    types.ts          data shapes
    domain.ts         rates, fill levels, totals, invoices (pure functions)
    db.ts             connection pool and transaction helper
    store.ts          every query, and the rules around them
```

Pages are Server Components that read through `store.ts`; every mutation goes
through a Server Action in `src/app/actions.ts`, which revalidates the affected
routes. Mutations that read-then-write (logging waste, completing a pickup) run in
a transaction with the bin row locked, so concurrent submissions can't overfill a
bin or double-collect. Expected failures (a full bin, a bad weight) are thrown as
`DomainError` and shown next to the form instead of crashing the page.
