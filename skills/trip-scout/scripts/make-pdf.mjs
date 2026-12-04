#!/usr/bin/env node
// Prints an HTML report to PDF with a Chromium-family browser already installed on the machine
// (Chrome, Chromium, Edge or Brave), run headless. Links stay clickable in the PDF.
// The browser is started with a throwaway profile and is only ever given a local file to open.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertWritable, EXIT, isMainModule, parseArgs, runCli, UsageError, writeOutput } from './lib/cli.mjs';

const HELP = `make-pdf.mjs: print a report HTML file to PDF with a local headless browser

Usage:
  node make-pdf.mjs <report.html> [--out report.pdf] [--browser /path/to/chrome]
  node make-pdf.mjs --find         print the browser that would be used, or exit 3
  node make-pdf.mjs --help

Looks for Chrome, Chromium, Edge or Brave in the usual places for macOS, Windows and Linux,
then on PATH. Set TRIP_SCOUT_BROWSER or pass --browser to choose one yourself.

The input must be a real .html file (a symlink is followed and the file behind it is checked).
The output must end in .pdf. The script signs each PDF it writes with a comment line before
"startxref". A file already at the output path is replaced only if it carries that signature;
any other PDF is left alone, and a symbolic link is never written through.

Exit codes: 0 ok, 2 usage, missing input or refused output, 3 no browser found (the HTML is
still usable: open it and print to PDF from any browser), 4 the browser ran but produced no PDF.`;

const PRINT_TIMEOUT_MS = 60_000;
const MIN_PDF_BYTES = 1000;
const PDF_SIGNATURE = '%trip-scout-report';
const SIGNED_TAIL_RE = /[\r\n]%trip-scout-report\r?\nstartxref\s+\d+\s+%%EOF\s*$/;
const TAIL_BYTES = 256;

/** True for a PDF this script wrote: a PDF header, and the signature line right before `startxref`. */
export function isSignedPdf(bytes) {
  return bytes.subarray(0, 5).toString('latin1') === '%PDF-' && SIGNED_TAIL_RE.test(bytes.subarray(-TAIL_BYTES).toString('latin1'));
}

/**
 * The PDF with the signature as a comment line before its last `startxref`. Every offset in the
 * cross-reference table points before that line, so the file stays valid and %%EOF stays last.
 * Returns null when there is no `startxref`, which means the bytes are not a complete PDF.
 */
export function signPdf(bytes) {
  const at = bytes.lastIndexOf('startxref');
  if (at <= 0) return null;
  const startsLine = bytes[at - 1] === 0x0a || bytes[at - 1] === 0x0d;
  const line = Buffer.from(`${startsLine ? '' : '\n'}${PDF_SIGNATURE}\n`, 'latin1');
  return Buffer.concat([bytes.subarray(0, at), line, bytes.subarray(at)]);
}

const PDF_RULE = Object.freeze({ extensions: ['.pdf'], isOwnOutput: isSignedPdf, kind: 'a PDF written by make-pdf' });
const HTML_EXTENSIONS = Object.freeze(['.html', '.htm']);
const BINARY_NAMES = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser', 'chrome', 'msedge'];

