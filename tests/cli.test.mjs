// The three scripts as a user runs them: --help, exit codes, files written, and the PDF step.
// Every file goes to a temporary folder; nothing is written to the repository or to HOME.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { browserArgs, findBrowser } from '../skills/trip-scout/scripts/make-pdf.mjs';
import { baseReport, baseTrip, SCRIPTS, TODAY } from './support/fixtures.mjs';

const work = mkdtempSync(join(tmpdir(), 'trip-scout-test-'));
after(() => rmSync(work, { recursive: true, force: true }));

const ENV = { PATH: process.env.PATH ?? '', HOME: work, TMPDIR: work, TEMP: work, TMP: work };
const run = (script, args, env = ENV) => spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { encoding: 'utf8', env, cwd: work });
const writeJson = (name, value) => { const path = join(work, name); writeFileSync(path, JSON.stringify(value)); return path; };
const readdirNames = (dir) => readdirSync(dir);

test('every script prints help and exits 0', () => {
  for (const script of ['build-links.mjs', 'render-report.mjs', 'make-pdf.mjs']) {
    const result = run(script, ['--help']);
    assert.equal(result.status, 0, script);
    assert.match(result.stdout, /Usage:[\s\S]*Exit codes:/, script);
  }
});

test('every script exits 2 on a usage error', () => {
  for (const script of ['build-links.mjs', 'render-report.mjs', 'make-pdf.mjs']) {
    assert.equal(run(script, []).status, 2, `${script} with no arguments`);
    assert.equal(run(script, ['--nope']).status, 2, `${script} with an unknown option`);
    assert.equal(run(script, [join(work, 'missing.json')]).status, 2, `${script} with a missing file`);
  }
});

test('build-links prints links for a valid trip and writes --out', () => {
  const trip = writeJson('trip.json', baseTrip());
  const out = join(work, 'links.json');

  const result = run('build-links.mjs', [trip, '--today', TODAY, '--out', out]);

  assert.equal(result.status, 0, result.stderr);
  const written = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(written.scope, 'package');
  assert.ok(written.links.length >= 10);
  assert.ok(written.links.every((link) => link.url.startsWith('https://')));
});

test('build-links exits 1 and lists every problem for an invalid trip', () => {
  const trip = writeJson('bad-trip.json', baseTrip({ depart: '2020-01-01', currency: 'x', card: '4111' }));

  const result = run('build-links.mjs', [trip, '--today', TODAY]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /in the past/);
  assert.match(result.stderr, /currency/);
  assert.match(result.stderr, /unknown field "card"/);
  assert.equal(result.stdout, '');
});

test('build-links exits 2 on a file that is not JSON', () => {
  const path = join(work, 'broken.json');
  writeFileSync(path, '{ "scope": ');

  assert.equal(run('build-links.mjs', [path]).status, 2);
});

test('build-links --hosts prints the allowlist', () => {
  const result = run('build-links.mjs', ['--hosts']);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /www\.booking\.com/);
  assert.doesNotMatch(result.stdout, /http:/);
});

