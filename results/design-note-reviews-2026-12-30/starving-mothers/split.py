"""split.py <gz> <outdir>: one jsonl per variant+settings"""
import sys,json,gzip,collections as C
d=C.defaultdict(list)
for l in gzip.open(sys.argv[1],'rt'):
    r=json.loads(l);d[(r['variant']+'_'+'_'.join(f'{a}{b}' for a,b in r['set'].items())).replace(' ','').replace('=','')].append(l)
for k,v in d.items(): open(f'{sys.argv[2]}/{k}.jsonl','w').writelines(v)
