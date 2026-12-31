# AGENTS.md

Instructions for AI coding agents (Claude Code, Claude Projects, and others)
working in this repository. `CLAUDE.md` points here. Read this file, then
`docs/HANDOFF.md`, then the newest notes in `notes/` (`notes/README.md` has
the command that lists them), before touching anything.

The owner is **Cho** (Adrian Cho). He reviews and merges every change.

## 1. How Cho works (follow strictly)

1. **Answer questions first. Do no work until he says go.** Do not edit code,
   run simulations or open PRs until he explicitly says to. "Do it", "yes, do
   X", "go" and "run it" are a go. "Sounds good", "ok" and "makes sense" are
   **not**. When a question and a task arrive together, answer, then ask.
2. **For big builds, ask clarifying questions before building.** Anything
   bigger than a fix starts as a short design note (see section 5) and waits
   for his answers.
3. **Make things extremely clear.** He wants to understand what the code
   does. Explain mechanisms plainly, with worked numbers.
4. **Honest, calibrated results.** Report effects as mean ± standard error,
   paired by seed. Say when a result is null, when a number is a guess and
   when you have not checked something. Explain denominators and turnover
   ("19 deaths among roughly 10 cats" needs the births and arrivals beside
   it).
5. **Bias defaults toward slightly more cats rather than fewer.**
6. **American spelling everywhere**: chat, code, identifiers, UI text, help
   text, docs, commit messages.
7. **Realism comes from the literature.** When adding or changing behavior,
   find and cite sources for rates instead of inventing them. Record the
   citation in the change's note (section 3) and, where it helps, in a code
   comment.
8. **Look before a big run.** Before a long batch (more than the 32-map test),
   say what will run, on which version, how long it should take, and what
   will be compared. Wait for his go.

## 2. What is in the repo

