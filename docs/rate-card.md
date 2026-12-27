# Rate card (prices that move)

Quotation rates are commercial numbers: steel, sheeting and labour move, so a rate typed
into code is wrong a few months later. The rate card fixes that by keeping the prices in one
dated file that the site publishes and the backend reads, and by having the AI refresh it
from market inputs instead of someone remembering to.

## The file

`rates.json` (repo root, served at <https://standardpetro.in/rates.json>)

```json
{
  "gstRate": 0.18,
  "status": "base",              // "base" until the owner confirms, then "confirmed", "ai" after a refresh
  "effectiveFrom": "2026-12-27", // the date these rates apply from; shown on the quotation
  "updatedAt": "2026-12-27T13:45:00+05:30",
  "updatedBy": "seed",           // "seed" | "owner" | "ai-market-refresh"
  "items": {
    "structure": { "description": "...", "unit": "SQM", "rate": 1450 },
    "sheeting":  { ... }, "ceiling": { ... },
    "fascia":    { ... }, "gutter":  { ... }, "civil": { ... }
  },
  "inputs":  { "steel": { "unit": "INR/kg", "value": 0, "asOn": "..." }, ... },
  "build":   { "structure": { "per": { "steel": 25, "labour": 0.1 }, "fixed": { "paint": 80 }, "margin": 0.15 }, ... },
  "marketCheck": { "benchmark": "canopy Rs 4,500-6,500/sqm + GST", "ourTotalPerSqm": 3689 },
  "history": [ { "from": "2026-12-27", "by": "ai-market-refresh", "changes": { "structure": "+3.2%" } } ]
}
```

Editing this file is the only way a price changes. It is a static file, so a commit is live
in about twenty seconds. Because it is public, anyone can read the rates; the public
quotation form already shows the full breakdown, so this exposes nothing new.

## What the backend has to do (one change, in the Base44 app)

The backend currently hard-codes the six rates and ignores overrides (verified: posting
`rates`, `rateCard`, `lineItems` or `gstRate` to `quoteCalculate` returns the same totals).
So the pricing has to read the card:

1. `quoteCalculate` fetches `https://standardpetro.in/rates.json` (cache it for about
   fifteen minutes), multiplies the quantities by `items.<key>.rate`, and uses `gstRate`.
2. It returns `ratesAsOn: <effectiveFrom>` and `rateStatus: <status>` alongside the totals,
   so every page and the PDF can print "Rates as on 27 Dec 2026".
3. If the fetch fails, it falls back to the last rates it used. A quotation must never fail
   because a price feed is down.
4. `quoteCreate` stores `ratesAsOn` on the record, so an old quotation keeps showing the
   rate date it was made with.

Until that lands, the site keeps using the backend's own numbers and this file is only a
record of what the rates should be.

### Message to paste into the Base44 backend agent (apps-agent-114e3a85)

> Change `quoteCalculate` so the six component rates and the GST rate come from
> `https://standardpetro.in/rates.json` instead of being hard-coded. Read `items.structure`,
> `items.sheeting`, `items.ceiling`, `items.fascia`, `items.gutter`, `items.civil` (each has
> `rate` and `unit`) and `gstRate`. Cache the file for 15 minutes. Keep the existing
> quantity maths (area, perimeter, column count) and the existing line item descriptions.
> Return `ratesAsOn` (`effectiveFrom` from the file) and `rateStatus` (`status`) in the
> response. If the fetch fails, fall back to the last known rates so a quotation never
> fails. Also store `ratesAsOn` on the quotation record in `quoteCreate`, and keep
> `quoteConfig` unchanged.

## How the AI refresh works

A monthly workflow in the owner's Superagent ("Monthly rate card refresh", 1st of the month
at 09:00 IST) re-checks the market inputs, scales the rates by how much those inputs moved,
writes the new card, and pushes it. `build` in the file is the cost model it uses: how many kg, sqm or days of each input go
into one unit of a line, the fixed consumables, and the margin. Those quantities are a first
cut and the owner can correct them. Rules it follows:

- It never invents a rate from scratch: the published rate is always the build-up in the
  file times today's verified input prices. Only the inputs move.
- A move under 2 percent is not worth a new card; it leaves the file alone.
- It records every change in `history` with the inputs and their source, so any price can be
  explained later.
- It flips `status` to `"ai"` and never overwrites `confirmedByOwner: true` with a guess.

## What the first AI check found (27 Dec 2026)

At today's inputs (steel Rs 60/kg, GI sheet Rs 300/sqm, labour Rs 1,000/day) the build-up
prices the six lines at 1,985 / 450 / 320 / 1,160 / 485 / 495. The backend still quotes
1,450 / 320 / 260 / 1,100 / 450 / 380, so a 20 x 12 canopy is being priced about 23 percent
below what the materials and labour now cost. The owner needs to confirm or correct the
quantities in `build` before this card goes live.

The owner can override at any time by editing `rates.json` and setting
`"updatedBy": "owner"`, `"status": "confirmed"`.
