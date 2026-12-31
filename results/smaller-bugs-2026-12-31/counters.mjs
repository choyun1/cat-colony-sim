// Counts of the smaller bugs: node results/smaller-bugs-2026-12-31/counters.mjs <page> <absolute path of out.jsonl> <days> <seeds>
import {readFileSync,writeFileSync,appendFileSync} from 'fs';
import {createRequire} from 'module';
const root=process.env.REPO || process.cwd();
const {chromium}=createRequire(root+'/package.json')('playwright');
const {buildTestPage}=await import(root+'/tools/lib/test-page.mjs');
const [,,html,out,days,seeds]=process.argv;
const page=out+'.html';
writeFileSync(page,buildTestPage(readFileSync(html,'utf8')).replace(/<link[^>]*fonts\.g[^>]*>/g,''));
const jobs=[];for(const land of ['Farmstead','Suburban edge','Industrial lot','Old city'])for(const seed of seeds.split(',').map(Number))jobs.push({land,seed});
const b=await chromium.launch();
await Promise.all([0,1,2,3].map(async()=>{let j;while(j=jobs.shift()){
 const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+page);
 const r=await p.evaluate(({j,days})=>{const C=window.__colony;C.pauseUi();Object.assign(C.P,j);C.reset();
  const n={},ex=[];const add=(k,v=1)=>{n[k]=(n[k]||0)+v};
  const tr=new Map(),late=new Set(),gone=new Set();
  for(let i=0;i<days*C.DAY;i++){
   const pre=C.S.cats.map(c=>[c,c.sleep,c.tgt,c.inTrap,c.preg,c.nurseT,c.gr]);
   C.step();const S=C.S;
   for(const [c,sl,t,trap,preg,nt] of pre){
    if(!sl&&c.sleep&&!c.dead){add('fellAsleep');if(C.inRoad(c.x,c.y)){const k='roadSleep:'+(c.carriedBy?'carried':nt>0?'nurse':t?t.k+(t.nap?'-nap':'')+(t.with?'-with':'')+(t.room?'-room':''):'none')+(c.nest?'-nest':'');add(k);if(ex.length<3)ex.push([k,c.x|0,c.y|0,c.hx|0,c.hy|0,c.age])}}
    if(trap&&preg>0){add('trapPregTicks');if(!c.inTrap){add('trapPregEnd:'+(c.dead||(c.preg>0?'STILL PREGNANT':'spayed')))}}
    if(c.dead==='Dispersed'&&!gone.has(c)){gone.add(c);add('left');if(c.fem)add('leftFem');if(preg>0)add('leftPregnant')}
    if(c.dead==='Hit by car')add('car');
    if(!c.dead&&t&&t.k==='defend'&&c.tgt&&c.tgt.k==='play')add('defendToPlay');
    if(!c.dead&&trap&&c.tgt&&c.tgt.k==='play'&&t!==c.tgt)add('trappedToPlay');
   }
   for(const c of S.cats){if(c.dead)continue;if(c.sleep){add('sleepTicks');if(C.inRoad(c.x,c.y))add(c.nest?'roadNestTicks':'roadSleepTicks')}
     if(c.leaving&&c.preg>0)add('leavingPregnantTicks');}
   for(const a of S.wild)if(a.kind==='dog'&&a.chase){add('dogChaseTicks');if(a.age>a.life)add('dogHomeChaseTicks')}
   for(const h of S.hum)if(h.kind==='adopt'){if(h.age===1)add('adopters');if(C.night()&&!late.has(h)){late.add(h);add('lateAdopters')}}
  }
  return {n,ex,cats:C.S.cats.length}},{j,days:+days});
 appendFileSync(out,JSON.stringify({...j,...r})+'\n');await p.close();}}));
await b.close();
const t={};for(const l of readFileSync(out,'utf8').trim().split('\n')){const r=JSON.parse(l);for(const k in r.n)t[k]=(t[k]||0)+r.n[k]}
for(const k of Object.keys(t).sort())console.log(k,t[k]);
console.log(readFileSync(out,'utf8').trim().split('\n').map(l=>JSON.stringify(JSON.parse(l).ex)).join('\n'));