See `README.md` for the layout and `src/README.md` for which file holds
what. The simulator's source is in `src/`, as JavaScript modules
(`src/README.md` explains how they fit together, including the setters
used where one file changes another's variable). `node tools/build.mjs` (after `npm ci`) checks them and
bundles them with esbuild into the one self-contained page
`sim/colony.html`. Edit `src/`, never `sim/colony.html` by hand, and
commit the rebuilt page with the change (CI checks that they match).
`docs/HANDOFF.md` section 4 describes the code as it was in one file. Several tools and analysis scripts named in the
handoff were lost when the old session ended (see
`docs/MISSING.md`). **Do not recreate them from memory or guesswork and present them
as the originals.** Rebuild one only when Cho asks, as a new script with its
own checks.

## 3. Ground rules for simulator edits

- **Determinism.** All simulation randomness goes through the seeded `SR()`
  (and `rnd()`, `gauss()`), set in `reset()` from `P.seed` and `P.rix`.
  Never use `Math.random` in sim code. The only allowed uses are the default
  seed, the dice button and the scuffle dust (visual only).
- **After every edit to `src/`:** run `node tools/build.mjs`, then these (setup: `npm ci`;
  Chromium comes from Playwright):

  ```
  node tools/trace.mjs check sim/colony.html tests/golden/traces.json
                                         # about 4 min; "traces match" for
                                         # a change that must not move the sim
  node tools/smoke.mjs                   # a few minutes; expect errors []
  node tools/fuzz.mjs                    # a few minutes; see below
  ```

  The trace check is the replay determinism check and the proof that a
  refactor changed nothing. A behavior change is expected to fail it;
  say so, then record new traces (`record` instead of `check`) in the
  same PR. The fuzz test's baseline is not yet `ISSUES {}`: it reports
  `stalled` once (a thin cat resting by a bowl while it recovers, not
  stuck; see `notes/NOTES.md`, 2026-12-21). A `stalled` flag means a thin
  cat stayed within 20 px of one spot for two days. Report any new kind of
  issue. For behavior changes, also run the 32-map Default test (about
  15 minutes at 1,200 ticks a day) on the version before and after the change and report the
  paired differences ± SE:

  ```
  node tools/batch.mjs run <before html> before.jsonl
  node tools/batch.mjs run sim/colony.html after.jsonl
  node tools/batch.mjs compare before.jsonl after.jsonl
  ```
- After editing `tools/batch.mjs`, `tools/steady-neutering.mjs`, or
  `tools/lib/batch-file.mjs`, run `npm test` (seconds, no browser; CI runs
  it too).
- **No silent behavior changes.** Every change that can move a number gets
  a note: what changed, why, the source, the test run and its result. Put
  it in a new file of its own, `notes/YYYY-MM-DD-short-topic.md`, so that
  open pull requests do not conflict. Never add to `notes/NOTES.md`, which
  is closed. See `notes/README.md`.
- **Keep UI and help text in sync** with behavior. Help text lives in the
  page itself.
- **Use git history, not versioned file copies** (no `colony.v76.html`).
  Tag or label published versions instead (see section 6).
- Do not reformat or minify the source wholesale; diffs must stay
  reviewable. The JavaScript and `styles.css` in `src/` are formatted with
  Prettier: run `npx prettier --write` on a file after editing it. CI
  checks that they stay formatted (`npm run format:check`). To show
  that a change is only formatting, check with
  `node tools/same-code.mjs <old page> sim/colony.html` that the page's
  code is unchanged.
- Files in `src/sim/` that start with `// @ts-check` are type checked: run
  `npm run types:check` after editing `src/` (seconds; CI runs it too) and
  expect no output from the checker. Field descriptions are in
  `src/sim/types.js`; see `src/README.md`.

## 4. Code style

- Readable names for new variables and functions. Existing short names
  (`P`, `S`, `TY`, `SR`, `c.tr`, `c.kn`) stay; do not mass-rename them.
  Short names are fine for formula notation or names taken from a cited
  paper.
- Say reasons in words in comments. A decision label is only a pointer:
  `// range shift for harassed cats (notes/2026-12-22-range-shift.md; Bradshaw 2012 ch. 8)`.
- Every claim gets a test or an independent check.
- Do not copy GPL or other incompatibly licensed code. Implement from papers
  and cite them.

## 5. Writing (notes, docs, PRs, chat)

- **Every claim says what it means.** Define each quantity and its unit
  ("adult deaths per 100 adult-years"). Name the comparison, the measure and
  the source (script, batch folder, paper). Say what it means for the
  project and what limits it. Plain language, no maxims.
- **Batch output gotchas** (from the handoff): `years[i]` is cumulative since
  the start, so years 5 to 10 is `years[9] - years[4]`. `adD` and `kD`
  include exits ("Adopted", "Dispersed", "Removed"); exclude them from
  mortality.
- **Design notes** for anything bigger than a fix go in `docs/design/`. Open
  with "In short" and "Terms", then numbered decisions, each with options
  and a recommendation. Wait for Cho's answers before code. Add dated
  "What came of it (YYYY-MM-DD)" lines as work lands, with the PR number.
- Results produced with AI help are **under review** until Cho has audited
  them. Never say Cho read code line by line.

## 6. Commits, branches, PRs

- **Commit subject:** imperative, sentence case, no type prefix
  (`Fix route cache sharing across streams`, not `fix: ...`).
- **Commit body:** prose wrapped at about 72 columns saying what changed and
  why, plus scope notes such as "Only text changes; sim behavior is
  unchanged."
- **AI attribution trailers** on commits made with AI help:

  ```
  Co-Authored-By: Claude <model> <noreply@anthropic.com>
  Claude-Session: <session URL>
  ```

- **Branches:** agents work on `claude/...` branches, never directly on
  `main`.
- **PR body:** sections **What**, **Checks** (exact commands run and their
  results, or "not run" with the reason) and **Also** (follow-ups, caveats).
  State that AI was used. Cho reviews and merges every PR.
- **The live site** (https://choyun1.github.io/cat-colony-sim/) publishes
  every merge to `main` by itself, after the smoke test passes. When there
  is a reason not to show a change yet, hold the site in the same PR: put
  the commit to keep showing in `.github/pages-version`, with the reason,
  and say so in the PR.
- **Publishing** the simulator to its claude.ai artifact happens only after
  checks pass and Cho says go. Record the artifact version number in
  a new note and in the commit or tag that matches it.
