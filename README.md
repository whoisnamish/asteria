# Asteria

Every card, budget and currency in one wallet. An iOS-native money app for the web: a black canvas,
warm-grey surfaces, your cards as a real wallet stack, and Asteria green for what's going well.

## What's in it

- **Wallet**: All cards, Credit, Debit, Cash & wallets as a stacked wallet. Tap a card for its month:
  balance or available limit, statement cycle and due date (with days left), and its transactions by day.
- **Spending**: the month as a donut by category, Today and Daily average, how it splits by currency,
  and every transaction by day. Tap the period to switch Expense / Income.
- **Budget**: left to spend, on pace or too fast (with a tick for today), safe to spend per day,
  and each category with its ring.
- **Calendar**: three months of spending as a heatmap.
- **Income**: scholarships, family, salary as coloured bands: received and still to come.
- **Net worth** and **Portfolio**: cash, bank and prepaid cards converted at live rates, plus investments.
- **Overview**: softly tinted tiles that open each page.
- **Add**: paste a bank SMS and see it sorted live, or enter it by hand; add income sources and cards
  (the card shows itself as you type, in the finish you pick).

Phone: three floating buttons (pages, add, overview) and a title menu for sibling pages.
Desktop: a sidebar with every page. Light and dark follow the system, or pick one in Settings.

## Run it

```bash
npm install
npm run dev        # API on :8787, web on :5173 (embedded database, no setup)
npm test
npm run build
```

Production (Vercel): set `DATABASE_URL` (Postgres) and `FOLIO_SECRET` (a long random string; it
encrypts stored keys). Optional: `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, Groww keys. See `.env.example`.

The backend (Express + Postgres/PGlite) parses bank SMS, categorises spending, tracks budgets,
income, balances, investments and push notifications.

Card artwork in `public/cards` belongs to the issuers and is shown to represent your own cards.
