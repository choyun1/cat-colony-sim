// usage: REPO=<repo root, ending in /> node nests.mjs <page.html> <out.jsonl> <seeds> <years>  Counts litters sharing a nest spot, 4 times a day. Only reads the state.
import {readFileSync,writeFileSync,appendFileSync,mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createRequire} from 'node:module';
const R=process.env.REPO;const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
const [page,out,seeds,years]=process.argv.slice(2);const f=join(mkdtempSync(join(tmpdir(),'nests-')),'t.html');
writeFileSync(f,buildTestPage(readFileSync(page,'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const jobs=[];for(const seed of seeds.split(',').map(Number))for(const land of ['Old city','Farmstead','Suburban edge','Industrial lot'])jobs.push({land,seed,years:+years});
const b=await chromium.launch();let next=0;
await Promise.all([0,1,2,3].map(async()=>{while(next<jobs.length){const j=jobs[next++],t0=Date.now();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+f);
const r=await p.evaluate(({land,seed,years})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();
 const TW=1000,TH=650,{LY,K}=c.map;
 const place=([X,Y])=>{const tx=Math.min(K-1,Math.floor(X/TW)),ty=Math.min(K-1,Math.floor(Y/TH)),L=LY[ty*K+tx],x=X-tx*TW,y=Y-ty*TH;
  for(const [i,s] of L.sheds.entries())if(x>s.x&&x<s.x+s.w&&y>s.y&&y<s.y+s.h)return [s.k==='cathouse'?'cathouse':'shed',tx+','+ty+','+i];
  for(const [i,q] of L.piles.entries())if(Math.hypot(x-q[0],y-q[1])<=q[2]+6)return ['pile',tx+','+ty+',p'+i];
  for(const h of L.hedges)for(const q of h)if(Math.hypot(x-q[0],y-q[1])<12)return ['hedge',null];
  return ['other',null]};
 // groups: litters by nests within 16 px of this one; bld: litters in the same building; both count litters, unrel: same with the other mothers not of her line
 const G={},B={},at={},kitG={},lines=[0,0];let samples=0;const inc=(o,k)=>o[k]=(o[k]||0)+1;const maxes=[];
 for(let d=0;d<years*40;d++){let big=0;for(let t=1;t<=c.DAY;t++){c.step();if(t%300)continue;samples++;
   const M=c.S.cats.filter(x=>!x.dead&&x.nestPos&&x.litter&&x.litter.some(k=>!k.dead&&k.mom===x&&k.nest));
   const info=M.map(m=>place(m.nestPos));const kits=c.S.cats.filter(k=>!k.dead&&k.nest);
   M.forEach((m,i)=>{let n=1,bn=1;M.forEach((o,q)=>{if(o===m)return;if(Math.hypot(o.nestPos[0]-m.nestPos[0],o.nestPos[1]-m.nestPos[1])<=16){n++;lines[o.line===m.line?0:1]++}
      if(info[i][1]&&info[i][1]===info[q][1])bn++});
    inc(G,n);inc(B,bn);inc(at,info[i][0]+':'+n);big=Math.max(big,n)});
   for(const k of kits)inc(kitG,kits.filter(o=>Math.hypot(o.x-k.x,o.y-k.y)<=16).length)}
  maxes.push(big)}
 return {samples,G,B,at,kitG,lines,maxes}},j);
await p.close();appendFileSync(out,JSON.stringify({...j,...r})+'\n');console.log(j.land,j.seed,((Date.now()-t0)/1000).toFixed(0)+' s',JSON.stringify(r.G))}}));await b.close();
