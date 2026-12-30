// Recounts the "is there room" table. usage: REPO=$PWD/ node scratch/spots.mjs scratch/before.html
import {readFileSync,writeFileSync} from 'node:fs';import {createRequire} from 'node:module';
const R=process.env.REPO;const {buildTestPage}=await import(R+'tools/lib/test-page.mjs');const {chromium}=createRequire(R+'x.js')('playwright');
writeFileSync(R+'scratch/t.html',buildTestPage(readFileSync(process.argv[2],'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''));
const b=await chromium.launch(),p=await b.newPage();await p.goto('file://'+R+'scratch/t.html');
for(const land of ['Suburban edge','Old city','Farmstead','Industrial lot']){const out=[],near=[],per=[];
for(let seed=1001;seed<=1008;seed++){const r=await p.evaluate(({land,seed})=>{const c=__colony;c.pauseUi();Object.assign(c.P,{rix:0,land,seed});c.reset();const TW=1000,TH=650,{LY,K}=c.map,pts=[];
const add=(x,y)=>{if(!pts.some(q=>Math.hypot(q[0]-x,q[1]-y)<16))pts.push([x,y])};
LY.forEach((L,i)=>{const ox=i%K*TW,oy=Math.floor(i/K)*TH;for(const q of c.S.perch[i])add(q.x,q.y);for(const t of L.trees)add(ox+t[0],oy+t[1]);for(const s of L.sheds)add(ox+s.x+s.w/2,oy+s.y+s.h/2)});
return {K,n:pts.length,near:c.S.cats.filter(x=>x.hx!=null).map(x=>pts.filter(q=>Math.hypot(q[0]-x.hx,q[1]-x.hy)<250).length)}},{land,seed});out.push(r.n);near.push(...r.near);per.push(r.K)}
const med=v=>{v=[...v].sort((a,b)=>a-b);const n=v.length;return n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2};const s=[...near].sort((a,b)=>a-b);
console.log(land,'K',per[0],'map median',med(out),out.join(),'| near median',med(near),'p10',s[Math.floor(s.length*.1)],'cats',near.length)}
await b.close();
