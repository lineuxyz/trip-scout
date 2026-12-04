// Stylesheet for the report. A4, print-first. One accent colour on a neutral palette, system fonts
// only (nothing is downloaded), and status chips that differ by fill and border so they still read
// in black and white.

export const STYLES = `
:root { --ink: #1b1f1d; --muted: #5d6460; --line: #d8d5cc; --wash: #f5f3ed; --accent: #1e5b4b; --paper: #ffffff;
  --serif: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
@page { size: A4; margin: 13mm 14mm 15mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; background: #e9e6df; color: var(--ink); font: 9.6pt/1.45 var(--sans); }
.sheet { background: var(--paper); max-width: 210mm; margin: 8mm auto; padding: 13mm 14mm 15mm; }
h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }
ul, ol { list-style: none; }
a { color: var(--accent); }

.ribbon { background: var(--ink); color: #fff; font-size: 8.4pt; letter-spacing: .02em; padding: 2.2mm 4mm; margin-bottom: 4mm; }
.cover { background: var(--wash); border-top: 1.6mm solid var(--accent); padding: 5mm 8mm 4.5mm; }
.brand { display: flex; align-items: center; gap: 2.4mm; color: var(--accent); font-size: 8.4pt; letter-spacing: .12em; text-transform: uppercase; }
.mark { width: 5.2mm; height: 5.2mm; }
.brandname { font-weight: 700; }
.eyebrow { color: var(--muted); border-left: .3mm solid var(--line); padding-left: 2.4mm; }
h1 { font: 600 27pt/1.12 var(--serif); letter-spacing: -.01em; margin-top: 3.6mm; }
.codes { font-size: 10pt; letter-spacing: .16em; color: var(--muted); margin-top: 1.6mm; }
.facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm 7mm; margin-top: 5mm; padding-top: 4mm; border-top: .3mm solid var(--line); }
.fact dt { font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); }
.fact dd { font-size: 10.4pt; font-weight: 600; margin-top: .8mm; }

.toc { margin-top: 4mm; padding-bottom: 3mm; border-bottom: .3mm solid var(--line); }
.toctitle { font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin-bottom: 2mm; }
.toc ol { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2mm 7mm; }
.toc a { color: var(--ink); text-decoration: none; font-size: 8.8pt; }
.num { color: var(--accent); font-variant-numeric: tabular-nums; font-weight: 700; font-size: .78em; letter-spacing: .06em; margin-right: 2.2mm; }

.context { margin-top: 5mm; padding: 3mm 0 3.4mm; border-top: .3mm solid var(--line); border-bottom: .3mm solid var(--line); font-size: 8.8pt; break-inside: avoid; page-break-inside: avoid; }
.prefs { margin-bottom: 2.6mm; font-size: 8.4pt; }
.prefslabel { font: 700 7.4pt/1.3 var(--sans); letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin-right: 2mm; }
.boxes { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6mm; }
.box h3 { font: 700 7.4pt/1.3 var(--sans); letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin-bottom: 1.6mm; }
.plain li { padding-left: 3.4mm; position: relative; margin-top: .9mm; }
.plain li::before { content: ""; position: absolute; left: 0; top: .62em; width: 1.5mm; height: .3mm; background: var(--accent); }
.legend li { margin-top: 1.5mm; font-size: 8.2pt; color: var(--muted); }
.legend li:first-child { margin-top: 0; }
.legend .chip { font-size: 6.4pt; padding: .3mm 1.4mm; margin-right: 1mm; }

section { margin-top: 7mm; }
h2 { font: 600 15.5pt/1.2 var(--serif); padding-bottom: 2mm; border-bottom: .5mm solid var(--ink); break-after: avoid; page-break-after: avoid; }
h2 .num { font-family: var(--sans); font-size: 8.4pt; vertical-align: .22em; }
section h3 { font: 700 10pt/1.3 var(--sans); margin-top: 5mm; break-after: avoid; page-break-after: avoid; }

.cards { display: grid; gap: 4mm; margin-top: 3.4mm; }
.cards-1 { grid-template-columns: 1fr; } .cards-2 { grid-template-columns: 1fr 1fr; } .cards-3 { grid-template-columns: 1fr 1fr 1fr; }
.card { border: .3mm solid var(--line); border-top: .9mm solid var(--accent); padding: 3.6mm 4mm; break-inside: avoid; page-break-inside: avoid; display: flex; flex-direction: column; }
.cardlabel { font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--accent); font-weight: 700; }
.card h3 { font: 600 11.4pt/1.25 var(--serif); margin-top: 1.4mm; }
.cardprice { margin-top: 2.6mm; }
.why { color: var(--muted); font-size: 8.8pt; margin-top: 2mm; flex: 1; }
.cardfoot { margin-top: 3mm; display: flex; justify-content: space-between; align-items: center; gap: 2mm; }

table { width: 100%; border-collapse: collapse; margin-top: 2mm; }
thead { display: table-header-group; }
th { text-align: left; font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); font-weight: 600; padding: 2.4mm 3mm 2mm 0; border-bottom: .3mm solid var(--line); }
td { vertical-align: top; padding: 3.6mm 3mm 3.6mm 0; border-bottom: .3mm solid var(--line); }
tr { break-inside: avoid; page-break-inside: avoid; }
th:last-child, td:last-child { padding-right: 0; text-align: right; white-space: nowrap; }
.offers .what { width: 52%; } .offers .price { width: 21%; } .offers .status { width: 13%; }
.links .what { width: 36%; }
.links td { padding-top: 2.6mm; padding-bottom: 2.6mm; }
.links .details { margin-top: .8mm; color: var(--muted); font-size: 8.2pt; }
.provider { display: block; font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--accent); font-weight: 700; margin-bottom: .6mm; }
.what strong { font-size: 10.4pt; }
.details { margin-top: 1.2mm; color: #333937; font-size: 8.8pt; }
.details li { margin-top: .5mm; }
.notes { margin-top: 1.4mm; font-size: 8.6pt; color: var(--muted); font-style: italic; }
.meta { margin-top: 1.2mm; font-size: 7.8pt; color: var(--muted); }
.amount { display: block; font: 600 12.4pt/1.15 var(--serif); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pricedetail { display: block; font-size: 7.8pt; color: var(--muted); margin-top: .7mm; }
.sampletag { display: inline-block; font-size: 6.6pt; letter-spacing: .1em; text-transform: uppercase; border: .25mm solid var(--muted); color: var(--muted); padding: 0 1.2mm; margin-top: .8mm; }
.noprice { font-size: 8.6pt; color: var(--muted); }
.chip { display: inline-block; font-size: 7.2pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: .7mm 2mm; border: .35mm solid var(--ink); white-space: nowrap; }
.chip-verified { background: var(--ink); color: #fff; }
.chip-quoted { background: #fff; color: var(--ink); }
.chip-unverified { background: #fff; color: var(--muted); border-style: dashed; border-color: var(--muted); }
.open { font-weight: 700; font-size: 8.8pt; text-decoration: underline; text-underline-offset: .6mm; }
.source { text-decoration: underline; text-underline-offset: .6mm; }
.nolink { color: var(--muted); }
.empty, .intro { margin-top: 3mm; color: var(--muted); }

.compare td { padding: 3mm 0; }
.compare .total td { border-bottom: .5mm solid var(--ink); }
.reject { margin-top: 4mm; padding: 4mm; border: .35mm dashed var(--muted); break-inside: avoid; page-break-inside: avoid; }
.reject h3 { margin-top: 0; }
.reasonlabel { font-size: 7.4pt; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin-top: 2mm; }
.advice li { margin-top: 3.4mm; padding-left: 4mm; border-left: .7mm solid var(--accent); break-inside: avoid; page-break-inside: avoid; }
.sources { counter-reset: source; margin-top: 2mm; }
.sources li { counter-increment: source; margin-top: 1.8mm; padding-left: 7mm; position: relative; break-inside: avoid; page-break-inside: avoid; }
.sources li::before { content: counter(source, decimal-leading-zero); position: absolute; left: 0; color: var(--accent); font-weight: 700; font-size: 7.8pt; top: .15em; }
.sources .meta { font-size: 7.8pt; }
.foot { margin-top: 10mm; padding-top: 3.5mm; border-top: .3mm solid var(--line); color: var(--muted); font-size: 7.8pt; break-inside: avoid; page-break-inside: avoid; }
.by { margin-top: 1.6mm; letter-spacing: .08em; text-transform: uppercase; font-size: 6.8pt; }

@media print {
  body { background: none; }
  .sheet { margin: 0; padding: 0; max-width: none; }
}
@media screen and (max-width: 720px) {
  .sheet { margin: 0; padding: 6mm 5mm; }
  .facts, .toc ol, .cards-2, .cards-3 { grid-template-columns: 1fr; }
  .boxes { grid-auto-flow: row; }
  .offers thead { display: none; }
  .offers td { display: block; width: auto !important; border: 0; padding: 1mm 0; text-align: left !important; }
  .offers tr { display: block; padding: 3mm 0; border-bottom: .3mm solid var(--line); }
}
`;
