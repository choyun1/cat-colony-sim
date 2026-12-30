const rs=require('fs').readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse);
const r=rs.map(r=>{const d=r.stress.does,q=g=>d[g]&&d[g][6]>400?400*d[g][7]/d[g][6]:null;const s=q('stressed'),c=q('calm');return s==null||c==null?null:s-c}).filter(x=>x!=null);
const m=r.reduce((a,b)=>a+b)/r.length;console.log('flu stressed-calm per 100 well days',m.toFixed(3),'±',Math.sqrt(r.reduce((a,x)=>a+(x-m)**2,0)/(r.length-1)/r.length).toFixed(3),r.length)
