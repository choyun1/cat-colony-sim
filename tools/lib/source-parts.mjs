// Reads the simulator's source files in src/ and checks how they fit
// together. Used by tools/build.mjs.
//
// The source is part way through a change from one shared script to real
// JavaScript modules (docs/design/refactor-and-pages.md, step 2). A file
// listed in src/parts.txt is either
//   - a module: it has import or export lines and its own scope, or
//   - a legacy piece: no import or export lines. All legacy pieces are
//     joined, in parts.txt order, into one "legacy chunk" that shares one
//     scope, exactly as the whole script did before.
// The legacy chunk imports everything the modules export, and a module may
// import from a legacy piece by that piece's file name (the build points
// such imports at the legacy chunk), so the source already reads the way
// it will once every piece is a module.
//
// Checked here, because the bundler would not catch them (the first three
// are things the old shared script did not have to worry about; the
// fourth keeps the simulation free of page code):
//   1. Load order. Modules run before the legacy chunk, in the order their
//      imports are reached. A bundle turns top-level `let` and `const` into
//      `var`, so code that ran too early would read `undefined` instead of
//      failing. checkLoadOrder() finds every name a file reads while it
//      loads (outside functions, plus what the functions it calls while
//      loading read) and fails if that name comes from a file that loads
//      later.
//   2. Names that are not defined anywhere (a missing import), and
//      assignments to imported names, which modules do not allow: ESLint's
//      no-undef and no-import-assign rules, with the browser's globals.
//   3. Top-level names must stay unique across all files, as they were in
//      the shared script. The bundler would otherwise rename one of two
//      equal names, and the test hook (tools/lib/test-page.mjs), which
//      reads names such as S and SR from the bundle's one scope, could
//      then read the wrong variable.
//   4. Files in sim/ import only from sim/: the simulation does not depend
//      on the page, which it tells about speech bubbles, fight clouds,
//      resizing and repainting through sim/view-hooks.js.
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import * as eslintScope from 'eslint-scope';
import { Linter } from 'eslint';
import globals from 'globals';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const srcDir = join(root, 'src');
export const LEGACY = 'legacy chunk';

const parseOptions = { ecmaVersion: 'latest', sourceType: 'module', range: true, loc: true };

// Lines at the top of a file that start with "//#" are notes about that
// file (what it holds); they and the blank line after them are left out.
// noteLines says how many lines were left out, to report true line numbers.
export function withoutFileNotes(text) {
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length && lines[i].startsWith('//#')) i++;
  if (i > 0 && lines[i] === '') i++;
  return { text: lines.slice(i).join('\n'), noteLines: i };
}

function namesInPattern(pattern, out) {
  if (!pattern) return out;
  if (pattern.type === 'Identifier') out.push(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const p of pattern.properties) namesInPattern(p.type === 'RestElement' ? p.argument : p.value, out);
  else if (pattern.type === 'ArrayPattern') for (const p of pattern.elements) namesInPattern(p, out);
  else if (pattern.type === 'RestElement') namesInPattern(pattern.argument, out);
  else if (pattern.type === 'AssignmentPattern') namesInPattern(pattern.left, out);
  return out;
}

function declaredNames(declaration) {
  if (!declaration) return [];
  if (declaration.type === 'VariableDeclaration') return declaration.declarations.flatMap((d) => namesInPattern(d.id, []));
  if (declaration.id) return [declaration.id.name];
  return [];
}

// What one file declares at its top level, exports and imports.
function describe(path, { text, noteLines }) {
  const ast = espree.parse(text, parseOptions);
  const topLevel = [];
  const exported = [];
  const imports = [];
  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') {
      imports.push({ from: node.source.value, names: node.specifiers.map((s) => {
        if (s.type !== 'ImportSpecifier' || s.imported.name !== s.local.name) throw new Error(`${path}: only plain named imports ("import { a } from") are used here`);
        return s.local.name;
      }) });
    } else if (node.type === 'ExportNamedDeclaration') {
      if (node.source) throw new Error(`${path}: re-exports are not used here`);
      const names = node.declaration ? declaredNames(node.declaration) : node.specifiers.map((s) => s.exported.name);
      topLevel.push(...declaredNames(node.declaration));
      exported.push(...names);
    } else if (node.type === 'ExportDefaultDeclaration' || node.type === 'ExportAllDeclaration') {
      throw new Error(`${path}: only named exports are used here`);
    } else {
      topLevel.push(...declaredNames(node.type === 'VariableDeclaration' || node.type.endsWith('Declaration') ? node : null));
    }
  }
  return { path, text, noteLines, ast, isModule: imports.length > 0 || exported.length > 0, topLevel, exported, imports };
}

