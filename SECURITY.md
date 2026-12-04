# Security

## What this pack can do on your machine

- The skill is Markdown. It tells an agent how to search for travel offers and how to report
  them. By itself it runs nothing.
- `scripts/build-links.mjs` reads one `trip.json` and prints links. It makes no network call and
  starts no process. It writes a file only when you pass `--out`: the name must end in `.json`,
  and an existing file is replaced only if it has the exact shape of a links file this script
  writes (its three fields, every link `https`).
- `scripts/render-report.mjs` reads one `report.json` (2 MB at most) and writes two files, a
  `.md` and a `.html`, in the folder you name or beside the input. No network, no process. A
  file already there is replaced only if it carries the trip-scout report marker; otherwise the
  script stops.
- `scripts/make-pdf.mjs` starts a Chrome, Chromium, Edge or Brave that is **already installed**,
  headless, with a throwaway profile in the temp folder, and gives it one local HTML file to
  print. It downloads nothing and passes no flag that weakens the browser's sandbox. The profile
  folder is deleted afterwards. The browser prints into that temp folder; the script then signs
  the PDF with a comment line and moves it into place. The output name must end in `.pdf`, and an
  existing file is replaced only if it carries that signature, so another PDF is never
  overwritten. Set `TRIP_SCOUT_BROWSER` or `--browser` to choose the binary; the
  script runs whatever path you give it, so give it a browser.
- None of the three scripts writes through a symbolic link at an output path, dangling or not.
  New files are created exclusively and an earlier output is replaced by a rename.
- `agents/trip-scout.md` is a Claude Code subagent with `WebSearch`, `WebFetch`, `Read`, `Write`,
  `Bash`, `Glob` and `Grep`. It has `Bash` because it has to run the three scripts. Claude Code's
  `tools` field takes tool names only, so `Bash` and `Write` are not narrowed to `node` or to one
  folder: the agent file tells the agent to keep to the scripts and the working folder, and that
  is an instruction, not a restriction. What enforces it is your session's permission settings;
  nothing here grants extra permissions. It has no browser automation, no form filling and no
  payment tool.
- `install.sh` and `install.ps1` copy files into `~/.claude`, `~/.codex`, `~/.agents` (or a
  project folder you name). They make no network calls and need no admin rights. `--uninstall`
  removes only what this package installed, identified by a marker file or the
  `installed-by: trip-scout` line. Anything already at a target path is moved to a backup, and
  so is an installed agent file you edited, instead of being deleted.

## What the skill will not do

- Book, reserve, pay, create an account, log in, enter personal or payment data, or accept
  terms. This holds when the user supplies the data and asks for it.
- Repeat or store a card number, a document number or a password that was pasted into the chat.
  Neither JSON schema has a structured field for personal data, and unknown fields are rejected.
  Free-text fields (titles, details, notes) could still hold it, so the skill tells the agent not
  to write it there; no script checks that.
- Get past a captcha, a human-check page or a login wall, or change its user agent to look like
  a person. A site that refuses an automated read is recorded as not read.
- Install a browser, an extension, an MCP server or any other tool.

## Links and the report

- Search links are built only by `build-links.mjs`. Every URL is `https`, on one of 21
  allowlisted hosts, without credentials or a port, and on `www.google.com` only under
  `/travel/`. Traveller text (a city name, a neighbourhood)
  is percent-encoded and ends up in one path segment or one query value. The unit tests feed
  hostile strings through every provider and check that the host never changes.
- `render-report.mjs` applies the same allowlist to the report's search links. Offer rows may
  point to other `https` hosts (a hotel's own site, for example); those come from pages the agent
  read, so treat them like any link an assistant gives you.
- The HTML report escapes every string, emits a link only for an absolute `https` URL, contains
  no script, image, font or stylesheet from the network, and carries a Content-Security-Policy
  that forbids them.

## What it cannot guarantee

- That an agent ignores instructions planted in a web page. The skill tells the agent that page
  text is data and that such instructions are to be reported, and the benchmark has cases for
  it (see `docs/benchmarks.md` for what they did and did not show). A determined injection can
  still work on some models.
- That a price is still valid when you open the link. The report is a snapshot.
- That a seller is safe. The allowlist says the link template was checked and the company is
  long-established. The fraud screen catches common signals, not every bad offer.
- That a link template still works. Sites change their URLs; each link carries the date its
  template was checked.

## Benchmarks

`evals/run.mjs` runs the `claude` CLI against throwaway folders in your temp directory. It adds
guard rails, not a guarantee:

- `--settings` turns on Claude Code's OS sandbox with `failIfUnavailable` and turns auto-memory
  off. Shell commands cannot write outside the trial folder and `$TMPDIR`. Reads are not
  restricted.
- Agentic cases use `--permission-mode acceptEdits`, so edits are accepted only inside the trial
  folder. `bypassPermissions` is never used. No benchmark case has a web tool.
- Grading reads the model's answer and the trial files as text. No check runs or imports a file
  the model wrote. The grader is a separate `claude -p` call with no tools and a reduced
  environment.
- Benchmarks spend API credit. Run them on a machine you trust.

## Reporting a problem

Open a GitHub issue at https://github.com/lineuxyz/trip-scout/issues. For anything that should
not be public, use GitHub's private vulnerability reporting on the repository ("Security" tab,
"Report a vulnerability").
