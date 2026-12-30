const rs=require("fs").readFileSync(process.argv[2],"utf8").trim().split("\n").map(JSON.parse);
const add=(k,list)=>{const g={},f={},e={};for(const r of list){for(const [n,a] of Object.entries(r.stress.groups)){g[n]||=[0,0,0,0];a.forEach((x,i)=>g[n][i]+=x)}for(const [n,x] of Object.entries(r.stress.from))f[n]=(f[n]||0)+x;for(const [n,x] of Object.entries(r.stress.ease))e[n]=(e[n]||0)+x}
const n=g.all[0];console.log("\n"+k,Object.entries(f).map(([k,v])=>k+" "+(v/n).toFixed(1)).join(", "),"| ease",Object.entries(e).map(([k,v])=>k+" "+(v/n).toFixed(1)).join(", "));
for(const [n,a] of Object.entries(g))console.log("  "+n.padEnd(18),"avg",(a[1]/a[0]).toFixed(1),"ge50",(a[2]/a[0]).toFixed(3),"lt20",(a[3]/a[0]).toFixed(3))};
add("ALL",rs);for(const l of new Set(rs.map(r=>r.land)))add(l,rs.filter(r=>r.land===l));
