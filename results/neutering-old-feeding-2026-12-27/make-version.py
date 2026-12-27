"""Makes a test copy of the page in which caretakers always put out a normal
fill, as before PR 100, instead of feeding by colony size.

    git show 60f6c74:sim/colony.html > colony.html
    python3 make-version.py colony.html old-feeding.html
"""
import re
import sys

page = open(sys.argv[1], encoding='utf-8').read()
rule = re.compile(r'carer\.foodScale = carer\.rounds <= SEEN_ROUNDS \? 1 : Math\.min\(.*?\n    \);', re.S)
page, count = rule.subn('carer.foodScale = 1;', page)
assert count == 1, f'expected the feeding rule once, found it {count} times'
open(sys.argv[2], 'w', encoding='utf-8').write(page)
