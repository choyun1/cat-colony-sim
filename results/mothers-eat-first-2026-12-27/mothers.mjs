// usage: REPO=<repo root, npm ci done>/ [VARIANT=name] node mothers.mjs <simulator html> <out.jsonl> <land> <seeds> <years> [--set k=v ...]
// Adult cats' energy in and out, condition and starvation deaths, split by
// sex and, for females, by where they are in the breeding cycle. No TNR,
// adoption, animal control or rehoming; the first 2 years are not counted.
// Built from hunger-2026-12-25/energy.mjs. The notes it takes draw no random
// numbers. VARIANT changes a copy of the page to test one idea.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const R=process.env.REPO;
const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');
const {chromium}=createRequire(R+'x.js')('playwright');
const [src,out,lands,seeds,years,...rest]=process.argv.slice(2);
const set={};for(let i=0;i<rest.length;i+=2){const [k,v]=rest[i+1].split('=');set[k]=v==='true'?true:v==='false'?false:isNaN(v)?v:+v}
let html=readFileSync(src,'utf8').replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,'');
function patch(find,put){const n=html.split(find).length-1;if(n!==1)throw new Error(`"${find.slice(0,60)}": ${n} places, expected 1`);html=html.replace(find,()=>put)}
if(process.env.PROBE!=='0'){
const cost=(find,key)=>patch(find,find.replace('c.E -= ',`c.E -= __cost(c, "${key}", `).replace(/;$/,');'));
// energy in, by source
patch('cat.E = Math.min(100, cat.E + energy);','{ const e0 = cat.E; cat.E = Math.min(100, cat.E + energy); __in(cat, cat.E - e0, energy); }');
patch('bowl.mealT = S.tick;','bowl.mealT = S.tick; __src = bowl.dump ? "scraps" : "bowl";');
patch('setEatingPalatability(PALATABILITY[kind]);','setEatingPalatability(PALATABILITY[kind]); __src = kind;');
patch('gain(cat, 8, PALATABILITY.treat);','__src = "treat"; gain(cat, 8, PALATABILITY.treat);');
patch('gain(best, 10, PALATABILITY.treat);','__src = "treat"; gain(best, 10, PALATABILITY.treat);');
patch('const amount = Math.min(bowl.stock - 40, 6 * appetite(cat, PALATABILITY.kibble));','__src = bowl.dump ? "scraps" : "bowl"; const amount = Math.min(bowl.stock - 40, 6 * appetite(cat, PALATABILITY.kibble));');
// energy out, by use
const W=html.match(/c\.moving \? ([\d.]+) \* traits\.spd : 0/)[1];
patch(`c.E -= (0.05 * TICK_SCALE + (c.moving ? ${W} * traits.spd : 0))`,'if (c.moving) __cost(c, "walking: " + (c.tgt ? c.tgt.k : "none"), __W * traits.spd * (hasPlotArmor(c) ? 0.7 : 1) * (c.bc < 1 ? 0.75 + 0.25 * c.bc : 1 + 0.5 * (c.bc - 1)) * (c.neut ? 0.8 : 1)); __cost(c, "resting rate", 0.05 * TICK_SCALE * (hasPlotArmor(c) ? 0.7 : 1) * (c.bc < 1 ? 0.75 + 0.25 * c.bc : 1 + 0.5 * (c.bc - 1)) * (c.neut ? 0.8 : 1));\n c.E -= (0.05 * TICK_SCALE + (c.moving ? __W * traits.spd : 0))'.replaceAll('__W',W));
cost('c.E -= 0.03 * S.wet * (c.age < ADULT ? 1.5 : 1) * (c.sleep && c.pile ? 0.5 : 1) * TICK_SCALE;','rain');
cost('c.E -= 0.012 * c.wc * (c.age < ADULT ? 1.5 : 1) * TICK_SCALE;','rain');
cost('c.E -= 0.03 * (heat - 0.45) * (c.age < ADULT ? 1.5 : 1) * TICK_SCALE;','heat');
cost('c.E -= 0.015 * catFluRateScale() * TICK_SCALE;','illness');
cost('c.E -= cold * (1 + 0.5 * (S.snow || 0) * (c._sh ? 0 : 1)) * (2 - c.bc) * (c.sleep ? c.pose === "curl" ? 0.85 : c.pose === "sprawl" ? 1.15 : 1 : 1) * (c.age < ADULT ? 1.5 : 1) * (envOf(c)._sh ? 0.2 : c.sleep && c.pile ? 0.4 : c._wd || c.inH ? 0.7 : 1);','cold');
patch('if (c.E > 15) c.E -= cost;','__cost(c, "nursing", cost); if (c.E > 15) c.E -= cost;');
cost('c.E -= 0.02;','playing');
cost('c.E -= 30;','birth');
patch('cat.E -= cost * (armored ? 0.5 : 1);','cat.E -= __cost(cat, "fight injuries", cost * (armored ? 0.5 : 1));');
patch('c.E += 0.05 * 0.6 * (c.pile ? 1.1 : 1) * TICK_SCALE;','__cost(c, "sleep saving", -0.05 * 0.6 * (c.pile ? 1.1 : 1) * TICK_SCALE); c.E += 0.05 * 0.6 * (c.pile ? 1.1 : 1) * TICK_SCALE;');
patch('c.dead = "Starved";','c.dead = "Starved"; __starved(c);');
html=html.replace(/<script>/,`<script>
var __src="?",__cur=()=>0,__starved=()=>{};
function __day(c){return c._d||(c._d={in:{},out:{},t:{},n:0,offered:0})}
function __in(c,e,offered){const d=__day(c);d.in[__src]=(d.in[__src]||0)+e;d.offered+=offered}
function __cost(c,k,e){const d=__day(c);d.out[k]=(d.out[k]||0)+e;return e}
</script><script>`);
}

