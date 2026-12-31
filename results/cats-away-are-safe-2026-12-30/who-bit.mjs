// usage: node results/cats-away-are-safe-2026-12-30/who-bit.mjs <simulator html>   (from the repo root; the html is sim/colony.html at 6741610)
// Replays Old city 1035 to the tick of the one bite in away-hurt-before.jsonl (127385), and prints who was chasing the cat.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';
const page = join(mkdtempSync(join(tmpdir(), 'who-bit-')), 'test.html');
writeFileSync(page, buildTestPage(readFileSync(process.argv[2],'utf8')));
const b=await chromium.launch(), t=await b.newPage(); await t.goto(pathToFileURL(page).href);
console.log(JSON.stringify(await t.evaluate(()=>{const k=window.__colony;k.pauseUi();Object.assign(k.P,{rix:0,land:'Old city',seed:1035});k.reset();
while(k.S.tick<127384)k.step();
const on=new Set(k.S.cats),aw=k.S.held.filter(s=>!on.has(s.c)).map(s=>[s,s.c.wound]);
const near=aw.map(([s])=>({id:s.c.id,chasers:k.S.wild.filter(a=>a.chase===s.c).map(a=>[a.kind,Math.hypot(a.x-s.c.x,a.y-s.c.y)]),def:k.S.cats.filter(c=>c.tgt&&c.tgt.k==='defend'&&c.tgt.o===s.c).map(c=>[c.id,Math.hypot(c.x-s.c.x,c.y-s.c.y)])}));
const d0=k.S.momDefends;k.step();return {near,hurt:aw.filter(([s,w])=>s.c.wound>w).map(([s])=>s.c.id),mom:[d0,k.S.momDefends]}})));
await b.close();
