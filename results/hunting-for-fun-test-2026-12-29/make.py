# usage: python3 make.py <colony.html>   writes the test copies
import sys
base=open(sys.argv[1]).read()
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
s0=sub(base,"        S.kills[kind]++;","""        S.kills[kind]++;
        { const f = c.fun && c.fun.p === prey, k2 = prey.bird ? "Bird" : "Mam"; if (f) S["fun" + k2] = (S["fun" + k2] || 0) + 1; else if (c.E >= 35) S["fed" + k2] = (S["fed" + k2] || 0) + 1; else S["hungry" + k2] = (S["hungry" + k2] || 0) + 1; }""")
def urge(s,days):
    # at most one playful hunt about every `days` days: a fed adult goes for the nearest prey it notices, whatever its hunger
    return sub(s,"    if (cat.E > 40 && cat.bc > 0.85 && cat.sp < 0.92 && wetness < 0.2 &&","""    if (cat.fun && cat.tgt && cat.tgt.k === "prey" && cat.tgt.p === cat.fun.p && !cat.fun.p.gone && S.tick < cat.fun.until) return;
    if (cat.age >= ADULT && cat.E >= 35 && cat.bc > 0.85 && cat.sp < 0.92 && wetness < 0.5 && !cat.nestPos && cat.wound < 0.3 && S.tick >= (cat.funT || 0)) {
      let q = null, bd = 1e9;
      const see = sightRange(cat, night2), hear = hearingRange(cat);
      near(preyGrid, cat.x, cat.y, 200, (p, d2) => {
        const d = Math.sqrt(d2);
        if (d >= bd || p === cat.ign || p.hid || p.gone || p.grown || p.big || inRoad(p.x, p.y)) return;
        if (d > (p.bird ? night2 ? hear : see : p.run ? Math.max(see, hear * 1.5) : stillPreyRange(cat, night2, p))) return;
        if (crossesRoad(cat.x, cat.y, p.x, p.y) || crossesWater(cat.x, cat.y, p.x, p.y)) return;
        bd = d; q = p;
      });
      if (q) {
        S.funTries = (S.funTries || 0) + 1;
        cat.fun = { p: q, until: S.tick + 300 };
        cat.funT = S.tick + rnd(0.5, 1.5) * %s * DAY;
        cat.tgt = { k: "prey", p: q, x: q.x, y: q.y };
        return;
      }
    }
    if (cat.E > 40 && cat.bc > 0.85 && cat.sp < 0.92 && wetness < 0.2 &&"""%days)
fed=lambda s,v:sub(s,"var FED_HUNTING = 0.1;","var FED_HUNTING = %s;"%v)
P=[0.25,1,0.6,0.45,0.2,0.15];C=[0.35,0.08,0.3,0.5,0.6,0.95]
MEAN=sum((0.5+p)*(1.25-c) for p,c in zip(P,C))/6
def person(s):
    # the wait between urges is divided by the cat's own drive: (0.5 + play) * (1.25 - caution), average 1 over the types
    s=sub(s,"cat.funT = S.tick + rnd(0.5, 1.5) * 1 * DAY;","const drive = (0.5 + cat.tr.play) * (1.25 - cat.tr.cau) / %.4f; cat.funT = S.tick + rnd(0.5, 1.5) * DAY / drive; (S.funByType || (S.funByType = [0,0,0,0,0,0]))[cat.t]++;"%MEAN)
    s=sub(s,'if (f) S["fun" + k2]','if (f) (S.funKillsByType || (S.funKillsByType = [0,0,0,0,0,0]))[c.t]++; if (f) S["fun" + k2]')
    return s
w=lambda n,s:open(n+'.html','w').write(s)
w('base',s0);w('fed02',fed(s0,0.2));w('urge1',urge(s0,1));w('urge1low',fed(urge(s0,1),0.03))

w('rec',person(fed(urge(s0,1),0.03)))
