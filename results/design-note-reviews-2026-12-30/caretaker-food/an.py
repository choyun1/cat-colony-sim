import json
from statistics import mean as m
A=[json.loads(l) for l in open('scratch/after.jsonl')]
B=[json.loads(l) for l in open('scratch/before.jsonl')]
print('AFTER: seen & scale by cats present (rounds>7)')
for lo,hi in((0,45),(45,55),(55,65),(65,80),(80,300)):
    s=[x for x in A if x['rounds']>7 and lo<=x['n']<hi]
    if s: print(lo,hi,len(s),'present %.1f seen %.1f scale %.2f'%(m(x['n'] for x in s),m(x['seen'] for x in s),m(x['scale'] for x in s)))
for q in range(4):
    s=[x for x in A if x['rounds']>7 and x['seas']==q and 50<=x['n']<75]
    if s: print('season',q,len(s),'present %.1f seen %.1f scale %.2f'%(m(x['n'] for x in s),m(x['seen'] for x in s),m(x['scale'] for x in s)))
print('BEFORE: by size and season')
for lo,hi in((0,45),(45,60),(60,80),(80,300)):
  for q in (None,0,1,2,3):
    s=[x for x in B if lo<=x['n']<hi and (q is None or x['seas']==q)]
    fed=[x for x in s if x['before'] is not None]
    if len(s)>3 and fed: print(lo,hi,'all' if q is None else q,len(s),'put %.0f fed share %.2f left %.0f'%(m(x['add'] for x in s),len(fed)/len(s),m(x['before'] for x in fed)))
