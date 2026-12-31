import re
def rd(f): return open(f'/tmp/ex/{f}.html').read()
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
def opp(s,coin='0.5'):
    s=sub(s,"cat.age >= WEAN_A * 1.5 && !nursing && !cat.nestPos && SR() < 0.5) {",f"cat.age >= WEAN_A * 1.5 && !nursing && !cat.nestPos && (S.exWhy=S.exWhy||{{}},S.exWhy.opp=(S.exWhy.opp||0)+1, SR() < {coin})) {{")
    m=re.search(r'function choose\(cat, \w+\) \{',s).group(0)
    return sub(s,m,m+" if(cat.E>=15&&cat.E<50){S.exWhy=S.exWhy||{};S.exWhy.hungryChoices=(S.exWhy.hungryChoices||0)+1;}")
w=lambda n,s: open(f'/tmp/ex/{n}.html','w').write(s)
w('2A600',opp(rd('A600'))); w('2B1200',opp(rd('B1200'))); w('2C1200',opp(rd('C1200_fullhunt')))
c=opp(rd('C1200_fullhunt'))
i=c.index('function chooseWhenDue'); j=c.index('\n  }\n',c.index('choose(c, isNight)',i))
blk=c[i:j]; print(blk.count('c.dec = 15'))
w('3C1200_dec30',c[:i]+blk.replace('c.dec = 15','c.dec = 30')+c[j:])
