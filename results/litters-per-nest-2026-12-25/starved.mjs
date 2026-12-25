// usage: REPO=<repo root, ending in /> node starved.mjs <page.html> <out.jsonl> <seeds> <years>  Old city: who starves, by what they were doing within the last 100 ticks. Only reads the state.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=process.env.REPO;const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [page,out,seeds,years]=process.argv.slice(2);const f=join(mkdtempSync(join(tmpdir(),'starved-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(page,'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const jobs=seeds.split(',').map(Number);const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const seed=jobs[next++];const p=await b.newPage();await p.goto('file://'+f);
const r=await p.evaluate(({seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land:'Old city',seed});c.reset();
 let prev=new Map();const starved={},at={};const inc=(o,k)=>o[k]=(o[k]||0)+1,A=.45*40*c.DAY,W=.16*40*c.DAY;
 for(let t=1;t<=years*40*c.DAY;t++){c.step();if(t%100)continue;
  for(const [x,g] of prev)if(x.dead==='Starved')inc(starved,g);
  prev=new Map();for(const x of c.S.cats){if(x.dead)continue;let g;
   if(x.age<A)g=x.nest?'kitten in nest':x.age<W?'kitten weaning':'kitten weaned';
   else if(!x.fem)g='tom';else{const L=(x.litter||[]).filter(k=>!k.dead&&k.mom===x);g=L.some(k=>k.nest)?'mother, nest':L.some(k=>k.age<W)?'mother, weaning':'female, no litter'}
   prev.set(x,g);inc(at,g)}}
 return {starved,at:Object.fromEntries(Object.entries(at).map(([k,v])=>[k,+(v*100/c.DAY/40).toFixed(1)]))}},{seed,years:+years});
await p.close();appendFileSync(out,JSON.stringify({seed,...r})+'\n')}}));await b.close();
