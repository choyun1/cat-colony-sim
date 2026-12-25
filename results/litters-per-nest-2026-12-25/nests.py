import json,sys,collections as C,math
for f in sys.argv[1:]:
  R=[json.loads(l) for l in open(f)]
  def share(o,k):
    t=sum(o.values()); return 100*sum(v for a,v in o.items() if int(a)>=k)/t if t else 0
  def ms(v): m=sum(v)/len(v);return "%.1f±%.1f"%(m,(sum((x-m)**2 for x in v)/(len(v)-1)/len(v))**.5)
  print(f,len(R))
  for key in 'G','B','kitG':
    for k in ((2,3,4,5) if key!='kitG' else (6,11,16)): print(' ',key,'>=',k,ms([share(r[key],k) for r in R]),'%')
  a=C.Counter()
  for r in R:
    for k,v in r['at'].items(): a[k]+=v
  for p in sorted({k.split(':')[0] for k in a}): print(' ',p,{int(k.split(':')[1]):v for k,v in sorted(a.items()) if k.split(':')[0]==p})
  print('  nestmate pairs same line',sum(r['lines'][0] for r in R),'other',sum(r['lines'][1] for r in R),'| days max>=4 %',ms([100*sum(m>=4 for m in r['maxes'])/len(r['maxes']) for r in R]))
