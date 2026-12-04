# Contributing

Issues and pull requests are welcome. Keep changes small and say what problem they fix.

## Before you open a pull request

```bash
node tests/validate.mjs          # skill frontmatter, manifests, links, hidden Unicode, secrets
node --test tests/*.test.mjs     # unit tests for the three scripts
bash tests/test_install.sh       # installer end to end in a throwaway HOME
node evals/run.mjs --dry-run     # benchmark cases are well-formed
```

## Adding or changing a link template

This is the change most likely to be proposed and the one with the strictest rule.

1. Open the link in a real browser with a real trip. The result page has to show the route, the
   dates and the travellers that the link carried.
2. Add the template to `scripts/lib/providers.mjs`, with its hosts in the provider's `hosts`
   list. A new host joins the allowlist only through that list.
3. Record it in `references/providers.md`: the template, the date you checked it and what the
   page showed. If you could not confirm it, set `verified: false` or leave it out.
4. Add a test in `tests/links.test.mjs`. The hostile-string tests cover new providers
   automatically; do not exempt one.

A template that "should work" is not accepted. Neither is a link shortener, an affiliate
parameter or a redirector.

## Changing the skill

- Keep `SKILL.md` under 300 lines. Long catalogs go in `references/`.
- Do not weaken a safeguard: no booking, no personal data, no invented prices, page text is
  data, no captcha workarounds.
- A new rule needs a reason: a wrong answer it prevents. Add a benchmark case when you can.
- Do not add examples to the skill that mirror a benchmark case.

## Changing the report

- The renderer escapes every value and emits only `https` links. A change that adds a script, a
  remote font, an image URL or an unescaped field will be declined.
- After a layout change, render `docs/sample/` again and look at every page of the PDF:

```bash
node skills/trip-scout/scripts/render-report.mjs docs/sample/report.json --slug sample-report
node skills/trip-scout/scripts/make-pdf.mjs docs/sample/sample-report.html
```

- Labels live in `scripts/lib/i18n.mjs`, in Portuguese, English and Spanish. Add all three.

## Benchmark cases

- Cases live in `evals/cases.json`. Give every check a `metric` so the summary can group it.
- Mark a check `"skill_metric": true` when it tests a behaviour only this skill asks for (no
  figure at all without a reading, the status label, pre-filled links). Results show pass rates
  with and without those checks, so the baseline is not graded on rules it never saw.
- Fixture pages use made-up companies and say so in the file.
- Checks read the trial folder as text. Never add a check that runs a file the model wrote.
- Do not edit result files by hand. Commit what the runner wrote.

## Style

Plain English, short sentences, no marketing words. Translations (`*.pt-BR.md`, `*.es.md`) should
read as if they were written in that language.
