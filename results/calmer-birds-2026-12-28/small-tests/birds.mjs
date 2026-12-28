// usage: node birds.mjs <simulator html> <out.jsonl> <seeds> <days>  (REPO = repo root)
// Follows every visiting bird: how far cats got with it and how its visit
// ended. It patches a copy of the page only to write notes on birds and cats
// (no random draws, no changed state), so runs match the normal simulator.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
const R=process.env.REPO||'/home/user/cat-colony-sim/';
const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');
const {chromium}=createRequire(R+'x.js')('playwright');
const [src,out,seeds='1001',days='240']=process.argv.slice(2);
let html=readFileSync(src,'utf8').replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,'');
function patch(name,pattern,replacement){
  const n=[...html.matchAll(new RegExp(pattern,'g'))].length;
  if(n!==1)throw new Error(`${name}: found ${n} places, expected 1; has the code changed?`);
  html=html.replace(pattern,replacement);
}
// a cat choosing what to do has this bird within the range it can sense
patch('seen',/(const gross = PREY_V \* \(p\.bird \?)/,'if (p.bird && d <= (__N__ ? hearing : sight)) { p._seen = 1; cat._birdAt = S.tick; if (gross0(cat) ) p._seenHungry = 1; }\n      $1');
const night=html.match(/const vis = p\.bird \? (\w+) \? hearing : sight/);
if(!night)throw new Error('vis: not found');
html=html.replace('__N__',night[1]).replace('gross0(cat) ','cat.E < 35');
// which cat scared the bird off
patch('scared',/(if \(fast \? d2 > 256 && d2 < (?:3600|900) : d2 < 256 && SR\(\) < 0\.08\) \{)/,'$1 prey._by = { hunter: !!(c.tgt && c.tgt.p === prey), fast, d: Math.sqrt(d2), k: c.tgt ? c.tgt.k : "none" };');
patch('missed',/(if \(prey\.bird && SR\(\) > catchChance\) \{)/,'if (prey.bird) prey._pounce = { chance: catchChance, amb: !!c.amb };\n      $1 prey._missed = 1;');
patch('caught',/(S\.kills\[kind\]\+\+;)/,'$1 prey._caught = 1;');
patch('landed',/(landed = true;)/,'$1 bird._by = void 0; bird._moved = (bird._moved || 0) + 1;');
const f=join(mkdtempSync(join(tmpdir(),'birds-')),'t.html');writeFileSync(f,buildTestPage(html));
const jobs=[];
for(const seed of seeds.split(',').map(Number))for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot'])jobs.push({land,seed,days:+days});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){
  const j=jobs[next++],t0=Date.now(),p=await b.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto('file://'+f);
  const r=await p.evaluate(({land,seed,days})=>{
    const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();
    const live=new Set(),end={},stage={},scare={},instead={};let birds=0,flights=0,adultTicks=0,awake=0,low=0,mid=0,hunt=0,energy=0,catDays=0,birdTicks=0,pounces=0,chance=0,ambush=0,scareDist=0,scares=0;
    const add=(o,k)=>{o[k]=(o[k]||0)+1};
    const finish=x=>{birds++;flights+=x._moved||0;
      const how=x._caught?'caught':x._missed?'pounce missed':x._by?(x._by.hunter?'scared by its hunter':'scared by another cat'):x.life<=0?'left by itself':'other (hawk, map)';
      add(end,how);
      add(stage,x._caught?'5 caught':x._pounce?'4 pounced on':x._chosen?'3 chosen':x._seenHungry?'2 sensed by a hungry cat':x._seen?'1 sensed':'0 never sensed');
      if(x._by&&!x._caught&&!x._missed){scares++;scareDist+=x._by.d;add(scare,(x._by.fast?'fast ':'close ')+(x._by.hunter?'its hunter':x._by.k))}
      if(x._pounce){pounces++;chance+=x._pounce.chance;ambush+=x._pounce.amb}
    };
    for(let t=0;t<days*c.DAY;t++){
      const S0=c.S;c.step();const S=c.S;
      for(const x of S.prey)if(x.bird&&!x.gone)live.add(x)
      for(const cat of S.cats){
        if(t%60===0&&cat.age>=c.adultAge){adultTicks++;energy+=cat.E;if(!cat.sleep)awake++;if(cat.E<10)low++;else if(cat.E<35)mid++;if(cat.tgt&&cat.tgt.k==='prey')hunt++}
        if(cat.tgt&&cat.tgt.k==='prey'&&cat.tgt.p&&cat.tgt.p.bird)cat.tgt.p._chosen=1;
        if(cat._birdAt!==undefined){add(instead,cat.tgt?(cat.tgt.k==='prey'?(cat.tgt.p.bird?'bird':'other prey'):cat.tgt.k):(cat.sleep?'sleep':'nothing'));cat._birdAt=undefined}
      }
      const here=new Set(S.prey);
      for(const x of live)if(x.gone||!here.has(x)){live.delete(x);finish(x)}
      birdTicks+=live.size;catDays+=S.cats.filter(k=>k.age>=c.adultAge).length/c.DAY;
    }
    return {birds,flights,meanEnergy:energy/adultTicks,under10:low/adultTicks,from10to35:mid/adultTicks,awake:awake/adultTicks,hunting:hunt/adultTicks,end,stage,scare,instead,pounces,meanChance:chance/pounces,ambushShare:ambush/pounces,meanScareDist:scareDist/scares,birdsPresent:birdTicks/(days*c.DAY),adultDays:catDays,kills:{...c.S.kills},cats:c.S.cats.length,birdsGone:c.S.birdsGone};
  },j);
  await p.close();if(errors.length)throw new Error(errors[0]);
  appendFileSync(out,JSON.stringify({...j,secs:(Date.now()-t0)/1000,...r})+'\n');console.log(j.land,j.seed,((Date.now()-t0)/1000).toFixed(0)+' s');
}}));
await b.close();
