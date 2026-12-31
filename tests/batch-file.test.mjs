// Checks that tools/batch.mjs and tools/steady-neutering.mjs add to an output
// file only if its maps were made in the same way: the same version of the
// simulator, the same settings, and the same number of years.
//
//   npm test
//
// The scripts are run as a person would run them. No browser is needed: each
// file already holds every map asked for, so a script that accepts the file
// has nothing to run, and one that refuses it stops before opening a browser.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { versionOf } from '../tools/lib/batch-file.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const simulator = join(root, 'sim', 'colony.html');
const version = versionOf(readFileSync(simulator));
const otherVersion = { page: '0123456789abcdef', commit: 'abc1234' };
const folder = mkdtempSync(join(tmpdir(), 'batch-file-test-'));
after(() => rmSync(folder, { recursive: true }));

// Runs a script on a file with these lines. Returns its exit code and error
// output, and checks that the file is left as it was.
function resume(script, lines, args) {
  const outPath = join(folder, 'out.jsonl');
  const text = lines.map((line) => JSON.stringify(line) + '\n').join('');
  writeFileSync(outPath, text);
  const command = script === 'batch.mjs' ? ['run', simulator, outPath] : [simulator, outPath];
  const { status, stderr } = spawnSync(process.execPath, [join(root, 'tools', script), ...command, ...args], { encoding: 'utf8' });
  assert.equal(readFileSync(outPath, 'utf8'), text, 'the file must not change');
  return { status, stderr };
}

function assertAccepted({ status, stderr }) {
  assert.equal(status, 0, stderr);
  assert.match(stderr, /^0 maps to run/);
}

function assertRefused({ status, stderr }, ...differences) {
  assert.notEqual(status, 0, 'the file must be refused');
  for (const difference of differences) assert.ok(stderr.includes(difference), `expected "${difference}" in:\n${stderr}`);
  const named = stderr.split('\n').filter((line) => / in the file, .* in this run$/.test(line));
  assert.equal(named.length, differences.length, `only these differences must be named:\n${stderr}`);
}

const here = `page ${version.page}, commit ${version.commit ?? 'unknown'} in this run`;

const batchLine = { land: 'Farmstead', seed: 1001, settings: { adopt: false, imm: 2 }, years_run: 6, version };
const batchArgs = ['--lands', 'Farmstead', '--seeds', '1001', '--set', 'imm=2', '--set', 'adopt=false'];
const batch = (changes, args = batchArgs) => resume('batch.mjs', [batchLine, { ...batchLine, seed: 1002, ...changes }], args);

test('batch: resumes a file made in the same way, whatever the order of the settings', () => {
  assertAccepted(batch({}));
});
test('batch: refuses another version, and names both', () => {
  assertRefused(batch({ version: otherVersion }), `version: page 0123456789abcdef, commit abc1234 in the file, ${here}`);
});
test('batch: refuses a file that does not say its version', () => {
  assertRefused(batch({ version: undefined }), `version: version not recorded in the file, ${here}`);
});
test('batch: refuses another value of a setting', () => {
  assertRefused(batch({ settings: { adopt: false, imm: 3 } }), 'settings: adopt=false, imm=3 in the file, adopt=false, imm=2 in this run');
});
test('batch: refuses changed settings when this run uses the defaults', () => {
  assertRefused(batch({}, ['--lands', 'Farmstead', '--seeds', '1001']), "settings: adopt=false, imm=2 in the file, the page's defaults in this run");
});
test('batch: refuses another number of years', () => {
  assertRefused(batch({}, [...batchArgs, '--years', '10']), 'years_run: 6 in the file, 10 in this run');
});
test('batch: names every difference at once', () => {
  assertRefused(batch({ version: otherVersion, years_run: 4, settings: {} }), 'version: page 0123', 'years_run: 4 in the file', "settings: the page's defaults in the file");
});

const peopleOff = { tnrMode: 'Off', adopt: false, kitadopt: false, ac: false };
const common = { rate: 10, land: 'Old city', seed: 1001, warmup: 4, years_after: 20, keepRank: false, rehoming: false, version };
const isolated = { ...common, condition: 'isolated', settings: { ...peopleOff, imm: 0, dump: 0 } };
const newcomers = { ...common, condition: 'newcomers', settings: peopleOff };
const neuteringArgs = ['--rates', '10', '--seeds', '1001'];
const neutering = (changes, args = []) => resume('steady-neutering.mjs', [isolated, { ...newcomers, ...changes }], [...neuteringArgs, ...args]);

test('steady-neutering: resumes a file made in the same way, with both conditions in it', () => {
  assertAccepted(neutering({}));
});
test('steady-neutering: refuses another version, and names both', () => {
  assertRefused(neutering({ version: otherVersion }), `version: page 0123456789abcdef, commit abc1234 in the file, ${here}`);
});
test('steady-neutering: refuses a file from before the version was saved', () => {
  assertRefused(neutering({ version: undefined, rehoming: undefined }), 'version: version not recorded in the file', 'rehoming: not recorded in the file, false in this run');
});
test('steady-neutering: refuses other settings for the same condition', () => {
  assertRefused(neutering({ settings: { ...peopleOff, ac: true } }), 'settings: ac=true, adopt=false, kitadopt=false, tnrMode="Off" in the file');
});
test('steady-neutering: refuses other years, warmup, rank, or rehoming', () => {
  assertRefused(neutering({}, ['--years', '10']), 'years_after: 20 in the file, 10 in this run');
  assertRefused(neutering({}, ['--warmup', '2']), 'warmup: 4 in the file, 2 in this run');
  assertRefused(neutering({}, ['--keep-rank']), 'keepRank: false in the file, true in this run');
  assertRefused(neutering({}, ['--rehoming']), 'rehoming: false in the file, true in this run');
});
