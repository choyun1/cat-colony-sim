# The results page

What usually happens to a colony, from many maps. On the live site it is at
https://choyun1.github.io/cat-colony-sim/results/. It is not the Dashboard tab
of the simulator, which shows the one colony being watched.

- `source.json`: which batch the page shows, the simulator's commit, and the date.
- `page.template.html`: the page's frame and styles.
- `charts.js`: draws the charts. It does no arithmetic beyond percentages.
- `index.html`: the built page. Never edit it by hand.

To show a new batch:

```
node tools/batch.mjs run sim/colony.html results/<folder>/runs.jsonl
# name the file, the commit, and the date in dashboard/source.json, then
node tools/build-results.mjs
```

The batch must use the default settings and have been run on or after
2026-12-24, when batches began to save traits, coats, disease, and food. A
`.jsonl.gz` file works too. CI checks that the page matches its batch.
