// Build sim/colony.html from the files in src/.
//
//   node tools/build.mjs            write sim/colony.html
//   node tools/build.mjs --check    exit 1 if sim/colony.html is not what
//                                   src/ builds (it must be rebuilt and
//                                   committed with every change to src/)
//
// The simulator is still one script in one shared scope: every file in
// src/sim/ and src/ui/ is a piece of that script, and src/parts.txt says
// in which order the pieces are joined. Nothing is renamed or rewritten;
// the build only joins text:
//   1. src/index.template.html is the page; its line
//      "/* @include styles.css */" is replaced by src/styles.css, and its
//      line "// @include parts.txt" by every file listed in src/parts.txt,
//      in that order.
//   2. Lines at the top of a piece that start with "//#" are notes about
//      that file (what it holds) and are left out.
// Because the pieces are only joined, the built page is byte for byte the
// page the pieces were cut from, which `--check` confirms.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const outPath = join(root, 'sim', 'colony.html');

function withoutFileNotes(text) {
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length && lines[i].startsWith('//#')) i++;
  // the notes end with one blank line, which is also left out
  if (i > 0 && lines[i] === '') i++;
  return lines.slice(i).join('\n');
}

export function buildPage() {
  const partList = readFileSync(join(srcDir, 'parts.txt'), 'utf8').split('\n').filter((line) => line.trim());
  const script = partList.map((part) => withoutFileNotes(readFileSync(join(srcDir, part), 'utf8'))).join('');
  const styles = readFileSync(join(srcDir, 'styles.css'), 'utf8');
  const template = readFileSync(join(srcDir, 'index.template.html'), 'utf8');
  const replaceLine = (text, marker, content) => {
    const line = marker + '\n';
    if (text.split(line).length !== 2) throw new Error(`template must hold the line "${marker}" exactly once`);
    return text.replace(line, () => content);
  };
  return replaceLine(replaceLine(template, '/* @include styles.css */', styles), '// @include parts.txt', script);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = buildPage();
  if (process.argv.includes('--check')) {
    const current = readFileSync(outPath, 'utf8');
    if (current !== page) {
      console.error('sim/colony.html is out of date with src/: run node tools/build.mjs and commit the result');
      process.exit(1);
    }
    console.log('sim/colony.html matches src/');
  } else {
    writeFileSync(outPath, page);
    console.log(`wrote sim/colony.html (${page.length} characters)`);
  }
}
