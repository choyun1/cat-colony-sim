import json,statistics as s
exec(open('scratch/ext.py').read().split('D={')[0])
d=L(F['before'])
g=[r for r in d.values() if r['land']!='Old city']
print('ticks',g[0]['years'][5]['tick'])
days=g[0]['years'][5]['tick']/600
print('mDied/day',s.mean(r['years'][5]['mDied'] for r in g)/days,'mouse kills/day',s.mean(r['years'][5]['kills']['mouse'] for r in g)/days,'eaten',s.mean(r['years'][5]['eaten'] for r in g)/days)
for f in('final','merged'):
  x=L(F[f]);print(f,'survivors, rural, cats at end',sorted(r['summary']['Cats at the end'] for r in x.values() if r['land']!='Old city' and r['extinct'] is None))
