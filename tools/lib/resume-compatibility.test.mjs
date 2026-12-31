import assert from 'node:assert/strict';
import test from 'node:test';
import { assertBatchResumeCompatible, assertNeuteringResumeCompatible } from './resume-compatibility.mjs';

const version = { page: 'page-a', commit: 'abc1234' };

test('batch resume accepts the same page, settings and years regardless of setting key order', () => {
  assert.doesNotThrow(() => assertBatchResumeCompatible(
    [{ version, settings: { rain: true, cats: 10 }, years_run: 6 }],
    { version, settings: { cats: 10, rain: true }, years: 6 }, 'batch.jsonl',
  ));
});

test('batch resume rejects changed simulator version, settings or years', () => {
  const row = { version, settings: { cats: 10 }, years_run: 6 };
  assert.throws(() => assertBatchResumeCompatible([{ ...row, version: { page: 'page-b' } }], { version, settings: row.settings, years: 6 }, 'batch.jsonl'), /another version/);
  assert.throws(() => assertBatchResumeCompatible([row], { version, settings: { cats: 11 }, years: 6 }, 'batch.jsonl'), /different settings/);
  assert.throws(() => assertBatchResumeCompatible([row], { version, settings: row.settings, years: 7 }, 'batch.jsonl'), /different settings/);
});

const neuteringOptions = {
  version,
  warmup: 4,
  years: 20,
  keepRank: false,
  rehoming: false,
  settingsForCondition: (condition) => ({ condition }),
};
const neuteringRow = { version, condition: 'isolated', settings: { condition: 'isolated' }, warmup: 4, years_after: 20, keepRank: false, rehoming: false };

test('steady-neutering resume accepts matching page and run options', () => {
  assert.doesNotThrow(() => assertNeuteringResumeCompatible([neuteringRow], neuteringOptions, 'neutering.jsonl'));
});

test('steady-neutering resume rejects changed page version and run options', () => {
  assert.throws(() => assertNeuteringResumeCompatible([{ ...neuteringRow, version: { page: 'page-b' } }], neuteringOptions, 'neutering.jsonl'), /another version/);
  assert.throws(() => assertNeuteringResumeCompatible([neuteringRow], { ...neuteringOptions, warmup: 5 }, 'neutering.jsonl'), /different settings/);
  assert.throws(() => assertNeuteringResumeCompatible([neuteringRow], { ...neuteringOptions, years: 21 }, 'neutering.jsonl'), /different settings/);
  assert.throws(() => assertNeuteringResumeCompatible([neuteringRow], { ...neuteringOptions, keepRank: true }, 'neutering.jsonl'), /different settings/);
  assert.throws(() => assertNeuteringResumeCompatible([neuteringRow], { ...neuteringOptions, rehoming: true }, 'neutering.jsonl'), /different settings/);
});