const V={
 base:[],
 // a mother under 30 energy eats before she nurses, unless she already is at 45 or more
 eatfirst:[['(cat.E > 45 || cat.bc > 0.6) && litterOf','cat.E > 30 && litterOf'],['(cat.E > 30 || cat.bc > 0.6)','cat.E > 30']],
 // no routine nest moves (moves after a threat stay)
 nomoves:[['(S.tick + cat.id) % DAY < 15 && SR() < 0.1 &&','(S.tick + cat.id) % DAY < 15 && SR() < 0 &&']],
 // milk costs the mother nothing: an upper bound, not a proposal
 freemilk:[['cost = milk * (0.33 + 0.67 * Math.min(1, kitten.age / ADULT))','cost = 0 * milk']],
};
// eatfirst, and no extra reluctance to eat more than 150 px from the nest
V.eatfar=[...V.eatfirst,['      ) - 150\n','      ) - 1e9\n']];
// a pregnant queen stores reserves up to 1.4 instead of 1, and keeps them (no slow
// spending down) until her kittens are weaned; milk then draws on them as today
V.store=[['if (c.bc < 1 && c.E > 55)','if (c.bc < (c.preg > 0 ? 1.4 : 1) && c.E > 55)'],
 ['c.bc = Math.min(\n        1,\n        c.bc + amount /','c.bc = Math.min(\n        c.preg > 0 ? 1.4 : 1,\n        c.bc + amount /'],
 ['c.bc = Math.max(1, c.bc - (c.bc - 1) / (14 * DAY));','if (!(c.preg > 0) && !(c.litter && c.litter.some((k) => !k.dead && k.age < WEAN_A))) c.bc = Math.max(1, c.bc - (c.bc - 1) / (14 * DAY));'],
 ['if (c.E < 70) {','if (c.E < 70 && !(c.preg > 0)) {']];
V.storeeat=[...V.eatfar,...V.store];
// no heat under 70% reserves, full fertility at 100% (today: 40% and 90%)
V.fewer=[['seasonValue(climateProfile().breed, 1) * BREED * fertility(c)','seasonValue(climateProfile().breed, 1) * BREED * Math.max(0, Math.min(1, (c.bc - 0.7) / 0.3))']];
// a cat under 25 energy ignores the crowd, its bully and higher-ranked cats at a caretaker's bowl it believes is well stocked
V.brave=[['const cr = crowd * riskWeight;','const full = cat.E < 25 && stock > 40 && !s.dump, cr = full ? 0 : crowd * riskWeight;'],
 ['if (P.hier && cat.dom < mxd - 1) v *=','if (!full && P.hier && cat.dom < mxd - 1) v *='],['if (bully) v *= 0.2','if (bully && !full) v *= 0.2']];
