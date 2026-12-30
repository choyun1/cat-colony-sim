// Re-runs the note's six prey-only maps (10 days) on the page from before the fixes and
// classifies each hunt more strictly than the note's hunts.mjs did.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { buildTestPage } from '../tools/lib/test-page.mjs';
const html = buildTestPage(readFileSync(process.argv[2], 'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');
const pth = join(mkdtempSync(join(tmpdir(), 'hb-')), 't.html'); writeFileSync(pth, html);
const noFeed = { care: false, autoBowls: false, adopt: false, tnrMode: 'Off', ac: false, imm: 0, dump: 0, kitadopt: false };
const browser = await chromium.launch(); const T = {}; const add=(k,v=1)=>T[k]=(T[k]||0)+v;
for (const land of ['Suburban edge', 'Farmstead', 'Industrial lot']) for (const seed of [1001, 1002]) {
  const page = await browser.newPage(); await page.goto(pathToFileURL(pth).href);
  const r = await page.evaluate(({ land, seed, noFeed }) => {
    const col = window.__colony; col.pauseUi(); Object.assign(col.P, { rix: 0 }, noFeed, { land, seed }); col.reset();
    const o={}, add=(k,v=1)=>o[k]=(o[k]||0)+v, open=new Map(); let prevK={...col.S.kills};
    for (let t=0;t<10*col.DAY;t++){ 
      const ch=new Map(col.S.cats.map(c=>[c,c.chase||0])), dodg0=col.S.dodges;
      col.step();
      const ended={};
      for (const c of col.S.cats){ if(c.age<col.adultAge) continue; add('adultTicks');
        const e=open.get(c), p=c.tgt&&c.tgt.k==='prey'?c.tgt.p:null;
        if(e&&e.p!==p){ const kind=e.p.bird?'bird':e.p.rat?'rat':'mouse';
          const end=e.p.gone?'gone':c.ign===e.p?'timeout':'switched';
          add(end+' '+kind); add(end+' ticks',e.ticks); if(end==='gone') (ended[kind]??=new Set()).add(e.p);
          if(end==='timeout'){ add('timeout misses '+Math.min(4,e.miss)); }
          if(end==='switched') add('switched to '+(p?(p.bird?'bird':p.rat?'rat':'other mouse'):c.sleep?'sleep':c.tgt?(c.tgt.k==='stn'?(c.tgt.s.dump?'garbage':'bowl'):c.tgt.k):'nothing'));
          open.delete(c);}
        if(p){ let f=open.get(c); if(!f){f={p,ticks:0,miss:0};open.set(c,f);} f.ticks++; add('hunt ticks'); if((c.chase||0)-(ch.get(c)||0)>=25) f.miss++; } }
      for(const k in ended) add('distinct gone '+k, ended[k].size);
    }
    for(const k of ['mouse','rat','bird']) add('killed '+k,col.S.kills[k]); add('birds flew',col.S.birdsGone); return o;
  }, { land, seed, noFeed });
  for (const k in r) add(k, r[k]); await page.close();
}
await browser.close();
for (const k of Object.keys(T).sort()) console.log(k, T[k]);
const K=T['killed mouse']+T['killed rat']+T['killed bird'];
console.log('hunt ticks per real kill', T['hunt ticks']/K, 'per mouse', T['hunt ticks']/T['killed mouse']);
