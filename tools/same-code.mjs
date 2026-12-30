// Checks that two built pages run the same code: their scripts must give
// the same JavaScript tokens (names, numbers, strings, operators, in the
// same order) and everything outside the scripts must be identical. Only
// spaces, line breaks, and comments may differ. A reformat (for example
// Prettier) that passes this check cannot change what the page does.
//
//   node tools/same-code.mjs <before.html> <after.html>
//
// Exits 1 and prints the first differences when the code differs.

import fs from 'node:fs';
import * as espree from 'espree';

const [beforePath, afterPath] = process.argv.slice(2);
if (!beforePath || !afterPath) {
  console.error('usage: node tools/same-code.mjs <before.html> <after.html>');
  process.exit(2);
}

const scriptPattern = /<script>([\s\S]*?)<\/script>/g;
function splitPage(path) {
  const html = fs.readFileSync(path, 'utf8');
  const scripts = [...html.matchAll(scriptPattern)].map(match => match[1]).join('\n');
  const outsideScripts = html.replace(scriptPattern, '<script></script>');
  return { scripts, outsideScripts };
}
const tokensOf = source =>
  espree.tokenize(source, { ecmaVersion: 'latest' }).map(token => token.type + ' ' + token.value);

const before = splitPage(beforePath);
const after = splitPage(afterPath);
const beforeTokens = tokensOf(before.scripts);
const afterTokens = tokensOf(after.scripts);

let differences = 0;
const longest = Math.max(beforeTokens.length, afterTokens.length);
for (let i = 0; i < longest && differences < 5; i++) {
  if (beforeTokens[i] === afterTokens[i]) continue;
  differences++;
  console.log(`token ${i}:`);
  console.log('  before: ' + beforeTokens.slice(Math.max(0, i - 4), i + 4).join(' | '));
  console.log('  after:  ' + afterTokens.slice(Math.max(0, i - 4), i + 4).join(' | '));
}
const sameOutside = before.outsideScripts === after.outsideScripts;
if (!sameOutside) console.log('the page outside the scripts differs');
console.log(
  `${beforeTokens.length} and ${afterTokens.length} tokens; ` +
    (differences === 0 && sameOutside ? 'same code' : 'code differs'),
);
process.exit(differences === 0 && sameOutside ? 0 : 1);
