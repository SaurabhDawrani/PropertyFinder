# PropWorth prototype: Town Square, Dubai

**Live prototype:** https://saurabhdawrani.github.io/PropertyFinder/

A clickable, mobile-first prototype for the Property Finder Product Builder challenge (Senior, Buy). It extends PropWorth from "what is my home worth?" to "what is mine, and what is worth doing?", for owners and for renters who want to buy.

- **Owner flow:** type your building, choose the home type and size (optionally parking, balcony, view and anything else in your own words), see what the home is worth (one figure and a range, built three ways and weighted), adjust it for what the records cannot see, then open a monthly home statement with the opportunities worth acting on, a wallet for up to three homes, and a one-tap hand-off to an agent or to Mortgage Finder.
- **Renter flow** (the "I rent" switch on the first screen): what the home you rent is worth, rent against owning, cash needed, whether your renewal is fair, homes in reach, and a plan timed to your lease end. Buying carries you into the owner flow.

The reasoning behind it is in [ONE-PAGER.md](ONE-PAGER.md).

## Run it

No build step and no dependencies. Either open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` on a phone-sized screen.

## What is real

Everything about Town Square homes comes from public records:

| Data | Source | Used for |
|---|---|---|
| Every 2026 sale, loan registration and off-plan sale in Town Square | [DLD open data](https://dubailand.gov.ae/en/open-data/real-estate-data/), downloaded 12 December 2026 | Recent sales, similar-sales value, the price of a new equivalent, buyers using a loan |
| Sales from 2021 to 2026 | [data.dubai Real Estate Transactions](https://data.dubai/en/l/470061), part 1 of 2 (an even half of every month) | Price history, outlook, last year's comparison |
| 2025 and 2026 leases | [data.dubai Rent Contracts (Ejari)](https://data.dubai/en/l/468586), part 1 of 11 | Rents by home type, new against renewed |
| Purchase fees, rent-increase bands | DLD fee schedule; Decree 43 of 2013 | Cash needed; "is my renewal fair?" |

DLD lists Town Square under two area names, `TOWN SQUARE` and `Al Yelayiss 2`; both are included.

**How the value is built.** Each home type is valued three ways, each corrected against real sale prices and then weighted by how close it came:

| Approach | Method | Weight |
|---|---|---|
| Similar sales | Median price per sq ft of sales in the same building and bedroom count over 180 days | 34% |
| Rent | Yearly Ejari rent times the price-to-rent multiple for that home type | 40% |
| A new one | Off-plan price per sq ft in the community, times the resale-to-new ratio | 26% |

The range shown is the middle-half spread of similar sales, capped so the top is never more than 10% above the bottom, and it is centred on the owner's adjusted value. With a typical miss of 5.1%, slightly fewer than half of real sales would land inside a band that narrow; it reads as more precise than the method is.

Corrections and weights were set on January to June 2026 sales and tested on July to December: the weighted value landed within 10% of the real sale price for 76% of homes, with a typical miss of 5.1%.

## What is mocked or illustrative

- **Unit numbers.** DLD publishes no unit numbers, so a home is identified by building, bedrooms and size. Choosing a home type picks the middle size sold in that building; the exact size can be changed on the value screen.
- **Interest rates.** The owner's rate, the best available rate and the rate after a fixed period are illustrative constants.
- **"What owners and renters say" on the first screen.** These are sample stories, not customer testimonials: the feature has no users yet. Names and faces are placeholders, each card is tagged "Sample", and the figures in them come from real sale and lease records or the app's own sums.
- **Reading what the owner writes.** Custom entries and the "anything else" box are read by keyword rules that stand in for a language model. A real version would send the text to a model through Property Finder's backend; a public static page cannot hold the key for that.
- **Detail adjustments.** The effect of parking, balcony, view, floor and condition on the value is a simple fixed rule, not learned from data.
- **Buyers for your home.** The count of renters who could afford a home is derived from its price band, not from real users.
- **Agents, Mortgage Finder, posting a home, alerts.** Shown as screens; nothing is sent.
- **The owner's own figures.** Each adjustment can be nudged up or down by the owner, between minus 10% and plus 10%; the total still cannot move a home beyond its range. On the sell screen the owner can add a private margin to the asking price.
- **Selling costs.** The walk-away figure uses a 2% agent fee plus VAT, the capped bank settlement fee and a round AED 1,000 for the developer's clearance. Unpaid service charges and final bills are named but not counted.
- **Service charges.** Not included; DLD publishes them per building and that dataset was not loaded.
- **Sale-to-loan pairing.** DLD does not link a sale to its home loan. They are paired here when a loan is registered the same day, in the same area, for the same size.

## What is missing, and what it would need

- **Live listings scored against the value,** for real good-deal alerts: needs Property Finder's listing feed.
- **Real loan balances and rates:** needs the owner's input or a bank connection through Mortgage Finder.
- **Lending limits by income:** the "what you can buy" figure uses cash only.
- **Unit-level detail and verified ownership:** needs the owner's corrections and a check through Dubai REST.
- **A tenant check and a seller's net-cash view** before a deal: designed, not built.
- **More than one community and more than one year** for the valuation test.

## Regenerating the data

`scripts/build_data.py` rebuilds `data.js` from the three source files:

```bash
python3 scripts/build_data.py <dld-2026.csv> <data-dubai-transactions-part1.csv> <data-dubai-rent-contracts-part1.csv> data.js
```

The raw files are not in this repository because of their size (about 1.1 GB together).
