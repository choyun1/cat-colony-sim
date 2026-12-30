// Build sim/colony.html from the files in src/.
//
//   node tools/build.mjs            write sim/colony.html
//   node tools/build.mjs --check    exit 1 if sim/colony.html is not what
//                                   src/ builds (it must be rebuilt and
//                                   committed with every change to src/)
//
// The page is one self-contained file: src/index.template.html with
// src/styles.css put in place of its line "/* @include styles.css */" and
// the script put in place of its line "// @include script".
//
// The script is made by esbuild, a bundler, from the files listed in
// src/parts.txt. Some of those files are real modules (they import and
// export); the rest are legacy pieces that still share one scope, joined
// in parts.txt order into one "legacy chunk" (see tools/lib/source-parts.mjs,
// which also checks load order, undefined names, and duplicate names before
// anything is bundled). esbuild puts the modules and the chunk into one
// function, in load order, keeping every name as written. It leaves out
// comments: the built page carries none of the comments in src/, which is
// where the code is read and edited. "use strict" is added at the top
// because modules always run in strict mode.
//
// The comment "test hook point" is kept on purpose: tools/lib/test-page.mjs
// adds the test hook right after it, inside the bundle's one scope.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { checkSource, legacyChunk, readParts, resolveImport, root, srcDir } from './lib/source-parts.mjs';

const outPath = join(root, 'sim', 'colony.html');
export const HOOK_MARKER = '/*! test hook point: tools/lib/test-page.mjs adds its hook here; the page does not use it */';

// A type cast for the type checker, /** @type {Cat} */ (x), is a comment
// before a parenthesis. esbuild leaves out other comments but would copy
// these into the page, so they are taken out first. Only the comment goes;
// the pattern cannot match across a line or past the end of a comment. The
// same goes for a line that is only a note to the checker, // @ts-...
const withoutCasts = (text) =>
  text.replace(/\/\*\* @type \{[^\n*]*\} \*\/(?=\s*\()/g, '').replace(/^ *\/\/ @ts-.*$/gm, '');

export async function buildPage() {
  const parts = readParts();
  const chunk = legacyChunk(parts, HOOK_MARKER);
  const { problems, order } = checkSource(parts, chunk);
  if (problems.length) throw new Error('src/ has problems:\n  ' + problems.join('\n  '));
  const moduleText = new Map(parts.filter((p) => p.isModule).map((p) => [p.path, p.text]));

  // esbuild reads files through this plugin: the entry imports the legacy
  // chunk, imports of a legacy piece go to the chunk, and modules are read
  // without their file notes.
  const fromSource = {
    name: 'colony-source',
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (args.path === 'colony:entry') return { path: 'entry', namespace: 'colony' };
        if (args.path === 'colony:legacy') return { path: 'legacy', namespace: 'colony' };
        const path = resolveImport(args.importer === 'legacy' ? '' : args.importer, args.path);
        if (chunk.legacyPaths.has(path)) return { path: 'legacy', namespace: 'colony' };
        if (moduleText.has(path)) return { path, namespace: 'colony' };
        return { errors: [{ text: `cannot find ${args.path} from ${args.importer}` }] };
      });
      build.onLoad({ filter: /.*/, namespace: 'colony' }, (args) => {
        if (args.path === 'entry') return { contents: "import 'colony:legacy';\n", loader: 'js' };
        if (args.path === 'legacy') return { contents: chunk.text, loader: 'js' };
        return { contents: withoutCasts(moduleText.get(args.path)), loader: 'js' };
      });
    },
  };
  const result = await esbuild.build({
    entryPoints: ['colony:entry'],
    bundle: true,
    format: 'iife',
    write: false,
    charset: 'utf8',
    legalComments: 'inline',
    banner: { js: '"use strict";' },
    plugins: [fromSource],
    logLevel: 'silent',
    metafile: true,
  });
  // the bundle must hold the files in the load order the checks assumed
  const bundled = Object.keys(result.metafile.inputs).map((key) => key.replace(/^colony:/, '')).filter((key) => key !== 'entry').map((key) => (key === 'legacy' ? 'legacy chunk' : key));
  if (bundled.join() !== order.join()) throw new Error(`load order differs from the checked one:\n  bundle:  ${bundled.join(', ')}\n  checked: ${order.join(', ')}`);

  const script = result.outputFiles[0].text;
  const styles = readFileSync(join(srcDir, 'styles.css'), 'utf8');
  const template = readFileSync(join(srcDir, 'index.template.html'), 'utf8');
  const replaceLine = (text, marker, content) => {
    const line = marker + '\n';
    if (text.split(line).length !== 2) throw new Error(`template must hold the line "${marker}" exactly once`);
    return text.replace(line, () => content);
  };
  return replaceLine(replaceLine(template, '/* @include styles.css */', styles), '// @include script', script);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const page = await buildPage();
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
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
