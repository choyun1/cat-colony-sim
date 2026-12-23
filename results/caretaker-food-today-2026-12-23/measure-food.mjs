// usage: node results/caretaker-food-today-2026-12-23/measure-food.mjs <out.jsonl> [years] [seeds] — measures bowls, no change to the sim.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=process.env.REPO||new URL('../../',import.meta.url).pathname;const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [out,years='3',seeds='1001,1002,1003,1004']=process.argv.slice(2);const f=join(mkdtempSync(join(tmpdir(),'food-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(R+'sim/colony.html','utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const jobs=[];for(const seed of seeds.split(',').map(Number))for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot'])jobs.push({land,seed,years:+years});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++];const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+f);
const r=await p.evaluate(({land,seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();const days=[];
 const sum=()=>{let s=0;for(const x of c.S.act)s+=x.stock+(x.stash||0);return s};const avail=()=>{let s=0;for(const x of c.S.act)s+=x.stock;return s};
 let prev=sum();const st0=()=>[c.S.raided||0,c.S.ratAte||0,c.S.spoiled||0];
 for(let d=0;d<years*40;d++){const S=c.S,a=st0(),s0=prev;let add=0,empty=0,before=null,maxs=0,low=1e9;const dn=[];
  for(let t=0;t<c.DAY;t++){const before0=prev;c.step();const s=sum();if(s-prev>5){if(before===null)before=before0;add+=s-prev}prev=s;const v=avail();if(v<24)empty++;if(v>maxs)maxs=v}
  const b1=st0(),ad=S.cats.filter(x=>x.age>=c.adultAge);
  days.push({n:S.cats.length,ad:ad.length,bowls:S.act.length,add:Math.round(add),before:before===null?null:Math.round(before),raid:Math.round(b1[0]-a[0]),rats:Math.round(b1[1]-a[1]),spoil:Math.round(b1[2]-a[2]),d:Math.round(prev-s0),empty:empty/c.DAY,thin:S.cats.filter(x=>x.bc<.8).length,seas:Math.floor(d/10)%4,vac:S.carers.filter(x=>x.vacant).length,gen:S.carers.map(x=>+x.gen.toFixed(2)),starved:(S.adD.Starved||0)+(S.kD.Starved||0),disp:S.adD.Dispersed||0});}
 return {days,food:c.P.food,share:c.P.share,st:c.P.st}},j);await p.close();appendFileSync(out,JSON.stringify({...j,...r})+'\n');console.log(j.land,j.seed,r.days.at(-1).n)}}));await b.close();
