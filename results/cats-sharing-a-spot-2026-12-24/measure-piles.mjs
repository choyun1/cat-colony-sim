// usage (repo root): REPO=$PWD/ node results/cats-sharing-a-spot-2026-12-24/measure-piles.mjs <out.jsonl> 1001,1002 6
// Counts, 20 times a day, how many cats are within 16 px of each cat, and at what kind of spot. Only reads the state.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=process.env.REPO||'/home/user/cat-colony-sim/';const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [out,seeds='1001,1002',years='6']=process.argv.slice(2);const f=join(mkdtempSync(join(tmpdir(),'piles-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(R+'sim/colony.html','utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const jobs=[];for(const seed of seeds.split(',').map(Number))for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot'])jobs.push({land,seed,years:+years});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++],t0=Date.now();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+f);
const r=await p.evaluate(({land,seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();
 const TW=1000,TH=650,{LY,K}=c.map;
 const place=x=>{const S=c.S,tx=Math.min(K-1,Math.floor(x.x/TW)),ty=Math.min(K-1,Math.floor(x.y/TH)),L=LY[ty*K+tx],lx=x.x-tx*TW,ly=x.y-ty*TH;
  if(x.nest)return 'nest';
  // slack at the edges because cats lie down up to 6 px short of the goal
  for(const s of L.sheds)if(lx>s.x-6&&lx<s.x+s.w+6&&ly>s.y-6&&ly<s.y+s.h+6)return s.k==='cathouse'?'cathouse':'shed';
  for(const t of L.trees)if(Math.abs(t[0]-lx)<9&&Math.abs(t[1]-ly)<9)return 'tree';
  for(const q of S.perch[ty*K+tx])if(Math.hypot(q.x-x.x,q.y-x.y)<9)return 'perch';
  for(const s of S.act)if(Math.hypot(s.x-x.x,s.y-x.y)<32)return 'bowl';
  for(const s of S.dumps)if(Math.hypot(s.x-x.x,s.y-x.y)<32)return 'scraps';
  return x.inH?'hedge':'open';};
 const X={},H={},add=(k,n)=>{if(k==='exact'){X[n]=(X[n]||0)+1;return}(H[k]=H[k]||[])[n]=(H[k][n]||0)+1};let samples=0,catObs=0,exact=0;const top=[],dayBig=[],pop=[];
 for(let d=0;d<years*40;d++){let big=0,bigAt=null;
  for(let t=1;t<=c.DAY;t++){c.step();if(t%60)continue;samples++;const A=c.S.cats.filter(x=>!x.dead).sort((a,b)=>a.x-b.x);pop.push(A.length);
   const at={},hour=t/c.DAY;
   for(let i=0;i<A.length;i++){const a=A[i];let n=1,ns=1,ex=0,ad=0,own=1;const E=o=>o.nest||o.nestPos||(o.mom&&!o.mom.dead&&o.age<c.weanAge);
    for(const dir of [1,-1])for(let j=i+dir;j>=0&&j<A.length;j+=dir){const o=A[j],dx=Math.abs(o.x-a.x);if(dx>16)break;const q=Math.hypot(dx,o.y-a.y);if(q<=16){n++;if(!o.nest)ad++;if(o.sleep){ns++;if(!E(o))own++}if(q<1)ex=1}}
    if(a.nest)continue;catObs++;exact+=ex;const pl=place(a);
    if(ex)add('exact',(a.sleep?'sleep:':'awake:')+pl);if(a.sleep){add('sleep:'+pl,ns);if(!E(a))add('noFam:'+pl,own);add('sleepNoNest',1+ad)}else add('awake:'+pl,n);
    if(n>big){big=n;bigAt={d,hour,n,ns,pl,sleep:!!a.sleep,x:Math.round(a.x),y:Math.round(a.y),pop:A.length,wet:c.S.wet}}}
  }
  dayBig.push(big);if(bigAt)top.push(bigAt)}
 for(const k in H)H[k]=Array.from(H[k],v=>v||0);
 return {samples,catObs,exact,X,H,dayBig,top,maxPile:c.S.maxPile+1,end:c.S.cats.length,full:c.S.spotsFull,naps:c.S.catnaps,meanPop:pop.reduce((a,b)=>a+b,0)/pop.length,trees:LY.map(L=>L.trees.length),sheds:LY.map(L=>L.sheds.length)}},j);
await p.close();appendFileSync(out,JSON.stringify({...j,...r})+'\n');console.log(j.land,j.seed,'end',r.end,'maxPile',r.maxPile,((Date.now()-t0)/1000).toFixed(0)+' s')}}));await b.close();
