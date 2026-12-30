// Compares pages before/after refactor steps on trace cases the golden set lacked. usage: node refactor-traces.mjs a.html b.html ...
import { runAll } from '../tools/trace.mjs';
const cases=[
 {name:'true-classic',settings:{land:'Classic',seed:1001,rmap:false},days:40},
 {name:'nofeed',settings:{land:'Mix',seed:7701,care:false,autoBowls:false},days:30},
 {name:'city-new',settings:{land:'Old city',seed:7702,climate:'Gulf South',food:.5},days:60}];
let ref; for(const f of process.argv.slice(2)){const r=await runAll(f,cases,1);
 const s=r.map(x=>x.checkpoints.map(c=>c.hash+c.draws).join()+x.pageErrors.join());
 console.log(f,r.map((x,i)=>x.name+' cats '+x.checkpoints.at(-1).cats+' '+x.checkpoints.at(-1).hash.slice(0,8)+(ref?(s[i]===ref[i]?' SAME':' DIFF'):'')+x.pageErrors.join()).join(' | '));ref=s}
