// REPO=.../ node queue.mjs <simulator html> <seed> <years>: what a hungry adult (energy under 15, reserves under 90%)
// does in a day while it heads for food, in untreated Old city. Reads only; no random draws.
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=process.env.REPO,{buildTestPage}=await import(R+'tools/lib/test-page.mjs'),{chromium}=createRequire(R+'x.js')('playwright');
const [src,seed,years]=process.argv.slice(2),f=join(mkdtempSync(join(tmpdir(),'q-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(src,'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,''));
const b=await chromium.launch(),p=await b.newPage();await p.goto('file://'+f);
console.log(await p.evaluate(({seed,years})=>{
  const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,tnrMode:'Off',adopt:false,kitadopt:false,ac:false,land:'Old city',seed});c.reset();
  const G=()=>({days:0,bowlSwitches:0,arrivals:0,atFood:0,walking:0,px:0,fedWhileThere:0,gaveUp:0,targetDist:0,nTarget:0,contestE:0,bowlTrips:0,scrapTrips:0,emptyOnArrival:0});
  const g={hungry:G(),fine:G()},T=years*4*c.P.slen*c.DAY,W=T/3;
  for(let t=1;t<=T;t++){c.step();if(t<W||t%5)continue;const S=c.S;
    for(const x of S.cats){if(x.age<c.adultAge||x.neut)continue;const q=x.E<15&&x.bc<0.9?g.hungry:g.fine,o=x._q||{};q.days+=5/c.DAY;
      const s=x.tgt&&x.tgt.k==='stn'?x.tgt.s:null,d=s?Math.hypot(s.x-x.x,s.y-x.y):1e9,at=d<32;
      if(o.x!=null)q.px+=Math.hypot(x.x-o.x,x.y-o.y);
      if(s){q.nTarget++;q.targetDist+=d;if(!at)q.walking+=5/c.DAY*24}
      if(s&&o.s&&s!==o.s)q.bowlSwitches++;
      if(s&&s!==o.s)s.dump?q.scrapTrips++:q.bowlTrips++;
      if(at)q.atFood+=5/c.DAY*24;
      if(at&&!(o.at&&o.s===s)){q.arrivals++;if(s.stock<1)q.emptyOnArrival++}
      if(at&&x.E>(o.E??x.E)+1)q.fedWhileThere++;
      if(o.s&&!o.at&&s!==o.s){q.gaveUp++;const m=x.mem.get(o.s),why=m&&m.stock<3?'saw it empty':s?(s.dump?'to other scraps':'to a bowl')+((m&&m.crowd>=3)?', first was crowded':''):'to '+(x.sleep?'sleep':x.tgt?x.tgt.k:'nothing');(q.why=q.why||{});q.why[why]=(q.why[why]||0)+1}
      x._q={x:x.x,y:x.y,s,at,E:x.E}}}
  const S=c.S,out={bowls:S.act.length,scraps:S.dumps.length,cats:S.cats.length};
  for(const k in g){const q=g[k];out[k]={days:Math.round(q.days),avgDistToTarget:Math.round(q.targetDist/q.nTarget)};for(const m of['bowlSwitches','arrivals','emptyOnArrival','fedWhileThere','gaveUp','atFood','walking','px','bowlTrips','scrapTrips'])out[k][m+'/day']=+(q[m]/q.days).toFixed(1)}
  for(const k in g){const w=g[k].why||{};out[k].why=Object.fromEntries(Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([a,n])=>[a,+(n/g[k].days).toFixed(2)]))}
  return JSON.stringify(out,null,1)},{seed:+seed,years:+years}));await b.close();