V.all=[...V.storeeat,...V.nomoves,...V.brave]; // run with --set st=4 --set food=2
for(const [a,b] of V[process.env.VARIANT||'base'])patch(a,b);
const f=join(mkdtempSync(join(tmpdir(),'mothers-')),'t.html');writeFileSync(f,buildTestPage(html));
const list=t=>t.split(',').flatMap(p=>{const [a,b]=p.split('-').map(Number);return b===undefined?[a]:Array.from({length:b-a+1},(_,i)=>a+i)});
const jobs=[];for(const seed of list(seeds))for(const land of lands.split(','))jobs.push({land,seed,years:+years,set});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){
  const j=jobs[next++],t0=Date.now(),p=await b.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto('file://'+f);
  const r=await p.evaluate(({land,seed,years,set})=>{
    const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,tnrMode:'Off',adopt:false,kitadopt:false,ac:false},set,{land,seed});c.reset();
    const DAY=c.DAY,Y=4*c.P.slen,W=2*Y,groups={},deaths=[],add=(o,k,v)=>{o[k]=(o[k]||0)+v};let day=0,b0=0,a0,k0=null,bowlDays=0;
    const kits=x=>(x.litter||[]).filter(k=>!k.dead&&k.age<c.weanAge);
    const group=x=>{if(!x.fem)return 'male';if(x.neut)return 'neutered female';const k=kits(x);if(k.length){x._lit=day;return k.some(q=>q.nest)?'kittens in nest':'kittens weaning'}
      if(x.preg>0)return 'pregnant';return x._lit!=null&&day-x._lit<=0.16*Y?'just after a litter':'no litter'};
    __starved=x=>{if(x.age>=c.adultAge&&day>=W)deaths.push({fem:x.fem?1:0,neut:x.neut?1:0,g:group(x),age:x.age/c.year,start:x._thin||null,startDay:x._thinDay,day,lits:x._n||0,kits:kits(x).length,drop:x._drop||{},felv:x.felv?1:0})};
    const T=years*Y*DAY;let ad=0;
    for(let t=1;t<=T;t++){
      c.step();const S=c.S;
      if(t%20===0)for(const x of S.cats){if(x.age<c.adultAge)continue;const d=__day(x);add(d.t,x.sleep?'asleep':(x.moving?'moving: ':'still: ')+(x.tgt?x.tgt.k:'none'),20/DAY)}
      if(t%DAY===0){day=t/DAY;
        for(const x of S.cats){if(x.age<c.adultAge){x._d=null;continue}
          const g=group(x),d=x._d||{in:{},out:{},t:{}};
          if(x.preg>0&&!x._wp)x._n=(x._n||0)+1;x._wp=x.preg>0;
          if(x._bc!=null){const db=x.bc-x._bc;if(x.bc<0.9){if(!x._thin){x._thin=g;x._thinDay=day;x._drop={}}}else x._thin=null;if(x._thin&&db<0)add(x._drop,g,-db)}
          if(day>W){const q=groups[g]||(groups[g]={n:0,bc:0,E:0,lt70:0,db:0,in:{},out:{},t:{}});q.n++;q.bc+=Math.min(1,x.bc);q.E+=x.E;if(x.bc<0.7)q.lt70++;if(x._bc!=null)q.db+=Math.min(1,x.bc)-Math.min(1,x._bc);for(const k of['in','out','t'])for(const m in d[k])add(q[k],m,d[k][m]);
            if(g==='pregnant'&&x.bc<0.7)q.thinPreg=(q.thinPreg||0)+1}
          x._bc=x.bc;x._d=null}
        for(const k of S.carers||[])k.rehomeT=Infinity;
        if(day>W)bowlDays+=S.act.length,ad+=S.cats.filter(x=>x.age>=c.adultAge).length;
        if(day===W)k0={adT:S.adT,adD:{...S.adD},kD:{...S.kD},births:S.births,litters:S.litters,grew:S.grew||0}}
    }
    const S=c.S;return {bowls:bowlDays/((years-2)*Y),groups,deaths,k0,k1:{adT:S.adT,adD:{...S.adD},kD:{...S.kD},births:S.births,litters:S.litters,grew:S.grew||0},DAY,Y,adults:ad/((years-2)*Y),cats:S.cats.length,draws:c.randomDraws()};
  },j);
  await p.close();if(errors.length)throw new Error(errors[0]);
  appendFileSync(out,JSON.stringify({...j,variant:process.env.VARIANT||'base',secs:(Date.now()-t0)/1000,...r})+'\n');console.log(j.land,j.seed,((Date.now()-t0)/1000).toFixed(0)+' s',r.cats,r.deaths.length);
}}));
await b.close();
