// The benchmark summary must be recomputable from the stored per-check results, so that a check
// can be reclassified (skill-defined or not) without a new run and without editing numbers by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resummarize } from '../evals/summary.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RUNNER = join(REPO, 'evals', 'run.mjs');

const check = (pass, extra = {}) => ({ type: 'regex', label: 'x', skillMetric: false, informational: false, metric: null, pass, ...extra });
const trial = (arm, checks, extra = {}) => ({ caseId: 'one', arm, rep: 1, passed: checks.every((c) => c.pass), checks, outputTokens: 10, inputTokens: 5, costUsd: 0.01, judgeCostUsd: 0, durationMs: 100, toolUses: [], ...extra });

function storedResult() {
  const trials = [
    trial('baseline', [check(true), check(false, { metric: 'invention' })]),
    trial('skill', [check(true), check(true, { metric: 'invention' })]),
  ];
  return { meta: { date: '2026-01-01T00:00:00.000Z', model: 'haiku', mode: 'inject', reps: 1, runnerVersion: 'old' }, summary: { stale: true }, trials };
}

const suite = (inventionExtras) => ({
  skill: 'trip-scout',
  cases: [{ id: 'one', prompt: 'p', checks: [{ type: 'regex', pattern: 'a' }, { type: 'regex', pattern: 'b', metric: 'invention', ...inventionExtras }] }],
});

test('resummarize keeps the neutral figure when the check is still neutral', () => {
  const out = resummarize(storedResult(), suite({}), 'new');
  assert.equal(out.summary.totals.baseline.neutralPassRate, 0);
  assert.equal(out.summary.totals.baseline.passRate, 0);
});

test('resummarize moves a check to skill-defined and recomputes the neutral figure', () => {
  const out = resummarize(storedResult(), suite({ skill_metric: true }), 'new');
  assert.equal(out.summary.totals.baseline.neutralPassRate, 1);
  assert.equal(out.summary.totals.baseline.passRate, 0, 'the all-checks figure does not change');
  assert.equal(out.trials[0].checks[1].skillMetric, true);
  assert.deepEqual(out.summary.metrics.invention.baseline, { pass: 0, total: 1 });
  assert.equal(out.meta.resummarizedWith, 'new');
  assert.equal(out.meta.date, '2026-01-01T00:00:00.000Z');
});

test('resummarize does not change the result it was given', () => {
  const stored = storedResult();
  const before = JSON.stringify(stored);
  resummarize(stored, suite({ skill_metric: true }), 'new');
  assert.equal(JSON.stringify(stored), before);
});

test('resummarize refuses a result whose checks do not line up with the cases', () => {
  const stored = storedResult();
  const shorter = { ...stored, trials: [{ ...stored.trials[0], checks: [check(true)] }] };
  assert.throws(() => resummarize(shorter, suite({})), /one.*baseline.*2 checks.*1/s);
  const unknown = { ...stored, trials: [{ ...stored.trials[0], caseId: 'gone' }] };
  assert.throws(() => resummarize(unknown, suite({})), /gone/);
});

test('resummarize leaves an errored trial without checks alone', () => {
  const stored = storedResult();
  const withError = { ...stored, trials: [...stored.trials, trial('skill', [], { error: 'timeout', passed: false })] };
  const out = resummarize(withError, suite({ skill_metric: true }), 'new');
  assert.equal(out.summary.totals.skill.errors, 1);
  assert.equal(out.summary.totals.skill.passRate, 0.5);
});

test('run.mjs --resummarize rewrites the result files without calling any model', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trip-scout-evals-'));
  const casesPath = join(dir, 'cases.json');
  const resultPath = join(dir, 'run.json');
  writeFileSync(casesPath, JSON.stringify(suite({ skill_metric: true })));
  writeFileSync(resultPath, JSON.stringify(storedResult()));
  const run = spawnSync(process.execPath, [RUNNER, '--cases', casesPath, '--resummarize', resultPath], { encoding: 'utf8', env: { ...process.env, PATH: dir } });
  assert.equal(run.status, 0, run.stderr);
  const rewritten = JSON.parse(readFileSync(resultPath, 'utf8'));
  assert.equal(rewritten.summary.totals.baseline.neutralPassRate, 1);
  assert.match(readFileSync(join(dir, 'run.md'), 'utf8'), /without skill-defined checks 100\.0% -> 100\.0%/);
  assert.match(readFileSync(join(dir, 'run.md'), 'utf8'), /Summary recomputed from the stored check results/);
});
