import json,sys
for f in sys.argv[1:]:
  R=[json.loads(l) for l in open(f)];print(f,len(R),'maps')
  for g in sorted({k for r in R for k in r['at']}):
    n=sum(r['starved'].get(g,0) for r in R);y=sum(r['at'].get(g,0) for r in R);print(f"  {g:20} starved {n:4}  cat-years {y:7.0f}  per 100 cat-years {100*n/y:.1f}")