test('render-report writes Markdown and HTML and reports their paths', () => {
  const report = writeJson('report.json', baseReport());

  const result = run('render-report.mjs', [report, '--out-dir', join(work, 'out')]);

  assert.equal(result.status, 0, result.stderr);
  const paths = JSON.parse(result.stdout);
  assert.match(paths.markdown, /lisboa-2027-03-10\.md$/);
  assert.match(readFileSync(paths.html, 'utf8'), /^<!doctype html>/);
  assert.match(readFileSync(paths.markdown, 'utf8'), /^# /);
});

test('render-report exits 1 on a report that breaks an honesty rule, and writes nothing', () => {
  const invented = baseReport({ tier: 'D' });
  const report = writeJson('invented.json', invented);
  const outDir = join(work, 'never');

  const result = run('render-report.mjs', [report, '--out-dir', outDir]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /tier D means no price was read/);
  assert.equal(existsSync(outDir), false);
});

test('render-report --check validates without writing, and --slug is checked', () => {
  const report = writeJson('check.json', baseReport());

  assert.equal(run('render-report.mjs', [report, '--check']).stdout.trim(), '{"valid":true}');
  assert.equal(run('render-report.mjs', [report, '--slug', '../escape']).status, 2);
});

test('findBrowser checks the usual places for each system', () => {
  const only = (path) => (candidate) => candidate === path;
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const linux = '/usr/bin/chromium';
  const windows = 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe';

  assert.equal(findBrowser({ platform: 'darwin', env: { HOME: '/home/x' }, exists: only(mac) }), mac);
  assert.equal(findBrowser({ platform: 'linux', env: {}, exists: only(linux) }), linux);
  const found = findBrowser({ platform: 'win32', env: { PROGRAMFILES: 'C:\\Program Files' }, exists: (candidate) => candidate.replace(/\//g, '\\') === windows });
  assert.equal(found.replace(/\//g, '\\'), windows);
  assert.equal(findBrowser({ platform: 'linux', env: { PATH: '' }, exists: () => false }), null);
});

test('findBrowser honours an explicit choice and never falls back from it', () => {
  assert.equal(findBrowser({ env: { TRIP_SCOUT_BROWSER: '/opt/b' }, exists: (path) => path === '/opt/b' }), '/opt/b');
  assert.equal(findBrowser({ override: '/opt/c', env: { TRIP_SCOUT_BROWSER: '/opt/b' }, exists: () => true }), '/opt/c');
  assert.equal(findBrowser({ override: '/opt/missing', exists: (path) => path !== '/opt/missing' }), null);
});

test('the browser is started headless, with a throwaway profile, on a local file only', () => {
  const args = browserArgs(join(work, 'r.html'), join(work, 'r.pdf'), join(work, 'profile'));

  assert.ok(args.includes('--headless=new') && args.includes('--no-pdf-header-footer'));
  assert.ok(args.includes(`--print-to-pdf=${join(work, 'r.pdf')}`));
  assert.ok(args.includes(`--user-data-dir=${join(work, 'profile')}`));
  assert.match(args.at(-1), /^file:\/\//);
  assert.equal(args.filter((arg) => /^https?:/.test(arg)).length, 0);
  assert.equal(args.some((arg) => /no-sandbox|disable-web-security|remote-debugging/.test(arg)), false);
});

test('make-pdf exits 3 when there is no browser, and says the HTML is still usable', () => {
  const html = join(work, 'plain.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  const env = { ...ENV, PATH: '', TRIP_SCOUT_BROWSER: join(work, 'no-such-browser') };

  const result = run('make-pdf.mjs', [html], env);

  assert.equal(result.status, 3);
  assert.match(result.stderr, /HTML report is complete/);
  assert.equal(run('make-pdf.mjs', ['--find'], env).status, 3);
});

test('make-pdf exits 4 when the browser runs but leaves no PDF', () => {
  const html = join(work, 'plain2.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  const env = { ...ENV, TRIP_SCOUT_BROWSER: process.execPath };

  const result = run('make-pdf.mjs', [html, '--out', join(work, 'none.pdf')], env);

  assert.equal(result.status, 4);
  assert.equal(existsSync(join(work, 'none.pdf')), false);
});

test('make-pdf refuses input that is not an HTML file', () => {
  const report = writeJson('not-html.json', baseReport());

  assert.equal(run('make-pdf.mjs', [report]).status, 2);
});

test('every script runs when it is reached through a symlinked folder', () => {
  const linked = join(work, 'linked-scripts');
  symlinkSync(SCRIPTS, linked, 'dir');
  const viaLink = (script, args) => spawnSync(process.execPath, [join(linked, script), ...args], { encoding: 'utf8', env: ENV, cwd: work });

  for (const script of ['build-links.mjs', 'render-report.mjs', 'make-pdf.mjs']) {
    assert.match(viaLink(script, ['--help']).stdout, /Usage:/, script);
  }
  const out = join(work, 'via-link.json');
  const result = viaLink('build-links.mjs', [writeJson('trip-link.json', baseTrip()), '--today', TODAY, '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(JSON.parse(readFileSync(out, 'utf8')).links.length > 0);
});

test('build-links --out only writes .json and never replaces a file that is not a links file', () => {
  const trip = writeJson('trip-out.json', baseTrip());
  const victim = join(work, 'victim.txt');
  writeFileSync(victim, 'keep me');
  const foreign = writeJson('foreign.json', { mine: true });
  const own = join(work, 'own-links.json');

  assert.equal(run('build-links.mjs', [trip, '--today', TODAY, '--out', victim]).status, 2);
  assert.equal(readFileSync(victim, 'utf8'), 'keep me');
  const refused = run('build-links.mjs', [trip, '--today', TODAY, '--out', foreign]);
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /not a links file/);
  assert.deepEqual(JSON.parse(readFileSync(foreign, 'utf8')), { mine: true });
  assert.equal(run('build-links.mjs', [trip, '--today', TODAY, '--out', own]).status, 0);
  assert.equal(run('build-links.mjs', [trip, '--today', TODAY, '--out', own]).status, 0, 'its own earlier output may be replaced');
});

test('make-pdf --out only writes .pdf and never replaces a file that is not a PDF', () => {
  const html = join(work, 'guard.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  const env = { ...ENV, TRIP_SCOUT_BROWSER: process.execPath };
  const victim = join(work, 'victim2.txt');
  writeFileSync(victim, 'keep me');
  const fakePdf = join(work, 'notes.pdf');
  writeFileSync(fakePdf, 'not a pdf at all');

  assert.equal(run('make-pdf.mjs', [html, '--out', victim], env).status, 2);
  assert.equal(readFileSync(victim, 'utf8'), 'keep me');
  const refused = run('make-pdf.mjs', [html, '--out', fakePdf], env);
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /not a PDF written by make-pdf/);
  assert.equal(readFileSync(fakePdf, 'utf8'), 'not a pdf at all');
});

test('make-pdf checks the real file behind a symlink, not the name of the link', () => {
  const secret = join(work, 'secret.txt');
  writeFileSync(secret, 'not for printing');
  const link = join(work, 'sym.html');
  symlinkSync(secret, link);

  const result = run('make-pdf.mjs', [link], { ...ENV, TRIP_SCOUT_BROWSER: process.execPath });

  assert.equal(result.status, 2);
  assert.match(result.stderr, /\.html/);
});

test('render-report never replaces a file it did not write, and re-renders over its own', () => {
  const report = writeJson('guard-report.json', baseReport());
  const outDir = join(work, 'guard-out');
  assert.equal(run('render-report.mjs', [report, '--out-dir', outDir]).status, 0);
  assert.equal(run('render-report.mjs', [report, '--out-dir', outDir]).status, 0, 'its own earlier output may be replaced');
  const notes = join(outDir, 'mine.md');
  writeFileSync(notes, '# my own notes');

  const refused = run('render-report.mjs', [report, '--out-dir', outDir, '--slug', 'mine']);

  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /not a trip-scout report/);
  assert.equal(readFileSync(notes, 'utf8'), '# my own notes');
  assert.equal(existsSync(join(outDir, 'mine.html')), false);
});

test('input with a UTF-8 byte order mark is read, input that is not UTF-8 is refused', () => {
  const withBom = join(work, 'bom.json');
  writeFileSync(withBom, `\uFEFF${JSON.stringify(baseTrip())}`);
  const latin1 = join(work, 'latin1.json');
  writeFileSync(latin1, Buffer.from(JSON.stringify(baseTrip()), 'latin1'));

  assert.equal(run('build-links.mjs', [withBom, '--today', TODAY]).status, 0);
  const refused = run('build-links.mjs', [latin1, '--today', TODAY]);
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /UTF-8/);
  assert.equal(refused.stdout, '');
});

// A stand-in browser for the tests that only need "something wrote a PDF": it writes a small file
// with the shape of a PDF to the path it is given. POSIX shell, so those tests skip on Windows.
const skipFake = process.platform === 'win32' ? 'needs a POSIX shell' : false;
function fakeBrowser() {
  const path = join(work, 'fake-browser.sh');
  if (existsSync(path)) return path;
  writeFileSync(path, [
    '#!/bin/sh',
    'for a in "$@"; do case "$a" in --print-to-pdf=*) out="${a#--print-to-pdf=}";; esac; done',
    '{ printf \'%%PDF-1.4\\n\'; head -c 1200 /dev/zero | tr \'\\0\' \' \'; printf \'\\ntrailer\\n<<>>\\nstartxref\\n9\\n%%%%EOF\\n\'; } > "$out"',
    '',
  ].join('\n'));
  chmodSync(path, 0o755);
  return path;
}

test('make-pdf never replaces a PDF it did not write, even a real one', { skip: skipFake }, () => {
  const html = join(work, 'thesis.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  const thesis = join(work, 'thesis.pdf');
  writeFileSync(thesis, '%PDF-1.4 my own thesis');

  const refused = run('make-pdf.mjs', [html], { ...ENV, TRIP_SCOUT_BROWSER: fakeBrowser() });

  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /not a PDF written by make-pdf/);
  assert.equal(readFileSync(thesis, 'utf8'), '%PDF-1.4 my own thesis');
});

test('make-pdf signs the PDF it writes and replaces only a signed one', { skip: skipFake }, () => {
  const html = join(work, 'signed.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  const pdfPath = join(work, 'signed.pdf');
  const env = { ...ENV, TRIP_SCOUT_BROWSER: fakeBrowser() };

  assert.equal(run('make-pdf.mjs', [html], env).status, 0);
  const pdf = readFileSync(pdfPath, 'latin1');
  assert.match(pdf, /\n%trip-scout-report\nstartxref\n9\n%%EOF\n$/, 'the signature sits before startxref, so %%EOF stays last');
  assert.equal(run('make-pdf.mjs', [html], env).status, 0, 'its own earlier output may be replaced');
  assert.deepEqual(readdirNames(work).filter((name) => name.includes('.tmp-')), [], 'no temporary file is left behind');
});

test('no script writes through a symbolic link, dangling or not', { skip: skipFake }, () => {
  const dir = join(work, 'links-out');
  mkdirSync(dir);
  const target = join(dir, 'nonexist.txt');
  const trip = writeJson('trip-sym.json', baseTrip());
  const report = writeJson('report-sym.json', baseReport());
  const html = join(work, 'sym-in.html');
  writeFileSync(html, '<!doctype html><title>x</title><p>x</p>');
  for (const name of ['x.json', 'mine.md', 'mine.html', 'x.pdf']) symlinkSync(target, join(dir, name));

  const results = [
    run('build-links.mjs', [trip, '--today', TODAY, '--out', join(dir, 'x.json')]),
    run('render-report.mjs', [report, '--out-dir', dir, '--slug', 'mine']),
    run('make-pdf.mjs', [html, '--out', join(dir, 'x.pdf')], { ...ENV, TRIP_SCOUT_BROWSER: fakeBrowser() }),
  ];

  for (const result of results) {
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /symbolic link/);
  }
  assert.equal(existsSync(target), false, 'nothing was written to the link target');
  assert.ok(lstatSync(join(dir, 'x.json')).isSymbolicLink(), 'the link itself is left alone');

  const own = join(dir, 'own.json');
  assert.equal(run('build-links.mjs', [trip, '--today', TODAY, '--out', own]).status, 0);
  symlinkSync(own, join(dir, 'to-own.json'));
  assert.equal(run('build-links.mjs', [trip, '--today', TODAY, '--out', join(dir, 'to-own.json')]).status, 2, 'a link to its own output is refused too');
});

test('build-links replaces only a file with every field it writes and https links', () => {
  const trip = writeJson('trip-shape.json', baseTrip());
  const lookalikes = [
    { links: [], templates_verified_on: '2026-12-03' },
    { templates_verified_on: '2026-12-03', scope: 'flights', links: [{ id: 'a', provider: 'A', category: 'flights', url: 'http://example.com/' }] },
    { templates_verified_on: '2026-12-03', scope: 'flights', links: [], extra: 'my own data' },
    { templates_verified_on: '2026-12-03', scope: 'flights', links: ['https://example.com/'] },
  ];

  lookalikes.forEach((content, i) => {
    const path = writeJson(`lookalike-${i}.json`, content);
    const refused = run('build-links.mjs', [trip, '--today', TODAY, '--out', path]);
    assert.equal(refused.status, 2, `lookalike ${i}`);
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), content, `lookalike ${i} is untouched`);
  });
});

const browser = findBrowser();
// Hosted CI runners often cannot start Chrome's own sandbox, and this script never passes
// --no-sandbox. The test runs wherever a browser works; set TRIP_SCOUT_PDF_TEST=1 to force it in CI.
const skipPdf = !browser ? 'no Chromium-family browser on this machine'
  : (process.env.CI && process.env.TRIP_SCOUT_PDF_TEST !== '1' ? 'skipped in CI (set TRIP_SCOUT_PDF_TEST=1 to run)' : false);

test('with a real browser: the PDF is written and its links are clickable', { skip: skipPdf }, () => {
  const report = writeJson('pdf-report.json', baseReport());
  const rendered = JSON.parse(run('render-report.mjs', [report, '--out-dir', join(work, 'pdf')]).stdout);
  const pdfPath = join(work, 'pdf', 'report.pdf');

  const result = run('make-pdf.mjs', [rendered.html, '--out', pdfPath], { ...ENV, TRIP_SCOUT_BROWSER: browser });

  assert.equal(result.status, 0, result.stderr);
  const pdf = readFileSync(pdfPath).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-'));
  assert.match(pdf, /\/URI \(https:\/\/www\.example\.com\/offer\/1\)/);
  assert.match(pdf, /\/URI \(https:\/\/www\.booking\.com\//);
  assert.ok((pdf.match(/\/URI \(/g) ?? []).length >= 6);
  assert.doesNotMatch(pdf, /\/URI \((?!https:)/);
  assert.match(pdf, /\n%trip-scout-report\r?\nstartxref\s+\d+\s+%%EOF\s*$/, 'signed, with %%EOF still last');
  assert.equal(run('make-pdf.mjs', [rendered.html, '--out', pdfPath], { ...ENV, TRIP_SCOUT_BROWSER: browser }).status, 0, 'a signed PDF may be replaced');
});
