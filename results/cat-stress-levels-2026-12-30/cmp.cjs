const rd=p=>new Map(require('fs').readFileSync(p,'utf8').trim().split('\n').map(JSON.parse).map(r=>[r.land+r.seed,r]));
const [a,b]=[rd(process.argv[2]),rd(process.argv[3])];let same=0;
for(const [k,r] of a){const q=b.get(k);if(JSON.stringify([r.summary,r.seas,r.years])===JSON.stringify([q.summary,q.seas,q.years]))same++;else console.log('differs',k)}
console.log('identical',same,'of',a.size);
// SE over maps
const rs=[...b.values()],f=(l,g)=>{const x=l.map(g).filter(v=>v!=null);const m=x.reduce((s,v)=>s+v,0)/x.length;return m.toFixed(1)+' ± '+Math.sqrt(x.reduce((s,v)=>s+(v-m)**2,0)/(x.length-1)/x.length).toFixed(1)+' (n '+x.length+')'};
const A=(g,i,s=1)=>r=>{const x=r.stress.groups[g];return x&&x[0]>400?s*x[i]/x[0]:null};
for(const [n,l] of [['all',rs],...['Farmstead','Suburban edge','Industrial lot','Old city'].map(L=>[L,rs.filter(r=>r.land===L)])])console.log(n,'avg',f(l,A('all',1)),'| ge50 %',f(l,A('all',2,100)),'| lt20 %',f(l,A('all',3,100)));
const d=(g,h)=>r=>{const x=A(g,1)(r),y=A(h,1)(r);return x==null||y==null?null:x-y};
console.log('fem neut - intact',f(rs,d('female neutered','female intact')),'male neut - intact',f(rs,d('male neutered','male intact')));
