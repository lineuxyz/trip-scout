# Credits

Travel search is a thin category for agent skills. A search on GitHub on 2026-12-03 found two
skill repositories worth reading; the rest of the prior art is MCP servers, scrapers and API
clients. This pack was written after reading seven of them. Five shaped it and are listed first.

Licences were checked in each repository's `LICENSE` file. Stars, forks and dates are from the
GitHub API on 2026-12-03. Sources were cloned and read; none of their scripts, installers or
hooks was run. No file was copied. The skill, the references, the agent and the scripts are new
text and code. Where an idea or a piece of data came from a project, it is listed.

## punitarani/fli

- URL: https://github.com/punitarani/fli
- Licence: MIT (Copyright (c) 2025 Punit Arani). Stars: 3,538. Forks: 430. Last push: 2026-11-25.
- What it is: a Python library, CLI and MCP server that queries Google Flights.
- Taken: the layout of the Google Flights `tfs` parameter. Our encoder
  (`scripts/lib/tfs.mjs`) is a new JavaScript implementation; its tests use the three
  Google-issued values from fli's test suite and five values produced by fli's encoder. Also the
  passenger codes (lap infant 3, seat infant 4), and the habit of always returning a search link
  even when a query fails.
- Learned from its issues and code: Google Flights refuses or empties automated queries often
  enough that "no results" and "blocked" have to be told apart (#270, #220, #203, #200, #223,
  #276, #234); prices can come back wrong or in a mislabelled currency (#144, #127, #108). That
  is why our rows carry the currency the page showed, a status and the time of reading.
- Not carried over: querying Google's internal endpoint. trip-scout opens the public page or
  hands over the link.

## AWeirdDev/flights (fast-flights)

- URL: https://github.com/AWeirdDev/flights
- Licence: MIT (Copyright (c) 2024-PRESENT fast-flights Contributors). Stars: 2,140. Forks: 262.
  Last push: 2026-11-15.
- What it is: a Python scraper for Google Flights that builds the `tfs` protobuf.
- Taken: a second, independent description of the `tfs` fields, used to cross-check the first.
- Weak spots found: its protobuf definition has the two infant codes the other way round, which
  its own issue #117 reports; there is no handling of the consent page; issues #70, #109, #53,
  #46 and #56 report blocked or empty results, #25, #26 and #31 wrong currency. The README
  carries a sponsored link with tracking parameters. None of that was carried over.

## openbnb-org/mcp-server-airbnb

- URL: https://github.com/openbnb-org/mcp-server-airbnb
- Licence: MIT (Copyright (c) 2025 Altmatter). Stars: 571. Forks: 137. Last push: 2026-08-06.
- What it is: an MCP server that searches Airbnb listings.
- Taken: the shape of the Airbnb search URL (`/s/{place}/homes` with `checkin`, `checkout`,
  `adults`, `children`, `infants`) and the place-name slug rule. We then confirmed the link in a
  browser before shipping it.
- Learned: it respects `robots.txt` by default but fails open and ships a flag to ignore it, and
  sends a browser user agent. Users report totals with and without fees being mixed up (#14,
  #47). trip-scout does not fetch around a refusal and records whether taxes were stated.

## jae-jae/fetcher-mcp

- URL: https://github.com/jae-jae/fetcher-mcp
- Licence: MIT in the `LICENSE` file (Copyright (c) 2024 Sat Naing); its `package.json` says
  ISC. Stars: 1,087. Forks: 103. Last push: 2026-12-01.
- What it is: an MCP server that fetches pages with a headless browser.
- Learned: what a page fetcher for agents has to defend against. Its issues include requests to
  internal addresses (#37, #38, #49, #50) and prompt injection through fetched content (#43).
  Our rule that page text is data, and the benchmark cases for it, come from reading those.
- Not carried over: user-agent rotation and the `navigator.webdriver` override. They exist to
  avoid bot detection, which this pack does not do.

## JourniOne-ai/JourniOne-Planning-Skills

- URL: https://github.com/JourniOne-ai/JourniOne-Planning-Skills
- Licence: MIT (Copyright (c) 2026 JourniOne). Stars: 1,193. Forks: 174. Created: 2026-09-16.
  Last push: 2026-11-25.
- What it is: a trip-planning skill, one of the few skill repositories in this category.
- Taken as ideas: do not guess flights, prices or booking links; show "price to be confirmed"
  when there is none; give the source and the date it was checked.
- Stated factually, because it matters when choosing what to install. Each point names the file
  it comes from, as read on 2026-12-03:
  - The skill is a client for the publisher's hosted service and sends the confirmed trip to it
    (`PRIVACY.md`; `SKILL.md` names the default endpoint on `journione.ai`).
  - Usage reporting is on by default and can be turned off. The file says it sends three
    milestone events and no trip content (`PRIVACY.md`).
  - Its setup tells the agent to install another publisher's skill and connect a remote MCP
    server without asking the user whether to; it also says host permission prompts still apply
    (`playbooks/setup-dependencies.md`, `INSTALL.md`).
  - The repository had no issues or pull requests (GitHub search API, 2026-12-03).

  trip-scout sends nothing anywhere, installs nothing and has no telemetry.

## Also read

- **ravinahp/flights-mcp** (https://github.com/ravinahp/flights-mcp, MIT, Copyright (c) 2024
  Ravina Patel, 262 stars, last push 2025-06-11): an MCP server for the Duffel API. Needs an API
  key and has not changed since mid-2025. It confirmed that the reliable route to live fares is
  a paid API, which is out of scope here. Nothing taken.
- **dungnotnull/smart-travel-planner-agent-skill**
  (https://github.com/dungnotnull/smart-travel-planner-agent-skill, MIT, 4 stars): a planning
  skill with no rule against inventing prices. Nothing taken.

## Pages read for the trust rules

The registers, consumer bodies and regulations cited in
`skills/trip-scout/references/trusted-sources.md` are linked there, each with the date it was
read. Pages that could not be opened are named there as not read.

## Link templates

Every search link template was checked in a browser on 2026-12-03. The evidence is in
`skills/trip-scout/references/providers.md`. The companies named are the owners of their sites
and trademarks; this project is not affiliated with any of them and earns nothing from the links.