export function readParts() {
  const list = readFileSync(join(srcDir, 'parts.txt'), 'utf8').split('\n').filter((line) => line.trim());
  return list.map((path) => describe(path, withoutFileNotes(readFileSync(join(srcDir, path), 'utf8'))));
}

// The path, relative to src/, that an import in file `from` names.
export function resolveImport(from, specifier) {
  return normalize(join(dirname(from), specifier)).split('\\').join('/');
}

// Builds the legacy chunk's text and says which line of it came from which
// file, so that errors can name the file.
export function legacyChunk(parts, hookMarker) {
  const modules = parts.filter((p) => p.isModule);
  const legacy = parts.filter((p) => !p.isModule);
  const legacyPaths = new Set(legacy.map((p) => p.path));
  // names that modules import from legacy pieces, which the chunk exports
  const wanted = new Set();
  for (const m of modules) for (const imp of m.imports) if (legacyPaths.has(resolveImport(m.path, imp.from))) for (const n of imp.names) wanted.add(n);
  let text = '';
  const lineSources = []; // [first line in chunk, path]
  const add = (chunk, path, noteLines = 0) => { lineSources.push([text.split('\n').length, path, noteLines]); text += chunk; };
  // every module is imported, in parts.txt order, so that modules with no
  // exports (page code that only runs) are in the page too
  add(modules.map((m) => (m.exported.length ? `import { ${m.exported.join(', ')} } from './${m.path}';\n` : `import './${m.path}';\n`)).join(''), '(generated import lines)');
  for (const p of legacy) add(p.text, p.path, p.noteLines);
  add(`${wanted.size ? `export { ${[...wanted].join(', ')} };\n` : ''}${hookMarker}\n`, '(generated export line)');
  return { text, lineSources, legacyPaths };
}

function sourceOfLine(lineSources, line) {
  let found = lineSources[0];
  for (const entry of lineSources) if (entry[0] <= line) found = entry;
  return { path: found[1], line: line - found[0] + 1 + found[2] };
}

