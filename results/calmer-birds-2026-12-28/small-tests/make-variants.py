# usage: make-variants.py <page now> <out folder>. Each variant changes one thing.
import sys
src,out=sys.argv[1:];page=open(src).read()
V={
 'two-bowls':("return Math.max(P.st, carer && carer.bowls || 0);","return P.st;"),
 'scare-half':("if (fast ? d2 > 256 && d2 < 3600 : d2 < 256 && SR() < 0.08) {","if (fast ? d2 > 256 && d2 < 900 : d2 < 256 && SR() < 0.08) {"),
 'birds-double':("let count2 = 0.08 * tileCount * (1 - wetNow())","let count2 = 0.16 * tileCount * (1 - wetNow())"),
 'fed-hunt-more':("var FED_HUNTING = 0.1;","var FED_HUNTING = 0.3;"),
}
for name,(a,b) in V.items():
    assert page.count(a)==1,(name,page.count(a))
    open(f'{out}/{name}.html','w').write(page.replace(a,b))
# combinations and a new idea
food_old="} else [x, y] = fieldSpot(tileIndex);\n            if ("
food_new="""} else [x, y] = fieldSpot(tileIndex);
            if (SR() < 0.5) {
              const spots = S.act.concat(S.dumps).filter((spot) => spot.stock > 5);
              if (spots.length) {
                const spot = spots[Math.floor(rnd(0, spots.length))], angle = rnd(0, 6.28), off = rnd(20, 60);
                x = clamp(spot.x + Math.cos(angle) * off, 5, W - 5);
                y = clamp(spot.y + Math.sin(angle) * off, 5, H - 5);
              }
            }
            if ("""
def make(name,changes):
    p=page
    for a,b in changes:
        assert p.count(a)==1,(name,p.count(a))
        p=p.replace(a,b)
    open(f'{out}/{name}.html','w').write(p)
make('birds-at-food',[(food_old,food_new)])
make('hunt-more-and-double',[V['fed-hunt-more'],V['birds-double']])
make('scare-half-and-double',[V['scare-half'],V['birds-double']])
make('scare-and-flight-half-double',[V['scare-half'],V['birds-double'],('var BIRD_FLIGHT = 170;','var BIRD_FLIGHT = 85;')])
