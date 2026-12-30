// Can the smoke test's width check see content wider than the phone?
import { chromium } from 'playwright';
const b=await chromium.launch();
for(const f of ['old','now']){const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto(`file:///tmp/rev/webpage-redesign/scratch/${f}-t.html`);
console.log(f,JSON.stringify(await p.evaluate(()=>{__colony.pauseUi();const w=()=>document.documentElement.scrollWidth;const o=[w()];const d=document.createElement('div');d.style.cssText='width:900px;height:20px;background:red';document.querySelector('#pane-dashboard').append(d);o.push(w());scrollTo(300,0);o.push(scrollX, Math.round(d.getBoundingClientRect().right));return o})));
// anything cut off for real, in any tab or view (outside scrolling boxes)?
await p.evaluate(()=>document.querySelector('#pane-dashboard').lastChild.remove());
for(const t of await p.locator('#tabs button').all()){await t.click();
 const views=await p.locator('.pane:visible > .chips button').all();
 for(const v of [null,...views]){if(v)await v.click();await p.waitForTimeout(60);
 const bad=await p.evaluate(()=>[...document.querySelectorAll('.pane:not([hidden]) *')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||r.right<=391)return false;for(let q=e.parentElement;q&&q!==document.body;q=q.parentElement)if(/auto|scroll|hidden/.test(getComputedStyle(q).overflowX))return false;return true}).slice(0,3).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)));
 if(bad.length)console.log(f,await t.textContent(),v?await v.textContent():'',bad);}}
await p.close();}
await b.close();
