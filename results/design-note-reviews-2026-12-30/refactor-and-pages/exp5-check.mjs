// Replays exp5 Default maps on the recovered v74 page; compares per-season snapshots. usage: node exp5-check.mjs v74.html seasons
import { readFileSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { chromium } from 'playwright';
import { buildTestPage } from '../tools/lib/test-page.mjs';
writeFileSync('/tmp/rev/refactor-and-pages/scratch/v74t.html', buildTestPage(readFileSync(process.argv[2],'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const R=gunzipSync(readFileSync('results/exp5/runs.jsonl.gz')).toString().trim().split('\n').map(JSON.parse).filter(r=>r.scen==='Default'&&[2001,2002].includes(r.seed));
const b=await chromium.launch(); console.log(b.version());
for(const r of R){const p=await b.newPage();await p.goto('file:///tmp/rev/refactor-and-pages/scratch/v74t.html');
 const out=await p.evaluate(({land,seed,n})=>{const c=window.__colony;c.pauseUi();Object.assign(c.P,{land,seed,rix:0});c.reset();const o=[];
  for(let i=0;i<=n;i++){if(i)for(let t=0;t<10*c.DAY;t++)c.step();const C=c.S.cats;o.push([C.length,c.S.prey.filter(m=>!m.bird&&!m.rat).length,C.filter(x=>x.felv).length,+((A=>A.reduce((a,x)=>a+x.age,0)/A.length)(C.filter(x=>x.age>=c.adultAge))/c.year).toFixed(6)])}return o},{land:r.land,seed:r.seed,n:+process.argv[3]});
 console.log(r.land,r.seed,'\n got ',JSON.stringify(out),'\n want',JSON.stringify(r.seas.slice(0,out.length).map(s=>[s.cats,s.mice,s.felv,+s.age.toFixed(6)])));await p.close()}
await b.close();
