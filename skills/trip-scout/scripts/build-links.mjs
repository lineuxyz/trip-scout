#!/usr/bin/env node
// Turns trip.json into pre-filled search links on real travel sites. No network access.

import { assertWritable, EXIT, isMainModule, parseArgs, readJsonFile, runCli, UsageError, writeOutput } from './lib/cli.mjs';
import { ALLOWED_HOSTS, buildLinks, VERIFIED_ON } from './lib/providers.mjs';
import { validateTrip } from './lib/trip.mjs';

const HELP = `build-links.mjs: pre-filled travel search links from a trip.json

Usage:
  node build-links.mjs <trip.json> [--out links.json] [--today YYYY-MM-DD] [--include-unverified]
  node build-links.mjs --hosts        print the allowlist of output hosts
  node build-links.mjs --help

Output: JSON on stdout (or in --out) with one entry per provider:
  id, provider, category (flights | lodging | package), kind, url,
  prefill ("search" = opens an already filled search, "none" = opens the search form),
  prefilled (what the link carries), verified (date the template was checked live), notes.

Options:
  --today               date to validate against instead of the system date (tests, reruns)
  --include-unverified  also emit templates that could not be confirmed live (verified: null)

--out must end in .json. A file already there is replaced only if it is an earlier links file;
a symbolic link is never written through.

Exit codes: 0 ok, 1 invalid trip.json, 2 usage, unreadable file or refused --out.
The trip.json schema is in references/schemas.md. Every link is https on an allowlisted host.`;

const FILE_KEYS = Object.freeze(['links', 'scope', 'templates_verified_on']);
const LINK_TEXT_FIELDS = Object.freeze(['id', 'provider', 'category', 'kind', 'url', 'prefill']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** True for one entry of `links` as this script writes it: the text fields, an https url, a notes list. */
function isOwnLink(link) {
  return isRecord(link) && LINK_TEXT_FIELDS.every((field) => typeof link[field] === 'string')
    && link.url.startsWith('https://') && Array.isArray(link.notes) && Array.isArray(link.prefilled);
}

/** True for the bytes of a file this script wrote earlier: exactly its three fields, and only its kind of link. */
function isLinksFile(bytes) {
  try {
    const parsed = JSON.parse(bytes.toString('utf8'));
    return isRecord(parsed) && Object.keys(parsed).sort().join() === FILE_KEYS.join()
      && ISO_DATE_RE.test(parsed.templates_verified_on) && typeof parsed.scope === 'string'
      && Array.isArray(parsed.links) && parsed.links.length > 0 && parsed.links.every(isOwnLink);
  } catch {
    return false;
  }
}

const OUT_RULE = Object.freeze({ extensions: ['.json'], isOwnOutput: isLinksFile, kind: 'a links file written by build-links' });

export function main(argv) {
  const { flags, positionals } = parseArgs(argv, { booleans: ['help', 'hosts', 'include-unverified'], values: ['out', 'today'] });
  if (flags.help) { console.log(HELP); return EXIT.ok; }
  if (flags.hosts) { console.log(ALLOWED_HOSTS.join('\n')); return EXIT.ok; }
  if (positionals.length !== 1) throw new UsageError('expected exactly one trip.json path');
  if (flags.out) assertWritable(flags.out, OUT_RULE);
  const trip = validateTrip(readJsonFile(positionals[0]), flags.today ? { today: flags.today } : {});
  const links = buildLinks(trip, { includeUnverified: Boolean(flags['include-unverified']) });
  const output = JSON.stringify({ templates_verified_on: VERIFIED_ON, scope: trip.scope, links }, null, 2);
  if (flags.out) writeOutput(flags.out, `${output}\n`, OUT_RULE);
  else console.log(output);
  return EXIT.ok;
}

if (isMainModule(import.meta.url)) runCli(main, 'build-links');
