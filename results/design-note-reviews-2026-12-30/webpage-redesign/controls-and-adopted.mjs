// Where each sim option sits on the page (can it share a screen with a chart?), and whether the Adopted count equals the archive.
import { chromium } from 'playwright';
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900}});
await p.goto('file:///tmp/rev/webpage-redesign/scratch/old-t.html');
const r=await p.evaluate(()=>{const c=__colony;c.pauseUi();Object.assign(c.P,{land:'Suburban edge',seed:3005,rix:0,dump:4,imm:4,rate:5,tnrMode:'Campaign',tnr:10});c.reset();for(let i=0;i<60*c.DAY;i++)c.step();c.drawCharts();
 const S=c.S;const ad=S.adopted.reduce((a,b)=>a+b,0);let ar=0;for(const x of S.arch.values())if(x.cause==='Adopted')ar++;
 const nursing=new Set(S.cats.filter(x=>x.nest&&x.mom).map(x=>x.mom));
 return {adopted:ad,archiveAdopted:ar,tnrKittens:S.tnrAdopt??S.kitAd,keys:Object.keys(S).filter(k=>/adop|home/i.test(k)).map(k=>k+'='+JSON.stringify(S[k]).slice(0,60)),nursing:[...nursing].filter(x=>S.cats.includes(x)).length}});
console.log(JSON.stringify(r));
for(const g of await p.locator('#simGroups button').all()){await g.click();console.log(await g.textContent(),JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#simPanel input,#simPanel .button-group button,#simPanel .seg button')].filter(e=>e.offsetParent).map(e=>[(e.id||e.textContent).slice(0,18),Math.round(e.getBoundingClientRect().top)]))));}
console.log(JSON.stringify(await p.evaluate(()=>({tile:document.querySelector('#dash .tile').getBoundingClientRect().bottom,charts:[...document.querySelectorAll('#dash .chart')].map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]})}))));
await b.close();