// Every check; returns a list of problems (empty when all is well) and the
// order in which the files load.
export function checkSource(parts, chunk) {
  const problems = [];
  const modules = parts.filter((p) => p.isModule);
  const byPath = new Map(parts.map((p) => [p.path, p]));
  const nodeOf = (path) => (chunk.legacyPaths.has(path) ? LEGACY : path);

  // 3. unique top-level names
  const owner = new Map();
  for (const p of parts) for (const name of p.topLevel) {
    if (owner.has(name)) problems.push(`"${name}" is declared at the top of both ${owner.get(name)} and ${p.path}; top-level names must stay unique`);
    else owner.set(name, p.path);
  }

  // imports must name real files, and names from a legacy piece must be
  // declared in that piece
  for (const m of modules) for (const imp of m.imports) {
    const target = byPath.get(resolveImport(m.path, imp.from));
    if (!target) { problems.push(`${m.path} imports from ${imp.from}, which is not listed in src/parts.txt`); continue; }
    for (const name of imp.names) if (!target.topLevel.includes(name)) problems.push(`${m.path} imports "${name}" from ${target.path}, which does not declare it`);
  }

  // the simulation must not depend on the page: files in sim/ import only
  // from sim/, and tell the page about what it shows through
  // sim/view-hooks.js
  for (const m of modules) if (m.path.startsWith('sim/')) for (const imp of m.imports) {
    const target = resolveImport(m.path, imp.from);
    if (!target.startsWith('sim/')) problems.push(`${m.path} imports from ${target}; files in sim/ may import only from sim/`);
  }

  // load order: depth first from the legacy chunk, which imports the
  // modules in parts.txt order (the order JavaScript and the bundler use)
  const deps = new Map([[LEGACY, modules.map((m) => m.path)]]);
  for (const m of modules) deps.set(m.path, m.imports.map((imp) => nodeOf(resolveImport(m.path, imp.from))));
  const order = [];
  const seen = new Set();
  const visit = (node) => { if (seen.has(node)) return; seen.add(node); for (const d of deps.get(node) || []) visit(d); order.push(node); };
  visit(LEGACY);
  for (const m of modules) if (!seen.has(m.path)) problems.push(`${m.path} is a module that nothing imports; it would not be in the page`);

  // 1. what each file reads while it loads
  const files = [...modules.map((m) => ({ node: m.path, text: m.text, ast: m.ast, noteLines: m.noteLines })), { node: LEGACY, text: chunk.text, ast: espree.parse(chunk.text, parseOptions) }];
  for (const f of files) {
    const manager = eslintScope.analyze(f.ast, { ecmaVersion: 2022, sourceType: 'module' });
    const moduleScope = manager.globalScope.childScopes[0];
    const importSource = new Map();
    for (const node of f.ast.body) if (node.type === 'ImportDeclaration') for (const s of node.specifiers) importSource.set(s.local.name, nodeOf(f.node === LEGACY ? resolveImport('', node.source.value) : resolveImport(f.node, node.source.value)));
    // the top-level function a scope belongs to, by name; null for code
    // that runs while the file loads, including functions without a
    // top-level name (they may be called right away, as in list.map(...))
    const nameOfFunction = new Map();
    for (const v of moduleScope.variables) for (const d of v.defs) {
      if (d.type === 'FunctionName') nameOfFunction.set(d.node, v.name);
      if (d.type === 'Variable' && d.node.init && /Function/.test(d.node.init.type)) nameOfFunction.set(d.node.init, v.name);
    }
    // Unnamed functions that clearly do not run while the file loads: event
    // handlers (x.onclick = () => ..., addEventListener) and timers. They
    // count as "later", which nothing loading reaches.
    const later = Symbol('runs later');
    const isFunction = (node) => node && /Function/.test(node.type);
    (function findHandlers(node) {
      if (!node || typeof node.type !== 'string') return;
      if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' && isFunction(node.right)) nameOfFunction.set(node.right, later);
      if (node.type === 'CallExpression') {
        const callee = node.callee;
        const name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' && !callee.computed ? callee.property.name : '';
        if (['addEventListener', 'setTimeout', 'setInterval', 'requestAnimationFrame'].includes(name)) for (const arg of node.arguments) if (isFunction(arg)) nameOfFunction.set(arg, later);
      }
      for (const key of Object.keys(node)) {
        const value = node[key];
        if (Array.isArray(value)) value.forEach(findHandlers);
        else if (value && typeof value.type === 'string') findHandlers(value);
      }
    })(f.ast);
    const ownerOf = (scope) => {
      let outermostFunction = null;
      for (let s = scope; s && s !== moduleScope; s = s.upper) if (s.type === 'function' && s.upper.variableScope === moduleScope) outermostFunction = s;
      return outermostFunction ? nameOfFunction.get(outermostFunction.block) ?? null : null;
    };
    const readsOf = new Map([[null, new Set()]]);
    for (const scope of manager.scopes) for (const ref of scope.references) {
      // only reads count: a declaration's own name (const f = () => ...) is
      // written while loading, which runs nothing
      if (!ref.resolved || ref.resolved.scope !== moduleScope || !ref.isRead()) continue;
      const key = ownerOf(scope);
      if (!readsOf.has(key)) readsOf.set(key, new Set());
      readsOf.get(key).add(ref.identifier.name);
    }
    const reached = new Set();
    const pending = [...readsOf.get(null)];
    while (pending.length) {
      const name = pending.pop();
      if (reached.has(name)) continue;
      reached.add(name);
      for (const n of readsOf.get(name) || []) pending.push(n);
    }
    for (const name of reached) {
      const from = importSource.get(name);
      if (from && order.indexOf(from) > order.indexOf(f.node)) problems.push(`${f.node} uses "${name}" while it loads, but ${from} loads after it`);
    }
  }

  // 2. undefined names and assignments to imports
  const linter = new Linter({ configType: 'flat' });
  const config = [{ languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser }, rules: { 'no-undef': 'error', 'no-import-assign': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-class-assign': 'error' } }];
  for (const f of files) for (const message of linter.verify(f.text, config)) {
    const where = f.node === LEGACY ? sourceOfLine(chunk.lineSources, message.line) : { path: f.node, line: message.line + f.noteLines };
    problems.push(`src/${where.path}:${where.line}: ${message.message}`);
  }
  return { problems, order };
}
