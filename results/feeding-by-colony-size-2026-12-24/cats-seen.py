# usage: python3 cats-seen.py <out.json of cats-seen.mjs>
import json,sys
from statistics import mean
import math
r=[x for x in json.load(open(sys.argv[1])) if x['d']>=7]
def show(n,s):
    if s: print(f"{n:24s} days {len(s):5d} present {mean(x['n'] for x in s):6.1f} not nesting {mean(x['vis'] for x in s):6.1f} seen/round {mean(x['today'] for x in s if x['today'] is not None):5.1f} seen/week {mean(x['week'] for x in s):6.1f} ratio {sum(x['week'] for x in s)/sum(x['n'] for x in s):.2f}")
for l in ['Farmstead','Suburban edge','Industrial lot','Old city']:show(l,[x for x in r if x['land']==l])
for a,b in [(0,40),(40,55),(55,65),(65,80),(80,110),(110,400)]:show(f'{a}-{b}',[x for x in r if a<=x['n']<b])
for q in range(4):show('season %d'%q,[x for x in r if x['d']//10%4==q])
