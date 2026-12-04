# Output: the three files and the exit codes

Every run that has file access leaves these in the working folder (default `trip-scout-out/`):

| File | Written by | Purpose |
|---|---|---|
| `trip.json` | you | the request, normalised |
| `links.json` | `build-links.mjs` | the search links |
| `report.json` | you | everything that was found: the single source of truth |
| `<slug>.md` | `render-report.mjs` | the report as Markdown, for notes apps and chat |
| `<slug>.html` | `render-report.mjs` | the report as one self-contained page |
| `<slug>.pdf` | `make-pdf.mjs` | the same page, A4, links clickable |

`<slug>` is the destination and the departure date, for example `lisboa-2027-03-10`.

## Order of work

1. Write `trip.json`. Run `build-links.mjs`.
2. Collect. Keep a note of each page read: name, URL, time.
3. Write `report.json`: copy `trip.json` into `trip`, copy the `links` array into `search_links`.
4. Run `render-report.mjs`. If it exits 1, fix `report.json` and run it again.
5. Run `make-pdf.mjs` on the HTML.
6. Give the chat summary with the paths of the files.

## Exit codes

| Script | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| `build-links.mjs` | links written | `trip.json` invalid, every problem listed | usage, unreadable file, not JSON; also when `--out` is refused (see below) | | |
| `render-report.mjs` | `.md` and `.html` written, paths printed as JSON | `report.json` invalid, every problem listed; nothing is written | usage, unreadable file, not JSON; also when an output path is refused (see below) | | |
| `make-pdf.mjs` | PDF written, path printed as JSON | | usage, input missing or not `.html`; also when the output path is refused (see below) | no Chrome, Chromium, Edge or Brave found | the browser ran and left no PDF |

On 3 or 4 the HTML is still complete. Tell the user: "The PDF was not generated on this machine.
Open the HTML file and use Print, Save as PDF: it is the same document." Do not install a
browser, do not look for an online converter, do not upload the report anywhere.

`make-pdf.mjs --find` prints the browser it would use. `TRIP_SCOUT_BROWSER=/path` or
`--browser /path` picks one.

## What a script will overwrite

A script replaces a file only when it wrote that file itself. Otherwise it exits 2 and writes
nothing.

| Output | Replaced only when the file already there |
|---|---|
| `links.json` (`--out`, must end in `.json`) | has exactly the three fields `build-links.mjs` writes, with every link `https` |
| `<slug>.md`, `<slug>.html` | carries the trip-scout report marker that `render-report.mjs` puts in both |
| `<slug>.pdf` (must end in `.pdf`) | carries the signature of `make-pdf.mjs`: the comment line `%trip-scout-report` right before `startxref`. Any other PDF is left alone, whatever its name |

A symbolic link at an output path is always refused, even a dangling one. On this exit 2 the file
in the way belongs to the user: pick another `--out`, `--out-dir` or `--slug`. Never delete or
rename the user's file to make room.

## What the report contains

In this order, with a table of contents that links to each section:

1. Cover: route, dates, travellers, scope, budget, snapshot time.
2. Best picks: up to three cards, each with price, status and an "open offer" link.
3. One line of search preferences: cabin, stops, bags, date flexibility. Then what was assumed, how
   prices were collected (the tier), and the meaning of the three statuses.
4. Flights, lodging and packages: one table each. A row never splits across pages.
5. Package against separate purchase, when all three prices were verified.
6. Offers not recommended, with the reasons.
7. Ready-made searches: every link from `links.json`, what it pre-fills, the date the template
   was checked.
8. Before you buy, each item with its source.
9. What could not be verified.
10. Sources consulted, with the time each page was read.

Status chips differ by fill and border (solid, outline, dashed), so they survive a black and
white printer. Labels are in the language of `trip.locale`.

## What the renderer guarantees

- Every string from `report.json` is escaped. A hotel name with HTML in it shows as text.
- A link is emitted only for an absolute `https` URL. Anything else becomes plain text.
- The page has no script, no image, no font and no stylesheet from the network, and a
  Content-Security-Policy that forbids them. It prints the same offline.
- The browser that prints the PDF is started headless with a throwaway profile and is given one
  local file.

You never write or edit the HTML, the Markdown or the PDF. If the report looks wrong, the fix is
in `report.json`.
