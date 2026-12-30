import json,statistics as s
h=json.load(open('/mnt/project-files/diagnostics/timebudget-2026-12-22/hunts.json'))
T=sum(e['ticks'] for e in h);K=sum(e['end']=='kill' for e in h)
print(len(h),T,'ticks/kill',T/K)
for k in('kill','timeout','switched'):
  g=[e for e in h if e['end']==k];t=[e['ticks'] for e in g]
  print(k,len(g),s.mean(t),s.median(e['d0'] for e in g),sum(t)/T,'over80',sum(x>80 for x in t),'max',max(t),'mean run',s.mean(e['run'] for e in g),'median ticks',s.median(t), 'mean E',s.mean(e['E0'] for e in g))
b=json.load(open('/mnt/project-files/diagnostics/timebudget-2026-12-22/timebudget.json'))
for m in('fed','prey-only'):
  g=[r for r in b if r['mode']==m];n=sum(r['n'] for r in g);t={}
  for r in g:
    for k,v in r['tally'].items():t[k]=t.get(k,0)+v
  print(m,n,n/60,'adultdays kills',sum(r['killsPerAdultDay']*r['n']/60 for r in g),'per',sum(r['killsPerAdultDay']*r['n'] for r in g)/n,'pounce',sum(r['pouncesPerAdultDay']*r['n'] for r in g)/n,{k:round(v/n*100,1) for k,v in sorted(t.items(),key=lambda x:-x[1])})
