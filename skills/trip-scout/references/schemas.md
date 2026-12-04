# Schemas: trip.json and report.json

Both files are validated by the scripts. Unknown fields are rejected at every level, so a typo
fails loudly instead of being ignored. Neither file has a place for a passenger name, a document,
an e-mail, a phone or a card: do not add one.

## trip.json

| Field | Type | Required | Notes |
|---|---|---|---|
| `scope` | `flights`, `lodging`, `flights+lodging`, `package` | yes | `package` also builds flight and lodging links, for the comparison |
| `origin` | `{ name, iata, country }` | when the scope has flights | `iata`: three capital letters, airport or city code |
| `destination` | `{ name, iata, country }` | yes | `iata` required when the scope has flights; `country` is an optional two-letter code |
| `depart` | `YYYY-MM-DD` | yes | not in the past, at most 730 days ahead; it is the check-in date for stays |
| `return` | `YYYY-MM-DD` | for lodging and packages | omit for a one-way flight; it is the check-out date |
| `flex_days` | integer 0 to 7 | no | how far the dates may move; recorded in the report, the links use the exact dates |
| `travellers` | `{ adults, children_ages }` | yes | `adults` 1 to 9; `children_ages` is a list of ages 0 to 17; nine travellers at most; one child under 2 per adult |
| `rooms` | integer 1 to 8 | no | default 1 |
| `cabin` | `economy`, `premium_economy`, `business`, `first` | no | default `economy` |
| `max_stops` | 0, 1, 2 or `null` | no | default `null` (any) |
| `checked_bags` | integer 0 to 4 | no | default 0; no site takes it in a link, so it is a filter to apply on the page |
| `budget` | `{ amount, per }` | no | `per`: `total` (default) or `person`; shown in the report, not sent to any site |
| `currency` | three-letter ISO code | yes | `BRL`, `USD`, `EUR` |
| `locale` | `pt-BR`, `en`, `es` | yes | language of links, notes and report |
| `market` | two-letter country code | no | default `BR` for pt-BR, `US` for en, `ES` for es; decides regional sellers |
| `lodging` | `{ type, stars_min, area, free_cancellation }` | no | `type`: `any`, `hotel`, `apartment`; `stars_min` 1 to 5; these are filters to apply on the page |
| `assumptions` | list of short strings | no | one sentence per default you chose, in the user's language; at most 20 |

Names are at most 80 characters and may not contain control characters.

```json
{
  "scope": "package",
  "origin": { "name": "São Paulo", "iata": "GRU", "country": "BR" },
  "destination": { "name": "Lisboa", "iata": "LIS", "country": "PT" },
  "depart": "2027-03-10",
  "return": "2027-03-20",
  "travellers": { "adults": 2, "children_ages": [7] },
  "currency": "BRL",
  "locale": "pt-BR",
  "assumptions": ["Classe econômica, porque a cabine não foi informada."]
}
```

## report.json

Top level:

| Field | Type | Required | Notes |
|---|---|---|---|
| `schema` | `1` | yes | |
| `generated_at` | ISO timestamp with a zone | yes | the snapshot time, e.g. `2026-12-03T17:40:00-03:00` |
| `timezone` | IANA zone name | no | times in the report are shown in this zone; default UTC; a name the system does not know is refused |
| `sample` | boolean | no | `true` only for demonstration data; adds a ribbon and a tag beside every price |
| `tier` | `A`, `B`, `C`, `D` | yes | how prices were collected; `D` forbids any priced row |
| `tier_note` | string | no | what limited the run |
| `trip` | the trip.json object | yes | validated again, against the date in `generated_at` |
| `picks` | list of `{ label, offer_id, why }` | no | `label`: `cheapest`, `fastest`, `best_value`, `most_flexible`, `best_located`; never an unverified row |
| `flights`, `lodging`, `packages` | lists of offers | no | at most 40 each |
| `comparison` | `{ package_offer_id, flight_offer_id, lodging_offer_id, note }` or `null` | no | all three rows must be `verified` with `basis: "total"` and in one currency; the script does the sum |
| `not_recommended` | list of `{ title, seller, url, price_claimed, reasons }` | no | at least one reason each; `url` optional |
| `search_links` | the `links` array from `links.json`, unchanged | no | every URL must be on the provider allowlist |
| `before_you_buy` | list of `{ text, source_name, source_url, read_at }` | no | `read_at` only when the page was read in this run |
| `sources` | list of `{ name, url, seen_at, note }` | no | every page that fed a row |
| `not_verified` | list of strings | no | what could not be confirmed, one line each |

