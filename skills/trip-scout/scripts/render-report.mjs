#!/usr/bin/env node
// Validates report.json and writes <slug>.md and <slug>.html next to it. No network access.

import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { assertWritable, EXIT, isMainModule, parseArgs, readJsonFile, runCli, UsageError, writeOutput } from './lib/cli.mjs';
import { HTML_MARKER, renderHtml } from './lib/html.mjs';
import { MARKDOWN_MARKER, renderMarkdown } from './lib/markdown.mjs';
import { reportSlug, validateReport } from './lib/report.mjs';
import { buildView } from './lib/view.mjs';

const HELP = `render-report.mjs: Markdown and HTML from a report.json

Usage:
  node render-report.mjs <report.json> [--out-dir DIR] [--slug NAME]
  node render-report.mjs <report.json> --check     validate only, write nothing
  node render-report.mjs --help

Writes <slug>.md and <slug>.html (default slug: destination and depart date; default
directory: the folder of report.json) and prints both paths as JSON on stdout.
Turn the HTML into a PDF with make-pdf.mjs.

The HTML is one self-contained file: inline CSS, no scripts, no remote resources.
Every string is escaped and only https links are emitted.

A file already at one of the two paths is replaced only if it is an earlier trip-scout report;
a symbolic link is never written through.

Exit codes: 0 ok, 1 invalid report.json (every problem is listed), 2 usage, unreadable file or
a file in the way that this script did not write.
The report.json schema is in references/schemas.md.`;

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const carries = (marker) => (bytes) => bytes.toString('utf8').includes(marker);
const MARKDOWN_RULE = Object.freeze({ extensions: ['.md'], isOwnOutput: carries(MARKDOWN_MARKER), kind: 'a trip-scout report' });
const HTML_RULE = Object.freeze({ extensions: ['.html'], isOwnOutput: carries(HTML_MARKER), kind: 'a trip-scout report' });

export function main(argv) {
  const { flags, positionals } = parseArgs(argv, { booleans: ['help', 'check'], values: ['out-dir', 'slug'] });
  if (flags.help) { console.log(HELP); return EXIT.ok; }
  if (positionals.length !== 1) throw new UsageError('expected exactly one report.json path');
  if (flags.slug && !SLUG_RE.test(flags.slug)) throw new UsageError('--slug must be lowercase letters, digits and hyphens');
  const input = resolve(positionals[0]);
  const { report, trip } = validateReport(readJsonFile(input));
  if (flags.check) { console.log(JSON.stringify({ valid: true })); return EXIT.ok; }
  const view = buildView(report, trip);
  const outDir = resolve(flags['out-dir'] ?? dirname(input));
  const slug = flags.slug ?? reportSlug(trip);
  const paths = { markdown: join(outDir, `${slug}.md`), html: join(outDir, `${slug}.html`) };
  assertWritable(paths.markdown, MARKDOWN_RULE);
  assertWritable(paths.html, HTML_RULE);
  mkdirSync(outDir, { recursive: true });
  writeOutput(paths.markdown, renderMarkdown(view), MARKDOWN_RULE);
  writeOutput(paths.html, renderHtml(view), HTML_RULE);
  console.log(JSON.stringify(paths));
  return EXIT.ok;
}

if (isMainModule(import.meta.url)) runCli(main, 'render-report');
