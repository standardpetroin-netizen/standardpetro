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
  "status": "market",
  "effectiveFrom": "2026-12-27",
  "market": {
    "packageRatePerSqm": 4500,        // market price per sqm for a complete canopy
    "rangePerSqm": [4500, 6500],
    "basis": "quotes and dates the rate came from"
  },
  "base":   { "rates": { ... } },     // the owner's own rates, kept for proportion
  "items":  { "structure": { "rate": 2310, "unit": "SQM" }, ... },
  "check":  { "perSqm": 4499, "basePerSqm": 2823 },
  "history": [ ... ]
}
```

The card follows the market, not a cost model: `market.packageRatePerSqm` is what a complete
petrol pump canopy sells for per square metre, and the six line rates are the owner's own
proportions scaled so a 240 sqm canopy with 64 rmt of fascia and gutter totals exactly that
market rate. Nothing else moves the price.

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
at 09:00 IST) re-checks the market and rescales the card. Rules it follows:

- It only ever follows the market. It collects at least three independent published quotes
  for a complete canopy per sqm, keeps the source and date, and uses the lowest verified
  full-scope quote so the card stays competitive.
- A move under 2 percent is not worth a new card; it leaves the file alone.
- It never invents a rate from a cost model, and it never changes `base.rates`, so the
  owner's proportions survive every refresh.
- It records every change in `history`, so any price can be explained later.

## What the market check found (27 Dec 2026)

Market: Rs 4,500-6,500 per sqm plus GST for a complete canopy (VD Fabricon Indore
Rs 4,500/sqm, Star PEB Rs 5,000/sqm, petrolpumpcanop.com Rs 6,500/sqm). The owner's card
totalled Rs 2,823/sqm, about 37 percent under the cheapest verified quote, so the card is now
set to Rs 4,500/sqm with the same proportions: 2,310 / 510 / 415 / 1,755 / 715 / 605. A
20 x 12 canopy comes to Rs 10,79,680 plus Rs 1,94,342 GST, Rs 12,74,022 in all.

The owner can override at any time by editing `rates.json` and setting
`"updatedBy": "owner"`, `"status": "confirmed"`.
