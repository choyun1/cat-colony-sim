// Page heights per tab and where the charts sit relative to the first screen.
import { chromium } from 'playwright'; import {readFileSync,writeFileSync} from 'node:fs'; import {buildTestPage} from '../tools/lib/test-page.mjs';
const b=await chromium.launch();
for (const f of ['old','now']) {
 const html=buildTestPage(readFileSync(`scratch/${f}.html`,'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g,''); writeFileSync(`scratch/${f}-t.html`,html);
 for (const [w,h] of [[1400,900],[390,844]]) {
  const p=await b.newPage({viewport:{width:w,height:h}}); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto(`file:///tmp/rev/webpage-redesign/scratch/${f}-t.html`);
  await p.evaluate(()=>{const c=__colony;c.pauseUi();for(let i=0;i<60*c.DAY;i++)c.step();c.draw();c.ui();c.drawCharts();});
  const out={};
  for(const t of ['dashboard','cats','families','reality','experiments','how']){await p.click(`#tabs [data-tab="${t}"]`);await p.waitForTimeout(100);out[t]=await p.evaluate(()=>document.documentElement.scrollHeight);}
  await p.click('#tabs [data-tab="dashboard"]');
  for(const v of ['overview','life-and-death','food-and-prey','behavior','people','all-numbers']){await p.click(`#dashViews [data-view="${v}"]`);await p.waitForTimeout(100);out['d:'+v]=await p.evaluate(()=>document.documentElement.scrollHeight);}
  await p.click('#dashViews [data-view="overview"]');
  await p.evaluate(()=>scrollTo(0,0));
  const pos=await p.evaluate(()=>{const r=s=>{const x=document.querySelector(s).getBoundingClientRect();return [Math.round(x.top),Math.round(x.bottom)]};return {map:r('#map'),side:r('.side'),tabs:r('#tabs'),dash:r('#dash'),firstchart:r('#dash .chart'),day:__colony.S.tick/__colony.DAY,cats:__colony.S.cats.length}});
  console.log(f,w,JSON.stringify(out),JSON.stringify(pos)); await p.close();
 }}
await b.close();
