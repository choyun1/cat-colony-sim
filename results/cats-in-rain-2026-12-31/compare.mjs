// usage: node compare.mjs now.jsonl stay.jsonl ...
// Means over the maps, and in brackets the difference from the first file with its
// standard error, paired by map, for all maps and then for each landscape.
import {readFileSync} from 'node:fs';
const R=[...process.argv.slice(2)].map(f=>[f.split('/').pop().split('.')[0],readFileSync(f,'utf8').trim().split('\n').map(JSON.parse)]);
const M={awakeDry:r=>r.awake.dry,awakeRain:r=>(r.awake.rain*r.catTicks.rain+(r.awake.heavy||0)*r.catTicks.heavy)/(r.catTicks.rain+r.catTicks.heavy),movDry:r=>r.moving.dry,movRain:r=>(r.moving.rain*r.catTicks.rain+(r.moving.heavy||0)*r.catTicks.heavy)/(r.catTicks.rain+r.catTicks.heavy),atPerch:r=>r.atPerch,hungryOpen:r=>r.hungryOpen,rainCover:r=>(r.cover.rain*r.catTicks.rain+(r.cover.heavy||0)*r.catTicks.heavy)/(r.catTicks.rain+r.catTicks.heavy),heavy:r=>r.cover.heavy,dry:r=>r.cover.dry,perch:r=>r.perch.rain,wet:r=>r.wet,leaves:r=>r.leaves,starved:r=>r.starved,cats:r=>r.catDays};
const ms=x=>{x=x.filter(v=>v!=null&&!Number.isNaN(v));const m=x.reduce((a,b)=>a+b,0)/x.length;return [m,Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/(x.length-1)/x.length)]};
const key=r=>r.land+r.seed, base=new Map(R[0][1].map(r=>[key(r),r]));
for(const land of [null,...new Set(R[0][1].map(r=>r.land))]) for(const [n,rs] of R){const q=rs.filter(r=>!land||r.land===land);console.log((land??'ALL').padEnd(15),n.padEnd(3),q.length,Object.entries(M).map(([k,f])=>{const [m]=ms(q.map(f)),[d,s]=ms(q.map(r=>f(r)-f(base.get(key(r)))));return k+' '+m.toFixed(1)+(n===R[0][0]?'':` (${d.toFixed(1)}±${s.toFixed(1)})`)}).join(' | '))}
