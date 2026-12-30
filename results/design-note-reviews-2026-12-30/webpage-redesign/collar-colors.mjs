// Pairwise CIEDE-free check: Oklab distance (x100) of the collar colors, normal and simulated (Machado 2009, severity 1).
const C={Bully:'#e5483b',Gremlin:'#ff9f1c',Bold:'#ffd84d',Mellow:'#f6efe0',Loner:'#a78bfa',Hider:'#6fc3df'};
const lin=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
const M={normal:[[1,0,0],[0,1,0],[0,0,1]],protan:[[.152286,1.052583,-.204868],[.114503,.786281,.099216],[-.003882,-.048116,1.051998]],deutan:[[.367322,.860646,-.227968],[.280085,.672501,.047413],[-.01182,.04294,.968881]],tritan:[[1.255528,-.076749,-.178779],[-.078411,.930809,.147602],[.004733,.691367,.3039]]};
const mul=(m,v)=>m.map(r=>r.reduce((s,x,i)=>s+x*v[i],0));
const ok=v=>mul([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]],mul([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]],v.map(x=>Math.min(1,Math.max(0,x)))).map(Math.cbrt));
const n=Object.keys(C);for(const k in M){const r=[];for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){const a=ok(mul(M[k],lin(C[n[i]]))),b=ok(mul(M[k],lin(C[n[j]])));r.push([n[i]+'-'+n[j],+(100*Math.hypot(...a.map((x,q)=>x-b[q]))).toFixed(1)]);}console.log(k,r.sort((a,b)=>a[1]-b[1]).slice(0,5).join('  '));}
