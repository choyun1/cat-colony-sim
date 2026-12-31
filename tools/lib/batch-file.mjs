// The output files of the batch scripts (tools/batch.mjs and
// tools/steady-neutering.mjs): one JSON line per finished map. This file
// reads them, names the simulator's version, and stops a script from adding
// to a file that was made in another way, because the maps in one file are
// only comparable if they were all made alike.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const readLines = (path) => readFileSync(path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));

// The version of a simulator page, as saved on every batch line. "page" is
// the start of the SHA-256 hash of the page file. It is what is compared, so
// any change to the page is another version, even one to its text only.
// "commit" is for the reader: the oldest commit git finds here with exactly
// that page, or null if there is none.
export function versionOf(pageBytes) {
  const git = (args, input) => execFileSync('git', args, { cwd: fileURLToPath(new URL('../..', import.meta.url)), input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();
  let commit = null;
  try {
    const blob = git(['hash-object', '--stdin'], pageBytes);
    // -m: a page can also be new in a merge
    commit = git(['log', '--reverse', '-m', `--find-object=${blob}`, '--format=%h', '--', 'sim/colony.html']).split('\n')[0] || null;
  } catch {
    // no git here: the hash alone still tells versions apart
  }
  return { page: createHash('sha256').update(pageBytes).digest('hex').slice(0, 16), commit };
}

export const describeVersion = (version) => (version ? `page ${version.page}, commit ${version.commit ?? 'unknown'}` : 'version not recorded');

// The different versions among batch lines, each described once.
export const versionsIn = (lines) => [...new Map(lines.map(({ version }) => [version?.page, describeVersion(version)])).values()];

// A saved value as text: the same text for the same value, whatever the
// order of the settings in it.
function describeValue(value) {
  if (value === undefined) return 'not recorded';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const settings = Object.keys(value).sort().map((key) => `${key}=${JSON.stringify(value[key])}`);
  return settings.join(', ') || "the page's defaults";
}

// The finished maps in outPath (none if there is no such file yet). Throws,
// naming every difference, if any of them was made with another version of
// the simulator or with other values than this run would use.
// expectedFor(line) gives the fields that this run would save on the line of
// that same map, such as { years_run: 6, settings: {} }.
export function linesToResume(outPath, version, expectedFor) {
  const lines = existsSync(outPath) ? readLines(outPath) : [];
  const differences = new Map(); // field name: what the file has, and what this run has
  const note = (field, inFile, here) => {
    if (!differences.has(field)) differences.set(field, { inFile: new Set(), here: new Set() });
    differences.get(field).inFile.add(inFile);
    differences.get(field).here.add(here);
  };
  for (const line of lines) {
    if (line.version?.page !== version.page) note('version', describeVersion(line.version), describeVersion(version));
    for (const [field, value] of Object.entries(expectedFor(line))) {
      const [inFile, here] = [describeValue(line[field]), describeValue(JSON.parse(JSON.stringify(value)))];
      if (inFile !== here) note(field, inFile, here);
    }
  }
  if (differences.size) {
    const list = [...differences].map(([field, { inFile, here }]) => `  ${field}: ${[...inFile].join('; ')} in the file, ${[...here].join('; ')} in this run`);
    throw new Error(`${outPath} has maps made in another way, so nothing was run:\n${list.join('\n')}\nWrite to a new file, or run with what the file was made with.`);
  }
  return lines;
}
