// Build a test page: the simulator plus a small hook that lets scripts
// drive it.
//
// Usage: node tools/make-test-page.mjs <simulator html> <output html>
//
// All of the simulator's code sits inside one block ({ ... }) in a single
// <script>, so nothing in it is visible from outside. This script inserts
// a few lines just before that block closes. They define
// window.__colony, which gives test scripts:
//   - read access to the settings P and the state S, and to the map
//     globals that live outside S (LY, ROADS, STREAMS, BRIDGES, the masks);
//   - reset() and step(), the same functions the page itself calls;
//   - pauseUi(), which sets `busy`, the flag the page already sets during
//     fast-forward and batch runs. While it is set the animation loop does
//     not step or draw, and the visual-only speech bubbles and fight dust
//     are skipped, so a script controls every tick;
//   - drawOnlyLoop() and the drawing functions draw, ui, drawCharts, and
//     updateInsp, so the smoke test can check that drawing between ticks
//     does not change the simulation;
//   - water(x, y), the simulator's own water test, for the fuzz test;
//   - randomDraws(), the number of times the seeded generator SR has been
//     called since reset() finished (map generation is not counted;
//     the day-0 state hash covers it). The hook counts calls by wrapping SR
//     after reset() seeds it; the wrapper returns the same numbers.
// Nothing else in the page changes, so the page behaves exactly like the
// original apart from the hook.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildTestPage } from './lib/test-page.mjs';

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  console.error('usage: node tools/make-test-page.mjs <simulator html> <output html>');
  process.exit(2);
}
writeFileSync(outputPath, buildTestPage(readFileSync(inputPath, 'utf8')));
console.log(`wrote ${outputPath}`);
