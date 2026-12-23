// usage: node results/lasting-cat-flu-immunity-2026-12-22/record-illness.mjs <variant> <out.jsonl> [lands] [seeds a-b] [years] [n0]
// Diagnostic only: patches a temporary copy of the page, never the repo.
// Recording uses no random draws, so variant "base" is the same run as tools/batch.mjs.
import {mkdtempSync,readFileSync,writeFileSync,appendFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=new URL('../../',import.meta.url).pathname;
const TMP=mkdtempSync(join(tmpdir(),'illness-'))+'/';
const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');
const {chromium}=createRequire(R+'x.js')('playwright');
const [variant,out,landsA='Farmstead,Suburban edge,Industrial lot,Old city',seedsA='1001-1008',yearsA='6',n0A='']=process.argv.slice(2);
let h=buildTestPage(readFileSync(R+'sim/colony.html','utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,'');
const sub=(a,b)=>{const n=h.split(a).length-1;if(n!==1)throw new Error(n+' matches: '+a);h=h.replace(a,()=>b)};
sub('S.uriCases = (S.uriCases || 0) + 1;','S.uriCases = (S.uriCases || 0) + 1;Z.inf(cat,source);');
sub('archiveDeath(c);','archiveDeath(c);Z.died(c);');
if(variant==='noflu'||variant==='noill')sub('if (cat.uri > 0 || cat.uriImm > S.tick || cat.dead) return;','return;');
if(variant==='noill'){sub('function checkDisease(c) {','function checkDisease(c) {return;');sub('if (c.felv && P.dis && S.tick > c.felvEnd','if (false && S.tick > c.felvEnd');}
if(variant==='nobg')sub('function checkDisease(c) {','function checkDisease(c) {return;');
if(variant==='flupercat')sub('K * K / (2.5 * DAY)','(S.cats.length / 64) * K * K / (2.5 * DAY)');
// lasting: a recovered cat's next exposure, once its 3 months are over, makes it ill with chance 6/28 (Povey and
// Ingersoll 1975, conventionally reared cats re-exposed at 3 months); otherwise its 3 months start again
if(variant==='lasting')sub('if (cat.uri > 0 || cat.uriImm > S.tick || cat.dead) return;','if (cat.uri > 0 || cat.uriImm > S.tick || cat.dead) return;if (cat.uriImm > 0 && SR() >= 6 / 28) { cat.uriImm = S.tick + Math.round(0.25 * YEAR); Z.resist = (Z.resist || 0) + 1; return; }');
h=h.replace('<script',()=>'<script>window.Z={r:[]};</script><script');
writeFileSync(TMP+variant+'.html',h);
const range=t=>{const[a,b]=t.split('-').map(Number);return Array.from({length:(b||a)-a+1},(_,i)=>a+i)};
const done=new Set(existsSync(out)?readFileSync(out,'utf8').split('\n').filter(Boolean).map(l=>{const r=JSON.parse(l);return r.land+r.seed}):[]);
const jobs=[];for(const seed of range(seedsA))for(const land of landsA.split(','))if(!done.has(land+seed))jobs.push({land,seed,years:+yearsA,n0:n0A});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++];const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+TMP+variant+'.html');const t0=Date.now();
const r=await p.evaluate(({land,seed,years,n0})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});if(n0)c.P.n0=+n0;
 const cases=new Map(),C=[],D=[];const r3=x=>Math.round(x*1000)/1000;
 Z.inf=(cat,src)=>{const S=c.S;const k={y:r3(S.tick/c.year),a:r3(cat.age/c.year),src:src?1:0,n:S.cats.length,out:null,len:0};cases.set(cat.id,k);C.push(k)};
 const imm=x=>{const S=c.S;return (x.felv&&S.tick-x.felv>.3*c.year?3:1)*(x.fiv&&S.tick-x.fiv>3*c.year?1.2:1)};
 Z.died=x=>{const S=c.S;D.push({y:r3(S.tick/c.year),a:r3(x.age/c.year),why:x.dead,n:S.cats.length,flu:x.uri>0?1:0,para:r3(x.para),thin:r3(Math.max(0,1-x.bc)),imm:r3(imm(x)),old:r3(x.old||0),shel:x.shel?1:0,neut:x.neut?1:0,born:x.mom||x.momId?1:0,E:Math.round(x.E)});if(x.uri>0&&cases.has(x.id)){cases.get(x.id).out=x.dead;cases.delete(x.id)}};
 c.reset();const days=[],samples=[];
 // per day, split nest / older kitten / adult: count, sick, sum para, thin, imm, old, shel, felv, immune-from-flu
 for(let d=0;d<years*40;d++){for(let t=0;t<c.DAY;t++)c.step();const S=c.S;samples.push(S.cats.length);
  const g=[0,1,2].map(()=>[0,0,0,0,0,0,0,0,0]);
  for(const x of S.cats){const q=g[x.age>=c.adultAge?2:x.age>=c.weanAge?1:0];q[0]++;q[1]+=x.uri>0;q[2]+=x.para;q[3]+=Math.max(0,1-x.bc);q[4]+=imm(x);q[5]+=x.old||0;q[6]+=x.shel?1:0;q[7]+=x.felv?1:0;q[8]+=x.uriImm>S.tick?1:0}
  days.push({n:S.cats.length,b:S.births,arr:S.arrived.reduce((a,b)=>a+b,0),pets:S.petsIn,wet:r3(S.wet),g:g.map(q=>q.map(r3))});}
 return {days,C,D,summary:c.runStats(samples),uri:c.S.uriCases||0,deaths:c.S.deaths,adD:c.S.adD,kD:c.S.kD,adT:c.S.adT,year:c.year,births:c.S.births,tick:c.S.tick}},j);
if(errs.length)throw new Error(errs.join());await p.close();
appendFileSync(out,JSON.stringify({land:j.land,seed:j.seed,variant,secs:(Date.now()-t0)/1000,...r})+'\n');console.log(j.land,j.seed,r.days.at(-1).n,(Date.now()-t0)/1000)}}));await b.close();
