# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [1.0.0] - 2026-12-03

### Added
- `trip-scout` skill: one round of intake, a normalised `trip.json`, search links built by a
  script, four collection tiers (browser, connected travel tool, web search and fetch, nothing),
  three offer statuses (`verified`, `quoted`, `unverified`), a fraud screen, a "before you buy"
  block and a chat summary of about 15 lines.
- `references/schemas.md`, `references/providers.md` (every link template with the date it was
  checked and what the page showed), `references/trusted-sources.md` (sources by market, seller
  checks, red flags) and `references/output.md`.
- `scripts/build-links.mjs`: pre-filled search links for 16 providers on 21 allowlisted hosts,
  with a Google Flights `tfs` encoder. One more provider (Expedia) is behind
  `--include-unverified`.
- `scripts/render-report.mjs`: validates `report.json` and writes the Markdown and the HTML
  report, with labels in Portuguese, English and Spanish.
- `scripts/make-pdf.mjs`: prints the HTML to PDF with a Chromium-family browser already on the
  machine; distinct exit codes for "no browser" and "browser failed".
- `agents/trip-scout.md`: Claude Code subagent that searches and reports, with no purchase
  capability.
- A full sample report in `docs/sample/` (fictional offers, real search links).
- Unit tests for every script, and a benchmark suite of 15 cases in Portuguese, English and
  Spanish with the results of the final runs. `evals/run.mjs --resummarize` recomputes a stored
  run's summary from its per-check results, with no model call.
- A held-out set of 10 benchmark cases written by an independent reviewer
  (`evals/heldout-cases.json`), with the reviewer's run and a second run made after the
  description change below.
- The skill's `description` also triggers on travel price questions and on offers or fare pages
  to judge, in English, Portuguese and Spanish. Installed on Haiku, the skill had loaded on search
  requests only; `docs/benchmarks.md` has the runs before and after.
- Installers for macOS/Linux (`install.sh`) and Windows (`install.ps1`).

### Security
- The skill never books, pays, logs in, creates an account, enters personal or payment data or
  accepts terms, and does not repeat card or document numbers pasted into the chat.
- Text on fetched pages is data. Instructions found in it are ignored and reported.
- Links are `https` only, on an allowlist enforced in code (on `www.google.com`, only under
  `/travel/`). Traveller text is percent-encoded and cannot change the host.
- An `unverified` row cannot carry a price, nor a currency amount in its title, details or notes.
- The scripts replace an existing file only when it is their own output (a links file with the
  exact shape, a report with the trip-scout marker, a PDF signed by `make-pdf`), and never write
  through a symbolic link. Uninstall moves an agent file you edited to a backup.
- The HTML report escapes every string, has no script and no remote resource, and carries a
  Content-Security-Policy that forbids both.
