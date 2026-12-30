// usage: node energy.mjs <simulator html> <out.jsonl> <lands> <seeds> <years> [--set k=v ...]
// Where adults' energy comes from and goes, how they spend their time, and
// what the days before each starvation looked like. It only adds notes to a
// copy of the page (no random draws, no changed state), so runs match the
// normal simulator; "draws" and "cats" in the output let you check that.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const R=process.env.REPO||'/home/user/cat-colony-sim/';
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
function rpatch(name,pattern,replacement){const n=[...html.matchAll(new RegExp(pattern,'g'))].length;if(n!==1)throw new Error(`${name}: ${n} places, expected 1`);html=html.replace(pattern,replacement)}
// a cat choosing what to do has this bird within the range it can sense
rpatch('seen',/(const gross = PREY_V \* \(p\.bird \?)/,'if (p.bird && d <= (__N__ ? hearing : sight)) { p._seen = 1; cat._birdAt = S.tick; if (gross0(cat) ) p._seenHungry = 1; }\n      $1');
const night=html.match(/const vis = p\.bird \? (\w+) \? hearing : sight/);
if(!night)throw new Error('vis: not found');
html=html.replace('__N__',night[1]).replace('gross0(cat) ','cat.E < 35');
// which cat scared the bird off
rpatch('scared',/(if \(fast \? d2 > 256 && d2 < BIRD_SCARE_DISTANCE \*\* 2 : d2 < 256 && SR\(\) < 0\.08\) \{)/,'$1 prey._by = { hunter: !!(c.tgt && c.tgt.p === prey), fast, d: Math.sqrt(d2), k: c.tgt ? c.tgt.k : "none" };');
rpatch('missed',/(if \(prey\.bird && SR\(\) > catchChance\) \{)/,'if (prey.bird) prey._pounce = { chance: catchChance, amb: !!c.amb };\n      $1 prey._missed = 1;');
rpatch('caught',/(S\.kills\[kind\]\+\+;)/,'$1 prey._caught = 1; if (kind === "bird" || kind === "mouse") __kills.push([kind, c, c.E]);');
rpatch('landed',/(landed = true;)/,'$1 bird._by = void 0; bird._moved = (bird._moved || 0) + 1;');
html=html.replace(/<script>/,`<script>
var __src="?",__cur=()=>0,__starved=()=>{};
function __day(c){return c._d||(c._d={in:{},out:{},t:{},n:0,offered:0})}
var __T=()=>0,__kills=[];function __in(c,e,offered){if(__src==='bowl')c._lb=__T();if(__src==='scraps')c._ls=__T();const d=__day(c);d.in[__src]=(d.in[__src]||0)+e;d.offered+=offered}
function __cost(c,k,e){const d=__day(c);d.out[k]=(d.out[k]||0)+e;return e}
</script><script>`);
}
const f=join(mkdtempSync(join(tmpdir(),'energy-')),'t.html');writeFileSync(f,buildTestPage(html));
const list=t=>t.split(',').flatMap(p=>{const [a,b]=p.split('-').map(Number);return b===undefined?[a]:Array.from({length:b-a+1},(_,i)=>a+i)});
const done=new Set(existsSync(out)?readFileSync(out,'utf8').split('\n').filter(Boolean).map(l=>{const r=JSON.parse(l);return r.land+r.seed}):[]);
const jobs=[];for(const seed of list(seeds))for(const land of lands.split(','))if(!done.has(land+seed))jobs.push({land,seed,years:+years,set,probe:process.env.PROBE!=='0'});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){
  const j=jobs[next++],t0=Date.now(),p=await b.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto('file://'+f);
  const r=await p.evaluate(({land,seed,years,set,probe})=>{
    const c=__colony;c.pauseUi();const {MOVE,TARGET,COVER,...rest}=set;const beds=[],stood=[];Object.assign(c.P,{rix:0},rest,{land,seed});c.reset();
    if(MOVE){ // put each bowl by the nearest of 4 clusters of the starting cats' homes
      const pts=c.S.cats.map(k=>[k.hx,k.hy]);let cen=c.S.stn.map(b=>[b.x,b.y]);
      for(let i=0;i<20;i++){const g=cen.map(()=>[0,0,0]);for(const p of pts){let b=0,m=1e9;cen.forEach((q,j)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<m){m=d;b=j}});g[b][0]+=p[0];g[b][1]+=p[1];g[b][2]++}cen=cen.map((q,j)=>g[j][2]?[g[j][0]/g[j][2],g[j][1]/g[j][2]]:q)}
      globalThis.__cen=cen;
      c.S.stn.forEach((b,j)=>{let best=null,m=1e9;for(const p of pts){const d=Math.hypot(p[0]-cen[j][0],p[1]-cen[j][1]);if(d<m){m=d;best=p}}b.x=best[0]+20;b.y=best[1]+10});
    }
    __T=()=>c.S.tick;const bedAt={},eT={},eK={},eG={},who={},whoK={},whoM={},cats={};const DAY=c.DAY,add=(o,k,v)=>{o[k]=(o[k]||0)+v};
    const mk=()=>({in:{},out:{},t:{},n:0,offered:0,groups:0});
    const tot=[mk(),mk(),mk(),mk()],byNeut=[mk(),mk()],deaths=[],controls=[];
    const S0=()=>c.S,sum=(to,d)=>{for(const g of['in','out','t'])for(const k in d[g])add(to[g],k,d[g][k]);to.n+=d.n;to.offered+=d.offered};
    const bowls=[0,0,0,0].map(()=>({samples:0,stock:0,empty:0,crowd:0,patchEmpty:0,scraps:0}));
    const bedDist={n:0,d:0,alone:0,shed:0,warm:0,noFoodNear:0},hunger={n:0,lt15:0,lt35:0,thin:0,E:0};
    const profile=x=>{const S=S0(),last=mk();for(const d of x._h||[])sum(last,d);if(x._d)sum(last,x._d);
      const known=S.act.filter(b=>x.kn.has(b)),full=S.act.filter(b=>b.stock>40),near=(l)=>l.reduce((m,b)=>Math.min(m,Math.hypot(b.x-x.x,b.y-x.y)),1e9);
      return {tick:S.tick,age:x.age/ (c.year),neut:!!x.neut,fem:!!x.fem,esc:x.tr.esc,cau:x.tr.cau,soc:x.tr.soc,tame:x.tr.tame,t:x.t,uri:x.uri>0,felv:!!x.felv,fiv:!!x.fiv,para:x.para,wound:x.wound,old:x.old||0,litter:!!(x.litter&&x.litter.length),dom:x.dom,sd:x.sd||0,hyd:x.hyd,joined:(S.tick-(x.joinT||0))/DAY,
        lastMeal:(S.tick-(x.ateT||0))/DAY,known:known.length,knownFull:known.filter(b=>b.stock>40).length,bowls:S.act.length,full:full.length,nearFull:near(full),nearAny:near(S.act),tgt:x.sleep?'sleep':x.tgt?x.tgt.k:'none',avoid:!!(x.avoid&&x.avoid.until>S.tick),believesEmpty:known.filter(b=>{const m=x.mem.get(b);return b.stock>40&&m&&m.stock<3}).length,days:last}};
    if(probe)__starved=x=>{if(x.age>=c.adultAge){deaths.push(profile(x));const pool=S0().cats.filter(o=>o.age>=c.adultAge&&!o.dead&&o!==x&&o._h);if(pool.length)controls.push(profile(pool[(x.id*7919)%pool.length]))}};
    const B0=(()=>{const live=new Set(),end={},stage={},scare={},instead={};let birds=0,flights=0,adultTicks=0,awake=0,low=0,mid=0,hunt=0,energy=0,catDays=0,birdTicks=0,pounces=0,chance=0,ambush=0,scareDist=0,scares=0;
    const add1=(o,k)=>{o[k]=(o[k]||0)+1};
    const finish=x=>{birds++;flights+=x._moved||0;
      const how=x._caught?'caught':x._missed?'pounce missed':x._by?(x._by.hunter?'scared by its hunter':'scared by another cat'):x.life<=0?'left by itself':'other (hawk, map)';
      add1(end,how);
      add1(stage,x._caught?'5 caught':x._pounce?'4 pounced on':x._chosen?'3 chosen':x._seenHungry?'2 sensed by a hungry cat':x._seen?'1 sensed':'0 never sensed');
      if(x._by&&!x._caught&&!x._missed){scares++;scareDist+=x._by.d;add1(scare,(x._by.fast?'fast ':'close ')+(x._by.hunter?'its hunter':x._by.k))}
      if(x._pounce){pounces++;chance+=x._pounce.chance;ambush+=x._pounce.amb}
    };
    return {live,finish,get:()=>({birds,flights,end,stage,scare,instead,pounces,meanChance:chance/pounces,ambushShare:ambush/pounces}),instead,add1}})();let birdTicks=0,mood=0,moodN=0;
 const T=years*4*c.P.slen*DAY;let sampleCats=0;const left=[];let births0=0;const series=[];
    for(let t=1;t<=T;t++){
      if(TARGET){const S=c.S; // on days 5, 20 and 40 move the bowls so the mean distance from beds to the nearest one is about TARGET px
        if(t%60===0)for(const x of S.cats)if(x.age>=c.adultAge){if(x.sleep)beds.push([x.x,x.y]);else if(!x.moving||t%240===0)stood.push([x.x,x.y])}
        if([5,20,40,60].includes(t/DAY)){const {RM,W,H}=c.map,r=Math.round(Math.sqrt(W*H/RM.length)),mw=Math.ceil(W/r);
          const step=(l,n)=>l.filter((_,i)=>i%Math.max(1,Math.floor(l.length/n))===0),B=step(COVER?beds.concat(stood):beds,300),C=step(stood,250).filter(([x,y])=>!c.water(x,y)&&!RM[Math.floor(y/r)*mw+Math.floor(x/r)]);
          let cur=B.map(()=>1e9);
          for(const st of S.stn){let best=null,m=1e9;for(const p of C){if(S.stn.some(o=>o.q<st.q&&Math.hypot(o.x-p[0],o.y-p[1])<60))continue;let sum=0;for(let i=0;i<B.length;i++)sum+=Math.min(cur[i],Math.hypot(B[i][0]-p[0],B[i][1]-p[1]));let e=Math.abs(sum/B.length-TARGET);if(COVER){e=0;for(let i=0;i<B.length;i++)e+=Math.max(0,Math.min(cur[i],Math.hypot(B[i][0]-p[0],B[i][1]-p[1]))-150)}if(e<m){m=e;best=p}}
            if(!best)continue;st.x=best[0];st.y=best[1];cur=cur.map((v,i)=>Math.min(v,Math.hypot(B[i][0]-st.x,B[i][1]-st.y)))}
          beds.length=stood.length=0}}
      c.step();const S=c.S,q=Math.floor((t-1)/(c.P.slen*DAY))%4;
      if(!probe)continue;
      {const st=x=>{const age=x.age>=c.adultAge?(x.t===undefined?'':'')+'adult':'young',lb=x._lb===undefined?1e9:(S.tick-x._lb)/DAY;const known=S.act.filter(b=>x.kn.has(b)).length;
         return age+'|'+(lb<1?'bowl <1 d':lb<3?'bowl 1-3 d':x._lb===undefined?'never ate at bowl':'bowl >3 d')+'|'+(known===0?'knows 0':'knows some')};
       if(t%60===0)for(const x of S.cats){if(x.age>=c.weanAge){const k=st(x);add(who,k,60/DAY);const o=cats[x.id]||(cats[x.id]={d:0,b:0,m:0,E:0,n:0,bowl:0,fem:!!x.fem,neut:0,t:x.t,dist:0,known:0,ad:0,best:x.tr});o.d+=60/DAY;o.n++;o.E+=x.E;o.neut=+!!x.neut;if(x.age>=c.adultAge)o.ad+=60/DAY;if(x._lb!==undefined&&S.tick-x._lb<DAY)o.bowl++;let m=1e9;for(const b of S.act)m=Math.min(m,Math.hypot(b.x-x.x,b.y-x.y));o.dist+=m;o.known+=S.act.filter(b=>x.kn.has(b)).length}}
       const eb=(E,x)=>{let m=1e9;for(const b of S.act)m=Math.min(m,Math.hypot(b.x-x.x,b.y-x.y));return (E<10?'E 00-10':E<20?'E 10-20':E<35?'E 20-35':'E 35+')+'|'+(m<150?'<150px':m<350?'150-350':'>350')};
       if(t%240===0)for(const x of S.cats)if(x.age>=c.adultAge&&x.sleep){let m=1e9;for(const b of S.act)m=Math.min(m,Math.hypot(b.x-x.x,b.y-x.y));
           let sh=1e9;for(const o of c.map.LY[0].sheds)if(o.k!=='house')sh=Math.min(sh,Math.hypot(Math.max(o.x-x.x,0,x.x-o.x-o.w),Math.max(o.y-x.y,0,x.y-o.y-o.h)));
           add(bedAt,(m>350?'far ':'near ')+(sh<40?'at a shed or warehouse':x._wd?'woods':'elsewhere'),1)}
       if(t%60===0)for(const x of S.cats)if(x.age>=c.adultAge&&!x.sleep){const k=eb(x.E,x);add(eT,k,60/DAY);const g=x.tgt?x.tgt.k:'none';add(eG,(x.E<35?'hungry ':'fed ')+g,60/DAY)}
       for(const [kind,x,E] of __kills){if(kind==='bird'&&x.age>=c.adultAge)add(eK,eb(E,x),1);const k=st(x);add(kind==='bird'?whoK:whoM,k,1);if(cats[x.id])cats[x.id][kind==='bird'?'b':'m']++}__kills.length=0}
      for(const x of S.prey)if(x.bird&&!x.gone)B0.live.add(x);
      for(const cat of S.cats){if(cat.tgt&&cat.tgt.k==='prey'&&cat.tgt.p&&cat.tgt.p.bird)cat.tgt.p._chosen=1;
        if(cat._birdAt!==undefined){B0.add1(B0.instead,cat.tgt?(cat.tgt.k==='prey'?(cat.tgt.p.bird?'bird':'other prey'):cat.tgt.k):(cat.sleep?'sleep':'nothing'));cat._birdAt=undefined}}
      {const here=new Set(S.prey);for(const x of B0.live)if(x.gone||!here.has(x)){B0.live.delete(x);B0.finish(x)}birdTicks+=B0.live.size}
      if(t%20===0)for(const x of S.cats)if(x.age>=c.adultAge&&!x.sleep){moodN++;mood+=1-0.9*Math.max(0,Math.min(1,(x.E-10)/25))}
      if(t%20===0){
        for(const x of S.cats){if(x.age<c.adultAge)continue;
          const d=__day(x);const k=x.sleep?(x.pile?'asleep in a group':'asleep alone'):(x.moving?'':'still: ')+(x.tgt?x.tgt.k:'none');add(d.t,k,20/DAY);d.n+=20/DAY;
          hunger.n++;hunger.E+=x.E;if(x.E<15)hunger.lt15++;if(x.E<35)hunger.lt35++;if(x.bc<0.8)hunger.thin++;
          if(x.sleep&&t%100===0){bedDist.n++;let m=1e9;for(const b of S.act)m=Math.min(m,Math.hypot(b.x-x.x,b.y-x.y));bedDist.d+=m;if(!x.pile)bedDist.alone++;if(x._sh)bedDist.shed++;if(x._sh||x.pile)bedDist.warm++}
        }
        const B=bowls[q];B.samples++;B.stock+=S.act.reduce((s,b)=>s+b.stock,0);B.empty+=S.act.filter(b=>b.stock<3).length/S.act.length;if(S.act.every(b=>b.stock<3))B.patchEmpty++;B.scraps+=S.dumps.reduce((s,b)=>s+b.stock,0)/Math.max(1,S.dumps.length*30);
        for(const b of S.act)for(const x of S.cats)if(Math.abs(x.x-b.x)<32&&Math.abs(x.y-b.y)<32&&x.tgt&&x.tgt.s===b)B.crowd++;
      }
      if(t%DAY===0){for(const x of S.cats){if(x._d&&x.age>=c.adultAge){sum(tot[q],x._d);sum(byNeut[+!!x.neut],x._d)}(x._h||(x._h=[])).push(x._d||mk());if(x._h.length>7)x._h.shift();x._d=null}}
    }
    const S=c.S;
    return {bedAt,eT,eK,eG,who,whoK,whoM,catList:Object.values(cats).map(o=>({d:o.d,b:o.b,m:o.m,E:o.E/o.n,bowl:o.bowl/o.n,dist:o.dist/o.n,known:o.known/o.n,ad:o.ad,fem:o.fem,neut:o.neut,t:o.t,soc:o.best&&o.best.soc,cau:o.best&&o.best.cau,esc:o.best&&o.best.esc,tame:o.best&&o.best.tame})),bird:B0.get(),birdsPresent:birdTicks/T,huntHunger:mood/moodN,birdSeason:0,tot,byNeut,deaths,controls,bowls,bedDist,hunger,nBowls:S.act.length,stns:S.stn.map(b=>[Math.round(b.x),Math.round(b.y)]),nDumps:S.dumps.length,adultYears:S.adT/DAY/(4*c.P.slen),adD:{...S.adD},all:{...S.all},contests:S.contests,fights:S.fights,cats:S.cats.length,births:S.births,draws:c.randomDraws(),spotsFull:S.spotsFull||0,avgCats:0,kills:{...S.kills},plays:S.plays,explores:S.explores};
  },j);
  await p.close();if(errors.length)throw new Error(errors[0]);
  appendFileSync(out,JSON.stringify({...j,secs:(Date.now()-t0)/1000,...r})+'\n');console.log(j.land,j.seed,((Date.now()-t0)/1000).toFixed(0)+' s',r.cats,r.draws);
}}));
await b.close();