Offer:

| Field | Type | Notes |
|---|---|---|
| `id` | short lower-case id, unique in the report | `f1`, `h2`, `p1` |
| `provider` | string | who sells or lists it |
| `title` | string | what it is, as the page describes it |
| `details` | up to 8 strings | times, stops, room, board, cancellation: only what the page says |
| `price` | `{ amount, currency, basis, taxes_included }` or `null` | `basis`: `total`, `per_person`, `per_night`; `taxes_included`: `true`, `false`, or `null` for "not stated" |
| `status` | `verified`, `quoted`, `unverified` | see the table in SKILL.md |
| `url` | absolute `https` URL | the page where the reader sees this offer |
| `seen_at` | ISO timestamp with a zone | required unless the row is `unverified` |
| `quoted_by` | string | required when the status is `quoted` |
| `notes` | string | a caveat, shown in italics |

What the validator refuses, with the reason it prints:

- an `unverified` row with a price, or with a currency amount in its `title`, `details` or `notes`
  (a currency symbol, code or name next to a number);
- a `verified` or `quoted` row without a price or without `seen_at`; a `quoted` row without `quoted_by`;
- a pick or a comparison that points to a row that does not exist, is unverified, or (comparison) is not a verified total;
- a comparison whose three prices are not in the same currency;
- a `timezone` that is not a known IANA zone; a search link whose `verified` is neither a `YYYY-MM-DD` date nor `null`;
- tier `D` with any priced row;
- any link that is not `https`, has credentials, or carries a quote, a bracket or a space;
- a search link whose host is not on the allowlist, or on `www.google.com` outside `/travel/`;
- duplicate offer ids, unknown fields, names and titles longer than 200 characters, sentences (notes, reasons, advice) longer than 600.

A minimal valid report (tier D: nothing could be read, so every row is a link without a price):

```json
{
  "schema": 1,
  "generated_at": "2026-12-03T17:40:00-03:00",
  "timezone": "America/Sao_Paulo",
  "tier": "D",
  "tier_note": "No browser or web tool in this session.",
  "trip": { "scope": "flights", "origin": { "name": "São Paulo", "iata": "GRU" },
            "destination": { "name": "Lisboa", "iata": "LIS" }, "depart": "2027-03-10", "return": "2027-03-20",
            "travellers": { "adults": 2 }, "currency": "BRL", "locale": "pt-BR" },
  "flights": [
    { "id": "f1", "provider": "Google Flights", "title": "GRU → LIS, 10 a 20 de março", "price": null,
      "status": "unverified", "url": "<the google-flights url from links.json>" }
  ],
  "search_links": ["<every entry of links.json, unchanged>"],
  "not_verified": ["Nenhum preço foi lido: esta sessão não tem navegador nem busca na web."]
}
```

A priced row, for comparison:

```json
{ "id": "f2", "provider": "KAYAK", "title": "GRU → LIS, 1 stop in MAD",
  "details": ["Out 10 Mar 15:05, arrives 06:50 (+1)", "Carry-on only"],
  "price": { "amount": 13260, "currency": "BRL", "basis": "total", "taxes_included": true },
  "status": "verified", "url": "<the kayak url from links.json>", "seen_at": "2026-12-03T17:32:00-03:00" }
```

A complete report with every section is in the repository at `docs/sample/report.json`.
