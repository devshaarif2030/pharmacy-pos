# Clinic Stock Manager

Medicine stock, batch and expiry tracking for small clinics and pharmacies, with FEFO dispensing and low-stock reorder lists.

**Live demo:** https://clinic-stock-manager.vercel.app (one click, no sign-up. Demo data only, resets every night.)

![Dashboard](docs/02-dashboard.jpg)

## The problem

Most small clinics track medicine in a register book or a spreadsheet. Stock is counted per item, not per batch, so nobody sees that one box expires next month while a newer box is opened first. Expired stock is found on the shelf weeks too late, and reordering happens when a shelf is already empty.

Big pharmacy ERPs solve this, but they are heavy, paid and built for chains. This app does the few things a small clinic actually needs, and nothing else.

## What it does

- **Stock by batch.** Every delivery is a batch with its own batch number, expiry date and cost.
- **FEFO dispensing.** First expiry, first out. When you dispense, the app picks the batch that expires first and shows which box to take. Expired batches are never dispensed. Picking a different batch needs a reason.
- **Expiry runway.** Dashboard shows stock value that is expired, expiring in 30, 60 and 90 days, plus an "act now" list.
- **Reorder list that writes itself.** Items at or below their reorder point, grouped by supplier, with a suggested quantity based on the last 30 days of use and the supplier's lead time. Export to CSV or print to PDF.
- **Adjustments and stock counts.** Damaged, expired write-off, returned, or a counted quantity. Every adjustment needs a reason.
- **Audit log.** Every stock change, who made it and when. Entries are never edited or deleted.
- **Roles.** Admin (clinic owner) manages items and reorder levels. Staff receive and dispense.

| Dispense with FEFO | Reorder list |
|---|---|
| ![Dispense](docs/03-dispense-fefo.jpg) | ![Reorder](docs/04-reorder.jpg) |

## How it is built

- **Next.js 16** (App Router, Server Components, Server Actions) + TypeScript + Tailwind CSS 4, Geist font
- **Supabase**: Postgres, Auth and Row Level Security
- **Vercel** for hosting

Stock rules live in the database, not only in the UI:

- Stock changes go through three Postgres functions: `receive_stock`, `dispense_stock`, `adjust_stock`. Each one runs in a single transaction and locks the batch rows it touches, so two people dispensing at the same time cannot oversell a batch.
- Row Level Security: signed-in users can read; only admins can edit items and suppliers; nobody can write to `batches` or `movements` directly.
- `src/lib/stock/engine.ts` mirrors the same rules (FEFO plan, expiry buckets, reorder quantity) for previews and reports, with unit tests.

Reorder suggestion:

```
suggested = max(standard order qty, ceil(avg daily use (30d) x (lead time + 14 days)) - on hand)
```

## Run it yourself

1. Create a Supabase project. In the SQL editor run, in order:
   `supabase/migrations/0001_schema.sql`, `0002_stock_functions.sql`, `0004_profiles_read.sql`.
2. Optional demo data: run `supabase/demo-users.sql` (set a password first), then `0003_demo_data.sql` and `select public.seed_demo();`.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key (and `DEMO_PASSWORD` if you use the demo accounts).
4. Install and run:

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # stock engine tests
```

No secrets are committed. The publishable key is safe in the browser because RLS protects the data.

## Not in this version

Billing and POS, prescriptions and patient records, barcode scanning, multiple branches, controlled-drug register. Next on the list: a daily email digest of expiring and low stock, and reading batch and expiry from a supplier invoice photo (with a human confirming every line).

## Demo data

The clinic, items, suppliers, batch numbers and all figures in the demo are fictional and generated for this demo. Generic medicine names only.

---

Built by [DevShaarif](https://devshaarif.com).
