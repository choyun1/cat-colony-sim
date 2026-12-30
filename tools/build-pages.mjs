// Build the GitHub Pages site from one version of the simulator.
//
// Usage: node tools/build-pages.mjs <simulator html> <output folder>
//
// sim/colony.html is written for the claude.ai artifact runtime, which
// serves it inside a page shell of its own: a doctype, a UTF-8 charset, a
// viewport tag, and a few base styles. Without the doctype a browser draws
// the page in quirks mode, and without the charset the arrows and dashes
// in the text can show as garbage. This script adds the same shell
// (copied from what the artifact server sends, read 2026-12-20) so the
// page looks the same on GitHub Pages as on claude.ai. The simulator text
// itself is copied unchanged. The results page (dashboard/index.html, from
// tools/build-results.mjs) is a whole page already and goes to results/.
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [inputPath, outputDir] = process.argv.slice(2);
if (!inputPath || !outputDir) {
  console.error('usage: node tools/build-pages.mjs <simulator html> <output folder>');
  process.exit(2);
}

const simulatorHtml = readFileSync(inputPath, 'utf8');
if (/^\s*<!doctype/i.test(simulatorHtml)) {
  console.error('input already has a doctype; this script expects the bare artifact page');
  process.exit(1);
}

const shellHead =
  '<!doctype html><html><head><meta charset=utf8>' +
  '<meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">' +
  '<style>:root{color-scheme:light;box-sizing:border-box;' +
  'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}' +
  'html{scroll-padding-top:env(safe-area-inset-top,0px)}' +
  'body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}' +
  'img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style>' +
  '</head><body>\n';
const shellTail = '\n</body></html>\n';

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'index.html'), shellHead + simulatorHtml + shellTail);
mkdirSync(join(outputDir, 'results'), { recursive: true });
copyFileSync(fileURLToPath(new URL('../dashboard/index.html', import.meta.url)), join(outputDir, 'results', 'index.html'));
// GitHub Pages runs Jekyll on uploaded files unless this marker is present.
writeFileSync(join(outputDir, '.nojekyll'), '');
console.log(`wrote ${join(outputDir, 'index.html')} from ${inputPath}`);
