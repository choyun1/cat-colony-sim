# is a new batch identical to a saved one? compares every field but timing and added samples
import json,sys
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
A,B=rd(sys.argv[1]),rd(sys.argv[2]);bad=0
for k in B:
    for f in ('summary','years','seas','minC','maxC','extinct','levels'):
        if A[k].get(f)!=B[k].get(f): bad+=1;print('differs',k,f)
print(len(B),'maps compared,',bad,'differences')
