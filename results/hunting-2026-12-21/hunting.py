# usage: python3 hunting.py before.jsonl after.jsonl ...
# pounce success = kills / (kills + escapes); mammals killed per adult cat per year; mice per adult-day
import json,sys
for f in sys.argv[1:]:
    r=[json.loads(l) for l in open(f)]
    y=[d['years'][-1] for d in r]
    k=sum(sum(x['kills'].values()) for x in y); dd=sum(x['dodges'] for x in y)
    m=[(x['kills']['mouse']+x['kills']['rat'])/(x['adT']/600)*365 for x in y]
    mpd=[x['kills']['mouse']/(x['adT']/600) for x in y]
    print(f, len(r), 'success %.3f'%(k/(k+dd)), 'mammals/yr %.0f'%(sum(m)/len(m)), 'mice/adult-day %.2f'%(sum(mpd)/len(mpd)))
