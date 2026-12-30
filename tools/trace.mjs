// Golden traces: prove that two versions of the simulator behave
// identically.
//
//   node tools/trace.mjs record <simulator html> <traces json>
//   node tools/trace.mjs check  <simulator html> <traces json>
//
// For every case in tools/trace-cases.mjs this loads a fresh test page
// (tools/make-test-page.mjs), pauses the page's own loop, applies the
// case's settings, calls reset(), and steps the simulation day by day. At
// day 0 and every 5 days it records a SHA-256 hash of the full state
// (tools/lib/fingerprint.js) and the number of random draws so far.
//
// "record" writes those hashes to the traces file. "check" runs the same
// cases and compares: the versions match only if every hash at every
// checkpoint is identical. A refactor that moves one cat by one bit, or
// draws one extra random number, fails. On a mismatch it names the first
// day that differs for each case.
//
// Each case gets a new page because some globals (the route cache, for
// example) survive reset(); a fresh page makes every case independent of
// the ones before it. Cases run in parallel, one page per worker; set
// WORKERS to change the default of 4.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { buildTestPage } from './lib/test-page.mjs';
import { traceCases } from './trace-cases.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fingerprintSource = readFileSync(join(here, 'lib', 'fingerprint.js'), 'utf8');
const checkpointEvery = 5; // days

export async function runCase(browser, pageUrl, traceCase) {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(pageUrl, { waitUntil: 'load' });
  await page.addScriptTag({ content: fingerprintSource });
  const checkpoints = await page.evaluate(
    async ({ settings, days, every }) => {
      const colony = window.__colony;
      colony.pauseUi();
      Object.assign(colony.P, { rix: 0 }, settings);
      colony.reset();
      const out = [];
      const mark = async (day) => {
        const print = await window.__fingerprint();
        out.push({ day, hash: print.hash, draws: colony.randomDraws(), cats: colony.S.cats.length });
      };
      await mark(0);
      for (let day = 1; day <= days; day++) {
        for (let t = 0; t < colony.DAY; t++) colony.step();
        if (day % every === 0 || day === days) await mark(day);
      }
      return out;
    },
    { settings: traceCase.settings, days: traceCase.days, every: checkpointEvery }
  );
  await page.close();
  return { name: traceCase.name, settings: traceCase.settings, days: traceCase.days, pageErrors, checkpoints };
}

export async function runAll(simulatorPath, cases = traceCases, workers = Number(process.env.WORKERS || 4)) {
  // Fonts come from Google; block that request so runs work offline and
  // are not slowed by the network. It does not affect the simulation.
  const pageHtml = buildTestPage(readFileSync(simulatorPath, 'utf8')).replace(
    /<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,
    ''
  );
  // The page is loaded from a file, not set as content, because the hash
  // uses crypto.subtle, which browsers offer only on file:// and https://.
  const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-trace-')), 'test.html');
  writeFileSync(pagePath, pageHtml);
  const pageUrl = pathToFileURL(pagePath).href;
  const browser = await chromium.launch();
  const results = new Array(cases.length);
  let next = 0;
  const worker = async () => {
    while (next < cases.length) {
      const caseNumber = next++;
      const t0 = Date.now();
      results[caseNumber] = await runCase(browser, pageUrl, cases[caseNumber]);
      const last = results[caseNumber].checkpoints.at(-1);
      console.error(`${cases[caseNumber].name}: ${cases[caseNumber].days} days, ${last.cats} cats, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  };
  await Promise.all(Array.from({ length: workers }, worker));
  await browser.close();
  return results;
}

function compare(golden, fresh) {
  const problems = [];
  const byName = new Map(golden.cases.map((c) => [c.name, c]));
  for (const run of fresh) {
    const want = byName.get(run.name);
    if (!want) { problems.push(`${run.name}: not in the golden file`); continue; }
    if (run.pageErrors.length) problems.push(`${run.name}: page errors: ${run.pageErrors.join(' | ')}`);
    const firstBad = run.checkpoints.find((checkpoint, i) => {
      const expected = want.checkpoints[i];
      return !expected || expected.day !== checkpoint.day || expected.hash !== checkpoint.hash || expected.draws !== checkpoint.draws;
    });
    if (firstBad) {
      const expected = want.checkpoints.find((c) => c.day === firstBad.day);
      problems.push(
        `${run.name}: first difference at day ${firstBad.day}` +
          (expected ? ` (random draws ${expected.draws} expected, ${firstBad.draws} now; cats ${expected.cats} expected, ${firstBad.cats} now)` : '')
      );
    } else if (want.checkpoints.length !== run.checkpoints.length) {
      problems.push(`${run.name}: ${want.checkpoints.length} checkpoints expected, ${run.checkpoints.length} now`);
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, simulatorPath, tracesPath] = process.argv.slice(2);
  if (!['record', 'check'].includes(mode) || !simulatorPath || !tracesPath) {
    console.error('usage: node tools/trace.mjs record|check <simulator html> <traces json>');
    process.exit(2);
  }
  const t0 = Date.now();
  const results = await runAll(simulatorPath);
  const seconds = ((Date.now() - t0) / 1000).toFixed(0);
  if (mode === 'record') {
    const errors = results.filter((r) => r.pageErrors.length);
    if (errors.length) {
      console.error('page errors; not recording:', errors.map((r) => r.name + ': ' + r.pageErrors[0]).join('\n'));
      process.exit(1);
    }
    // Name the commit the file came from, and say if it had local edits.
    let commit = 'unknown commit';
    try {
      commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
      if (execFileSync('git', ['status', '--porcelain', '--', simulatorPath], { encoding: 'utf8' }).trim()) commit += ' with uncommitted edits';
    } catch {}
    const file = { recordedFrom: `${simulatorPath} at commit ${commit}`, recordedAt: new Date().toISOString(), checkpointEvery, cases: results };
    writeFileSync(tracesPath, JSON.stringify(file, null, 1) + '\n');
    console.log(`recorded ${results.length} cases in ${seconds} s to ${tracesPath}`);
  } else {
    const problems = compare(JSON.parse(readFileSync(tracesPath, 'utf8')), results);
    if (problems.length) {
      console.log('TRACES DIFFER\n' + problems.join('\n'));
      process.exit(1);
    }
    console.log(`traces match: ${results.length} cases, every checkpoint identical (${seconds} s)`);
  }
}
