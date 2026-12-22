import re,sys
R='/tmp/ld/src/sim/'
fs={}
def g(f): 
    if f not in fs: fs[f]=open(R+f).read()
    return fs[f]
def ed(f,*prs):
    s=g(f)
    for t in prs:
        a,b=t[0],t[1];n=t[2] if len(t)>2 else 1
        assert s.count(a)==n,(f,a,s.count(a)); s=s.replace(a,b)
    fs[f]=s
ed('constants.js',('DAY = 600','DAY = 1200'))
s=g('step.js')
# raw checks every so many ticks -> twice as many
s,n=re.subn(r'% (\d+) === (\d+)',lambda m:f'% {2*int(m[1])} === {2*int(m[2])}',s);print('checks',n)
s=s.replace('% 5\n        ? coyote._wg','% 10\n        ? coyote._wg')
s,n=re.subn(r'Math\.min\((speed|move\.speed), ',r'Math.min(\1 / 2, ',s);print('steps',n)
fs['step.js']=s
ed('step.js',
('Math.min(0.3, dist)','Math.min(0.15, dist)',2),('car.dir * 22 *','car.dir * 11 *'),
('dist / 22 < crossTime * /** @type {number} */ (c.margin) + 2','dist / 11 < 2 * crossTime * /** @type {number} */ (c.margin) + 4'),
('  if (inRoad(c.x, c.y))\n    for (const car','  if (inRoad(c.x, c.y) && (S.tick & 1) === 0)\n    for (const car'),
('S.tick - c.nm > 60','S.tick - c.nm > 120'),
('walker.dir * 1.5','walker.dir * 0.75'),('walker.left -= 1.5','walker.left -= 0.75'),('walker.wait = 45','walker.wait = 90'),
('ADOPTER_SPARE) / 2) * ADOPTER_WALK','ADOPTER_SPARE) / 4) * ADOPTER_WALK'),('person.y - person.sy) / ADOPTER_WALK','person.y - person.sy) / ADOPTER_WALK * 2'),
('person.age > 2400','person.age > 4800'),('person.wait = person.pat','person.wait = 2 * person.pat'),('person.bt > 80','person.bt > 160'),
('Math.min(0.3, body.food)','Math.min(0.15, body.food)'),('Math.min(species.eat, ','Math.min(species.eat / 2, ',2),('Math.min(0.25, body.food)','Math.min(0.125, body.food)'),
('d2 < 256 && SR() < 0.08)','d2 < 256 && SR() < 0.04)'),('prey.stam -= 1.5','prey.stam -= 0.75'),('prey.stam + 0.25','prey.stam + 0.125'),('SR() < 0.9 + 0.1 * prey.fear','SR() < 0.95 + 0.05 * prey.fear'),
('animal.ct > 160','animal.ct > 320'),('animal.rest = 120','animal.rest = 240'),('rnd(60, 200)','rnd(120, 400)'),('rnd(60, 240)','rnd(120, 480)'),
('rnd(40, 90)','rnd(80, 180)',2),('rnd(20, 40) : rnd(30, 70)','rnd(40, 80) : rnd(60, 140)'),
('other.para - 0.009','other.para - 0.0045'),('other.wc - 0.006','other.wc - 0.003'),('bump(c, other, 0.0012)','bump(c, other, 0.0006)'),('c.para - 0.006','c.para - 0.003'),('c.wc - 0.01)','c.wc - 0.005)'),
('c.nurseT = 60','c.nurseT = 120'),('0.22 * milkShare','0.11 * milkShare'),('kitten.para - 0.006','kitten.para - 0.003'),
('c.perchT = 150','c.perchT = 300'),('(c.tgt.t) > 80','(c.tgt.t) > 160'),('(c.tgt.bt) > 150','(c.tgt.bt) > 300',2),('c.tgt.ft || 0) > 45','c.tgt.ft || 0) > 90'),('diverted ? 60','diverted ? 120'),
('++c.carryT > 400','++c.carryT > 800'),('c.E -= 0.02;','c.E -= 0.01;'),('c.sp + 0.0006','c.sp + 0.0003'),('c.sk += 0.0015','c.sk += 0.00075'),
('c.dec = 15','c.dec = 30',2),('c.tgt ? 15 : 0','c.tgt ? 30 : 0'),('c.dec = 20','c.dec = 40'),('c.ateT === 12','c.ateT === 24'),('< 600);','< 1200);'),('>= 600 ||','>= 1200 ||'),('|| 0) + 1) < 500','|| 0) + 1) < 1000'),('(c.drinkT) >= 500','(c.drinkT) >= 1000'),
('bowl.stock > 40 ? 2 : bowl.stock > 20 ? 4 : 6','bowl.stock > 40 ? 4 : bowl.stock > 20 ? 8 : 12'),('.raid < 12','.raid < 24'),
('++c.chase > 80','++c.chase > 160'),('c.chase += 25','c.chase += 50'),('0.35 ? 12 : -1','0.35 ? 24 : -1'),('++c.wait > 240','++c.wait > 480'),
('c.tgt.x, c.tgt.y, 400)','c.tgt.x, c.tgt.y, 800)'),('      300,\n','      600,\n'),('goalX, goalY, 300)','goalX, goalY, 600)'),('goalX, goalY, 200)','goalX, goalY, 400)'))
s=g('decisions.js').replace('* TICK_SCALE','* 1').replace('  TICK_SCALE,\n','')
fs['decisions.js']=s
ed('decisions.js',('rnd(80, 220)','rnd(160, 440)'),('bowl.mealT > 15','bowl.mealT > 30'),('< 240 &&','< 480 &&'),('|| -1e9) < 120)','|| -1e9) < 240)'),('% DAY < 15','% DAY < 30'),('.raid < 12','.raid < 24'),('best.pl = n;','best.pl = 2 * n;'),('Math.round(n * 0.6)','Math.round(n * 1.2)'))
ed('knowledge.js',('(current.t0) < 400','(current.t0) < 800'),('cached.t < 120','cached.t < 240'))
ed('disease-and-life-cycle.js',('tom.dec = 60','tom.dec = 120'))
ed('rats.js',('RAT_WARY = 30','RAT_WARY = 60'),('% 3 ===','% 6 ==='),('(rat.hx - rat.x) * 0.05','(rat.hx - rat.x) * 0.025'),('(rat.hy - rat.y) * 0.05','(rat.hy - rat.y) * 0.025'),('Math.min(speed, ','Math.min(speed / 2, ',2))
ed('rabbits.js',('% 2 === 0','% 4 === 0'),('rabbit.stam -= 1.5','rabbit.stam -= 0.75'),('rabbit.stam + 0.25','rabbit.stam + 0.125'),('Math.min(speed, ','Math.min(speed / 2, ',2),('SR() < 0.95)','SR() < 0.975)'))
ed('movement.js',('avL = 250','avL = 500'),('avL || 250','avL || 500',2),('avT = 60','avT = 120'))
for f,s in fs.items(): open(R+f,'w').write(s)
