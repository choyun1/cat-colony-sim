# 2026-12-22: the live site updates itself

- **What changed:** https://choyun1.github.io/cat-colony-sim/ used to show one
  chosen commit and moved only through a pull request (last to 0c55534). Now
  every merge to `main` publishes the page as it is on `main`. Cho asked for
  the site to always update unless there is an explicit reason not to. No
  simulator code changed. The claude.ai artifact is not affected and still
  shows v74.
- **What the site gains the first time:** everything merged since 0c55534. The
  change that moves the simulation is the 1,200-tick day (PR 91).
- **Holding it back:** put a commit id or tag in `.github/pages-version` in
  place of `latest`, with the reason in a comment. The site then stays there
  until the file says `latest` again.
- **Safety check:** before publishing, the workflow checks that the page
  matches `src/` and runs the smoke test (2 minutes here). If either
  fails, nothing is published and the site keeps the version it had. The
  golden traces, the fuzz test and the 32-map test are not run there; they
  stay part of checking each pull request.
