# Waste Management

A small waste management app built with Next.js (App Router, TypeScript, Tailwind).
It tracks customers, their bins, the waste logged into each bin, and the collections
that empty them.

## Running it

```bash
npm run dev
```

Then open http://localhost:3000. On first run the app writes `data/waste-data.json`
with a few sample customers, bins and deposits so the dashboard isn't empty.

Other scripts: `npm run build`, `npm start`, `npm run lint`.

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
- A bin can only have one pickup pending at a time.
- Completing a pickup records what was in the bin and resets it to empty.
- Charges are per kilogram deposited: general $0.35, recyclable $0.10,
  organic $0.15, hazardous $1.20.

Rates and the collection threshold live in [src/lib/domain.ts](src/lib/domain.ts).

## Project structure

```
src/
  app/
    page.tsx            dashboard
    bins/page.tsx       bins + deposit and bin forms
    pickups/page.tsx    pending pickups and history
    customers/page.tsx  customers and charges
    actions.ts          server actions used by every form
  components/           forms, tables, badges, fill bars
  lib/
    types.ts            data shapes
    domain.ts           rates, fill levels, totals, invoices (pure functions)
    store.ts            reads/writes data/waste-data.json, enforces the rules
    seed.ts             sample data for the first run
```

Pages are Server Components that read the store directly; every mutation goes
through a Server Action in `src/app/actions.ts`, which revalidates the affected
routes. Expected failures (a full bin, a bad weight) are thrown as `DomainError`
and shown next to the form instead of crashing the page.

## Data

Everything is stored in one JSON file, `data/waste-data.json` (gitignored). Writes
are serialised so two form submissions can't clobber each other. To start over,
delete the file — it is recreated from the seed on the next page load. Swapping in
a real database means replacing `src/lib/store.ts`; nothing else reads the file.
