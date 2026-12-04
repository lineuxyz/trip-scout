# How trip-scout works

English | [Português](how-it-works.pt-BR.md) | [Español](how-it-works.es.md)

## The problem it was built for

Ask an assistant for flights and you often get a tidy table: airline, times, price. If the
assistant had no way to open a travel site, every cell of that table came from memory or from
nowhere. The fare does not exist, the flight number is plausible, and the user finds out at
checkout.

Three things make travel search hard for an agent:

1. Live prices sit behind pages that often refuse automated reads (captcha, human check, 403).
2. A search link is easy to get wrong, and a wrong link opens the wrong dates.
3. The cheapest thing on the internet is sometimes not a ticket at all.

trip-scout answers each one with a rule that can be checked, and moves as much as possible into
scripts so the model has less room to improvise.

## The flow

```mermaid
flowchart TD
    A[User message] --> B{Wants offers found<br>or compared?}
    B -- no, plain question --> C[Answer directly, no files]
    B -- yes --> D{Origin, destination, dates,<br>travellers and scope known?}
    D -- no --> E[Ask for the missing items<br>once, then wait]
    E --> D
    D -- yes --> F[Write trip.json<br>defaults become assumptions]
    F --> G[build-links.mjs<br>validates, builds https links<br>on allowlisted hosts]
    G --> H{Best way to read prices<br>in this session}
    H -- browser --> I[Tier A: open the links,<br>read the result pages]
    H -- connected travel tool --> J[Tier B: query it]
    H -- web search and fetch --> K[Tier C: fetch and search]
    H -- nothing, or all blocked --> L[Tier D: read nothing]
    I --> M[Label each row:<br>verified, quoted or unverified]
    J --> M
    K --> M
    L --> M
    M --> N{Fraud signal<br>on the offer?}
    N -- yes --> O[Not recommended,<br>with the reasons]
    N -- no --> P[Offer tables and picks]
    O --> Q[Write report.json]
    P --> Q
    Q --> R[render-report.mjs<br>validates the honesty rules,<br>writes Markdown and HTML]
    R --> S[make-pdf.mjs<br>prints the HTML with a local browser]
    S --> T[Chat summary, about 15 lines,<br>with the file paths]
```

## Intake: one round, then defaults

Five things are essential: origin (when flights are involved), destination, dates, travellers
with each child's age, and scope. If any is missing, the skill asks for all of them in one
message and waits. If none is missing, it asks nothing.

Everything else has a default: economy, any number of stops, one room, no checked bag. Each
default is written into `trip.json` as an assumption and printed near the top of the report, so
the reader can see what was decided for them.

## Links come from a script

`build-links.mjs` takes `trip.json` and returns one link per provider. It does three jobs the
model should not do by hand:

- It validates the trip. Unknown fields, impossible or past dates, bad airport codes and negative counts
  are rejected, with every problem listed.
- It encodes what a person cannot. Google Flights takes its search as a base64 protobuf in the `tfs` parameter. The
  script has a small encoder for it, tested against values that Google issued.
- It keeps the links contained. Hosts are constants. Text from the traveller is percent-encoded and can only
  land in one path segment or one query value. A final check refuses any URL that is not `https`
  on one of 21 allowlisted hosts. The tests push strings like `Lisboa"><script>` and `evil.com/`
  through every provider and assert that the host never changes.

Each template was opened in a browser on 2026-12-03 and is listed in
[providers.md](../skills/trip-scout/references/providers.md) with what the page showed. One
template (Expedia) could not be confirmed because the site showed a bot check; it is off unless
you pass `--include-unverified`. Package sites did not accept a pre-filled link we could confirm,
so the script gives their search page and says so.

## Four ways to read a price

| Tier | The session has | The best a row can be |
|---|---|---|
| A | a browser tool | `verified` |
| B | a travel search tool the user already connected | `verified` or `quoted` |
| C | web search and page fetch | `verified` for a fetched seller page, `quoted` for snippets |
| D | none of these, or every site refused | `unverified` |

The skill never installs anything to climb a tier, and never works around a refusal. A site that
shows a captcha is recorded as not read, and its link stays in the report for the user to open.

## Three statuses, enforced by the validator

- `verified`: the agent read this price on the seller's or metasearch's page, in this run, for
  these dates and travellers.
- `quoted`: someone else stated it, or it is a "from" price.
- `unverified`: nobody read a price. The row has a link and no number.

`render-report.mjs` refuses a report where an unverified row has a price, or has a currency
amount in its title, details or notes (a currency symbol, code or name next to a number); where a
pick points to an unverified row; where a comparison uses a row that is not a verified total, or
mixes currencies; or where the tier says "nothing was read" and a row has a price anyway. The
scripts do not render a report that fails those checks.

The check reads what the report declares. It cannot tell whether a row marked `verified` was
really read on a page, and a number with no currency beside it in a note is not caught. Those two
depend on the agent following the skill.

## The fraud screen

Sellers on the allowlist and airlines' and hotels' own sites are the default. Anything else has
to be checked against a register (Cadastur and consumidor.gov.br in Brazil, ATOL and ABTA in the
UK, IATA's code check) before it appears as a normal row.

An offer with a red flag goes to a separate "not recommended" block with the reasons: a price
far below every other reading, payment only by Pix or bank transfer to a person, tickets issued
with someone else's miles, open-date promo packages, no company number, contact only through
chat apps. The reasons are stated as what was seen. The skill does not call a company fraudulent.

[trusted-sources.md](../skills/trip-scout/references/trusted-sources.md) has the full list and
the 2023 collapse of 123milhas, from court and government pages that were read. Pages that
could not be opened are named there as not read.

## The report

`report.json` is the only thing the model writes. The scripts turn it into three files:

- a Markdown file, for notes apps and for pasting;
- an HTML page: one file, inline CSS, no script, no remote resource;
- a PDF printed from that page by a Chrome, Chromium, Edge or Brave already on the machine.

The page is designed for A4 first: a cover with the trip facts, a strip of up to three picks, the
assumptions and the status legend, one table per section with an "open offer" link in each row,
the package against separate purchase comparison, the not recommended block, the ready-made
searches, "before you buy" with a source for each item, and the list of pages consulted with the
time each was read. Status chips differ by fill and border, so they read on a black and white
printer. A row never splits across pages.

A complete sample is in [docs/sample](sample/): [PDF](sample/sample-report.pdf),
[HTML](sample/sample-report.html), [Markdown](sample/sample-report.md). The offers in it are
fictional and labelled as such; the search links are real output of the link builder.

If no browser is found, `make-pdf.mjs` exits with code 3 and the skill tells the user that the
HTML is the same document and can be printed to PDF from any browser.

## What it does not do

- It does not book, pay, log in or fill forms.
- It does not find the cheapest fare that exists. It reports the cheapest one that was read, and
  says which sites were read.
- It does not answer visa, health or legal questions from memory. It quotes an official page
  read in the same run, or says the point was not checked and gives the official source.
- It does not keep prices fresh. The report is a snapshot with a time on it.
