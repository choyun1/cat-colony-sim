import re,sys
def sub(s,a,b,n=1):
    assert s.count(a)==n,(a[:60],s.count(a)); return s.replace(a,b)
src={'600':'/tmp/w-deff800/sim/colony.html','1200':'/tmp/w-b751270/sim/colony.html','now':'/home/user/cat-colony-sim/sim/colony.html'}
def instr(s,fed):
    # 1. new trip: count by reason, energy, and whether prey would have won at full hunger
    s=sub(s,"S.explores = (S.explores || 0) + 1;","""S.explores = (S.explores || 0) + 1;
      { const w = cat.hyd < 0.4 ? 'thirst' : cat.E < 35 ? 'E15to35' : 'E35to50';
        S.exWhy = S.exWhy || {}; S.exWhy[w] = (S.exWhy[w]||0)+1;
        if (w !== 'thirst' && window.__alt === S.tick + ':' + cat.id) S.exWhy['prey_'+w] = (S.exWhy['prey_'+w]||0)+1; }""")
    dc='walkCost' if re.search(r'const gross[\s\S]{0,1500}walkCost = ',s) else 'dc'
    a=f"if (gross + keep - {dc} <= bestValue) return;"
    if fed:
        s=sub(s,a,f"""if (cat.E >= 15 && cat.E < 50) {{ const g0 = gross / hungerToHunt;
        const v0 = p.bird ? (night2 ? hearing : sight) : p.run ? reach : stillPreyRange(cat, night2, p);
        if (d <= v0 && g0 + keep - {dc} > 0.4) {{ let r0 = 0; near(catGrid, p.x, p.y, 60, (o) => {{ if (o !== cat && o.tgt && o.tgt.p === p) r0++; }});
          if (g0 / (1 + r0 * 1.5) + keep - {dc} - hazard(p.x, p.y) > 0.4) window.__alt = S.tick + ':' + cat.id; }} }}
        {a}""")
        m=re.search(r'function choose\(cat, (\w+)\)',s).group(1); s=s.replace('night2',m)
    return s
def fedset(s,v): 
    s2,n=re.subn(r'FED_HUNTING = 0\.\d+',f'FED_HUNTING = {v}',s); assert n==1; return s2
out={}
A,B,N=[open(src[k]).read() for k in('600','1200','now')]
out['A600']=instr(A,0)
out['B1200']=instr(B,1)
out['C1200_fullhunt']=instr(fedset(B,1),1)
h='hungerToHunt = 1 - (1 - 0.1) * clamp((cat.E - 10) / 25, 0, 1), '
D=sub(A,"basePounce = clamp(1 - P.dodge, 0.03, 0.97),","basePounce = clamp(1 - P.dodge, 0.03, 0.97), "+h)
D=sub(D,"(1 + 0.3 * desperation(cat)) * catchOdds","(1 + 0.3 * desperation(cat)) * hungerToHunt * catchOdds")
out['D600_fedless']=instr(D,1)
out['Nnow']=instr(N,1)
out['Onow_fullhunt']=instr(fedset(N,1),1)
out['Braw']=B
# with this change built into the page at src['now']:
if 'isExploring' in N: out={'5final':instr(N,1)}
for k,v in out.items(): open(f'/tmp/ex/{k}.html','w').write(v)
