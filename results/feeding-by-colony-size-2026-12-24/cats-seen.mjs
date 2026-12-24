// How many cats has a caretaker seen (within 250 px, as the sim notes it) in the last 7 days, against cats present?
// usage: node cats-seen.mjs <simulator html> <out.json> [years] [seeds]
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';import {createRequire} from 'node:module';
const R=new URL('../../',import.meta.url).pathname;const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [src,out,years='2',seeds='1001,1002,1003,1004']=process.argv.slice(2);const f='/tmp/seen-page.html';
writeFileSync(f,buildTestPage(readFileSync(src,'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const jobs=[];for(const seed of seeds.split(',').map(Number))for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot'])jobs.push({land,seed,years:+years});
const b=await chromium.launch();let next=0;const rows=[];
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++];const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+f);
const r=await p.evaluate(({land,seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();const last=new Map(),days=[];let old=null;
for(let d=0;d<years*40;d++){for(let t=0;t<c.DAY;t++)c.step();const k=c.S.carers[0];const today=k.seen2&&k.seen2!==old?k.seen2.size:null;if(today!==null){old=k.seen2;for(const id of k.seen2)last.set(id,d)}
let w=0;for(const v of last.values())if(d-v<7)w++;const cats=c.S.cats;days.push({d,n:cats.length,vis:cats.filter(x=>!x.nest).length,ad:cats.filter(x=>x.age>=c.adultAge).length,today,week:w,car:c.S.carers.length,vac:k.vacant?1:0})}return days},j);
await p.close();rows.push(...r.map(x=>({...j,...x})))}}));await b.close();writeFileSync(out,JSON.stringify(rows));
