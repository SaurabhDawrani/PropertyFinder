# PropWorth prototype: Town Square, Dubai

**Live prototype:** https://saurabhdawrani.github.io/PropertyFinder/

A clickable, mobile-first prototype for the Property Finder Product Builder challenge (Senior, Buy). It extends PropWorth from "what is my home worth?" to "what is mine, and what is worth doing?", for owners and for renters who want to buy. The reasoning behind it is in [ONE-PAGER.md](ONE-PAGER.md).

## The two flows

**Owner** ("I own", the default on the first screen)

1. Type a building. Then home type, size (or a custom size), and optionally parking, balcony, view and anything else, each appearing once the one above is filled.
2. **Value:** one figure and a range, recent sales in the building, and "Does your home have something special?" where the owner taps or describes what the records cannot see. Each adjustment shows its percentage and can be changed by the owner. It ends with "What you can do now": two actions drawn from this month's sale and lease records (check the home loan, sell it).
3. **What is yours:** price paid and loan, pre-filled with what was typical for that home at that time.
4. **Home statement:** what this month's payment did, the owner's share, the one thing worth doing (switch loan, raise rent, move up, sell) with its gap, cost and payback, the market in Town Square, and a safety check.
5. **Sell:** asking price with a private margin, whether now is a good time, what the owner would walk away with, then three ways to sell, ending in a hand-off to an agent.
6. **Rent it out:** likely rent from Ejari leases in the building, the return on the home, and a hand-off to an agent to find a tenant.
7. **My homes:** a wallet for up to three homes, with the total value, how much of it is the owner's, the gain on what they paid with the compounded yearly return, and which homes have an action open. Each home has a "Sell this home" button that opens the selling flow for it. It opens with three example homes so the summary can be seen without setting one up.

**Renter** ("I rent" on the first screen)

What the home they rent is worth, rent against the cost of owning it, cash needed and months to go, whether their renewal is fair, homes in reach, a bank-valuation check before agreeing a price, and a plan timed to their lease end. "I have bought" carries them into the owner flow. They can also compare what the same home type rents for across Town Square and ask an agent about homes to rent.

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

**How the value is built.** Each home is valued three ways, each corrected against real sale prices and then weighted by how close it came:

| Approach | Method | Weight |
|---|---|---|
| Similar sales | Median price per sq ft of sales in the same building and bedroom count over 180 days | 34% |
| Rent | Yearly Ejari rent times the price-to-rent multiple for that home type | 40% |
| A new one | Off-plan price per sq ft in the community, times the resale-to-new ratio | 26% |

Corrections and weights were set on January to June 2026 sales and tested on July to December: the weighted value landed within 10% of the real sale price for 76% of homes, with a typical miss of 5.1%.

**The range.** It is the middle-half spread of similar sales, capped so the top is never more than 10% above the bottom, and it follows the owner's adjusted value. With a typical miss of 5.1%, slightly fewer than half of real sales would land inside a band that narrow, so it reads as more precise than the method is. A "High confidence" badge is shown only when the building has eight or more recent sales of that home type.

## What is mocked or illustrative

- **Unit numbers.** DLD publishes none, so a home is identified by building, bedrooms and size.
- **Interest rates.** The owner's rate, the best available rate and the rate after a fixed period are illustrative constants.
- **Detail adjustments.** The effect of parking, balcony, view, floor and condition on the value is a fixed rule, not learned from data. The owner can change each figure between minus 10% and plus 10%, and details can move a value by at most 15% in total.
- **Reading what the owner writes.** Custom entries and the "something special" box are read by keyword rules that stand in for a language model. A real version would send the text to a model through Property Finder's servers; a public static page cannot hold the key for that.
- **"What owners and renters say".** Illustrative stories, not customer testimonials: the feature has no users yet. Names and faces are placeholders, and a line under the banner says so. The figures in them come from real sale and lease records or the app's own sums.
- **The three homes in "My homes".** Examples placed there so the wallet is not empty: one with a loan, one let out, one owned outright. Their values and rents are real; who owns them is not.
- **Buyers for your home.** The count of renters who could afford a home is derived from its price band, not from real users.
- **Agents, Mortgage Finder, posting a home, alerts.** Shown as screens; nothing is sent.
- **Selling costs.** The walk-away figure uses a 2% agent fee plus VAT, the capped bank settlement fee and a round AED 1,000 for the developer's clearance. Unpaid service charges and final bills are named but not counted.
- **Service charges.** Not included; DLD publishes them per building and that dataset was not loaded.
- **Sale-to-loan pairing.** DLD does not link a sale to its home loan. They are paired here when a loan is registered the same day, in the same area, for the same size.

## What is missing, and what it would need

- **Live listings scored against the value,** for real good-deal alerts: needs Property Finder's listing feed.
- **A real language model** behind the free-text box, and adjustment sizes learned from sale prices instead of fixed rules.
- **Real loan balances and rates:** needs the owner's input or a bank connection through Mortgage Finder.
- **Lending limits by income:** the "what you can buy" figure uses cash only.
- **Unit-level detail and verified ownership:** needs the owner's corrections and a check through Dubai REST.
- **A tenant check on a home being bought:** designed, not built.
- **More than one community and more than one year** for the valuation test.

## Regenerating the data

`scripts/build_data.py` rebuilds `data.js` from the three source files:

```bash
python3 scripts/build_data.py <dld-2026.csv> <data-dubai-transactions-part1.csv> <data-dubai-rent-contracts-part1.csv> data.js
```

The raw files are not in this repository because of their size (about 1.1 GB together).