function knownPaths(platform, env) {
  if (platform === 'darwin') {
    const apps = ['Google Chrome.app/Contents/MacOS/Google Chrome', 'Chromium.app/Contents/MacOS/Chromium',
      'Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'Brave Browser.app/Contents/MacOS/Brave Browser'];
    return ['/Applications', join(env.HOME ?? '', 'Applications')].flatMap((root) => apps.map((app) => join(root, app)));
  }
  if (platform === 'win32') {
    const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
    const apps = ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe',
      'Chromium\\Application\\chrome.exe', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe'];
    return roots.flatMap((root) => apps.map((app) => join(root, app)));
  }
  return ['/usr/bin', '/usr/local/bin', '/snap/bin', '/opt/google/chrome'].flatMap((dir) => BINARY_NAMES.map((name) => join(dir, name)));
}

function onPath(env, platform) {
  const extensions = platform === 'win32' ? ['.exe'] : [''];
  return (env.PATH ?? '').split(delimiter).filter(Boolean)
    .flatMap((dir) => BINARY_NAMES.flatMap((name) => extensions.map((ext) => join(dir, name + ext))));
}

/**
 * Find a Chromium-family browser. Returns its path or null.
 * @param {{platform?: string, env?: object, exists?: (path: string) => boolean, override?: string}} [options]
 */
export function findBrowser({ platform = process.platform, env = process.env, exists = existsSync, override } = {}) {
  const chosen = override ?? env.TRIP_SCOUT_BROWSER;
  if (chosen) return exists(chosen) ? chosen : null;
  return [...knownPaths(platform, env), ...onPath(env, platform)].find((candidate) => exists(candidate)) ?? null;
}

/** The exact arguments passed to the browser; kept separate so tests can inspect them. */
export function browserArgs(htmlPath, pdfPath, profileDir) {
  return [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--hide-scrollbars',
    `--user-data-dir=${profileDir}`, '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`,
    pathToFileURL(htmlPath).href,
  ];
}

/**
 * Print into a private temporary folder and return the signed bytes, or the reason it failed.
 * The browser never writes at the output path itself.
 * @returns {{bytes: Buffer} | {failure: string}}
 */
function printToPdf(browser, htmlPath) {
  const workDir = mkdtempSync(join(tmpdir(), 'trip-scout-pdf-'));
  const profileDir = join(workDir, 'profile');
  const printed = join(workDir, 'report.pdf');
  try {
    mkdirSync(profileDir);
    const result = spawnSync(browser, browserArgs(htmlPath, printed, profileDir), { timeout: PRINT_TIMEOUT_MS, stdio: ['ignore', 'ignore', 'pipe'] });
    const written = existsSync(printed) && statSync(printed).size >= MIN_PDF_BYTES;
    const bytes = written ? signPdf(readFileSync(printed)) : null;
    if (bytes) return { bytes };
    if (written) return { failure: 'the browser wrote a file that is not a complete PDF' };
    const reason = result.error ? result.error.message : `exit ${result.status}: ${String(result.stderr ?? '').trim().split('\n').pop() ?? ''}`;
    return { failure: `the browser did not produce a PDF (${reason.slice(0, 200)})` };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/** After a failed print, an earlier PDF of ours at the output path would be stale: remove it. */
function dropStalePdf(pdfPath) {
  try { rmSync(assertWritable(pdfPath, PDF_RULE), { force: true }); } catch { /* not ours: leave it */ }
}

/** The real path of the input, which must exist and be an .html file once symlinks are followed. */
function realHtmlPath(input) {
  const given = resolve(input);
  if (!existsSync(given)) throw new UsageError(`file not found: ${input}`);
  const real = realpathSync(given);
  if (!HTML_EXTENSIONS.includes(extname(real).toLowerCase()) || !statSync(real).isFile()) throw new UsageError('the input must be an .html file');
  return real;
}

/** The PDF goes next to the path the user gave; when that name is a link without .html, next to the real file. */
function defaultPdfPath(given, real) {
  const base = HTML_EXTENSIONS.includes(extname(given).toLowerCase()) ? given : real;
  return base.replace(/\.html?$/i, '.pdf');
}

export function main(argv) {
  const { flags, positionals } = parseArgs(argv, { booleans: ['help', 'find'], values: ['out', 'browser'] });
  if (flags.help) { console.log(HELP); return EXIT.ok; }
  const browser = findBrowser({ override: flags.browser });
  if (flags.find) {
    if (browser) { console.log(browser); return EXIT.ok; }
    console.error('make-pdf: no Chrome, Chromium, Edge or Brave found');
    return EXIT.noBrowser;
  }
  if (positionals.length !== 1) throw new UsageError('expected exactly one HTML file');
  const htmlPath = realHtmlPath(positionals[0]);
  const pdfPath = assertWritable(resolve(flags.out ?? defaultPdfPath(resolve(positionals[0]), htmlPath)), PDF_RULE);
  if (!browser) {
    console.error('make-pdf: no Chrome, Chromium, Edge or Brave found. The HTML report is complete: open it in any browser and use Print > Save as PDF.');
    return EXIT.noBrowser;
  }
  const printed = printToPdf(browser, htmlPath);
  if (printed.failure) {
    dropStalePdf(pdfPath);
    console.error(`make-pdf: ${printed.failure}`);
    return EXIT.renderFailed;
  }
  writeOutput(pdfPath, printed.bytes, PDF_RULE);
  console.log(JSON.stringify({ pdf: pdfPath }));
  return EXIT.ok;
}

if (isMainModule(import.meta.url)) runCli(main, 'make-pdf');
