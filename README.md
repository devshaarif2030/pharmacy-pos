# Pharmacy POS

Point of sale and stock for a medical store: counter billing, receipts, returns, cash shifts, and batch and expiry tracking with FEFO, so the box that expires first is sold first.

**Live demo:** https://devshaarif-pharmacy-pos.vercel.app (pick a role, no sign-up. Demo data only, resets every night, then fresh fictional bills are added through the day.)

![POS](docs/01-pos.jpg)

![Dashboard](docs/04-dashboard.jpg)

## The problem

A neighbourhood medical store sells by the box, the strip and the single tablet. Most small stores run on a register book, a basic billing app that does not know batches, or a heavy ERP built for chains. The result: expired strips are found on the shelf too late, the cashier gives a discount nobody approved, cash in the drawer does not match at night, and reordering happens when the shelf is already empty.

This app covers what a single store needs at the counter and in the store room, with the rules enforced in the database.

## Who does what

| Role | Can do |
|---|---|
| **Owner** | Everything. Changes prices and items, any discount, returns on old bills, credit over limit. |
| **Pharmacist** | Billing, prescription and controlled medicines, price override, returns, receiving stock. |
| **Cashier** | Counter billing with up to 5% discount, same-day returns, own cash shift. Cannot sell controlled medicines. |
| **Store keeper** | Receives deliveries, stock counts and adjustments, reorder list. No billing. |

The demo has one-click logins for Owner, Cashier and Store keeper.

## What it does

**Counter**
- **POS.** Search by name, generic or rack, or scan a barcode. Sell a full box, a strip or loose tablets; the price comes from the box price. Line and bill discount, cash, card, store credit or split payment, with change worked out. Hold a bill and serve the next customer. Keyboard: F2 search, F8 hold, F9 pay.
- **FEFO at the counter.** Each bill line is taken from the batch that expires first, split across batches when needed. Expired batches are never sold.
- **Prescription rules.** Rx items need doctor and patient name on the bill. Controlled medicines can only be sold by the pharmacist or owner.
- **Receipts.** 80 mm thermal receipt, print or save as PDF.
- **Returns.** Partial returns against the original bill. Stock goes back to the same batch, the refund keeps the bill discount in proportion.
- **Cash shifts.** Open with the cash in the drawer, close with a count. The app shows expected cash and records any short or extra amount.
- **Credit customers.** Credit limit per customer; going over it needs the owner.

**Store room**
- **Stock by batch.** Every delivery is a batch with its own batch number, expiry date and cost.
- **Expiry runway.** Stock value that is expired, expiring in 30, 60 and 90 days, plus an "act now" list.
- **Reorder list that writes itself.** Items at or below their reorder point, grouped by supplier, with a suggested quantity from the last 30 days of sales and the supplier's lead time. CSV or PDF.
- **Adjustments and counts** with a reason, and an **audit log** of every stock change that is never edited or deleted.

| Sales by payment | Cash shift |
|---|---|
| ![Sales](docs/02-sales.jpg) | ![Shift](docs/03-shift.jpg) |

## How it is built

- **Next.js 16** (App Router, Server Components, Server Actions) + TypeScript + Tailwind CSS 4, Geist font
- **Supabase**: Postgres, Auth and Row Level Security
- **Vercel** for hosting

The rules live in Postgres, not only in the UI:

- Every stock and money change goes through a database function: `create_sale`, `return_sale`, `open_shift`, `close_shift`, `receive_stock`, `adjust_stock`. Each runs in one transaction and locks the batch rows it touches, so two counters billing the same item at the same time cannot oversell a batch.
- Role checks, discount limits, Rx and controlled rules, credit limits and "payment must match the total" are checked inside those functions, so a modified browser cannot skip them.
- Row Level Security: signed-in users can read; nobody can write to batches, movements, sales or shifts directly.
- Each sale line stores the batch cost at the time of sale, so profit reports use real cost.
- `src/lib/pos/cart.ts` and `src/lib/stock/engine.ts` mirror the same rules for the screen, with unit tests.

## Run it yourself

1. Create a Supabase project. In the SQL editor run the files in `supabase/migrations/` in order (`0001` to `0011`, skipping `0003` if you do not want demo data).
2. Optional demo data: run `supabase/demo-users.sql` (set a password first), then `0003_demo_data.sql`, `0007_store_pricing.sql` and `select public.reset_demo();`.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key (and `DEMO_PASSWORD` if you use the demo accounts).
4. Install and run:

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # cart and stock engine tests
```

On Vercel, `vercel.json` runs a daily cron on `/api/keepalive`. It makes one tiny read so a free Supabase project is not paused for inactivity.

`0011_daily_demo_bills.sql` uses pg_cron so the demo never looks empty: after the 03:00 UTC reset it rings up 6 fictional bills as the demo cashier, then 2 more every hour until 20:50 UTC. Skip it for a real store.

No secrets are committed. The publishable key is safe in the browser because RLS protects the data.

## Next

Purchase invoices with bonus and trade price, purchase and expiry returns to suppliers, supplier ledger, customer payments, and reports (daily sales, profit, fast and slow movers, expiry, valuation).

## Demo data

The store, items, suppliers, customers, batch numbers, barcodes and all figures are fictional and generated for this demo. Generic medicine names only.

---

Built by [DevShaarif](https://devshaarif.com).
