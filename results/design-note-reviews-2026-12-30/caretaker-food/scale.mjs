// usage: node scale.mjs <page> <out.jsonl> <years> <seed> : daily cats, season, food put out, room in bowls, food scale
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R='/tmp/rev/caretaker-food/';const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [page,out,years,seed]=process.argv.slice(2);const f=join(mkdtempSync(join(tmpdir(),'sc-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(page,'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const b=await chromium.launch();
for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot']){const p=await b.newPage();await p.goto('file://'+f);const t0=Date.now();
const d=await p.evaluate(({land,seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();const o=[];const sum=()=>c.S.act.reduce((s,x)=>s+x.stock+(x.stash||0),0);let prev=sum();
for(let d=0;d<years*40;d++){let add=0,before=null;for(let t=0;t<c.DAY;t++){const b0=prev;c.step();const s=sum();if(s-prev>5){before??=b0;add+=s-prev}prev=s}
const k=c.S.carers[0];o.push({d,n:c.S.cats.length,seas:Math.floor(d/10)%4,add:Math.round(add),before,seen:k.lastSeen?.size??null,scale:k.foodScale??null,rounds:k.rounds})}return o},{land,seed:+seed,years:+years});
await p.close();appendFileSync(out,d.map(x=>JSON.stringify({land,seed,...x})).join('\n')+'\n');console.log(land,seed,(Date.now()-t0)/1000)}
await b.close();
