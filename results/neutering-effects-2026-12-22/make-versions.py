"""Makes test copies of the page with single effects of neutering turned off.

    python3 make-versions.py <page at commit 6c9dea9> <output folder>

Each edit must match exactly once, or the script stops. "fighting" also needs
--keep-rank in tools/steady-neutering.mjs, which does the neutering.
"""
import sys

page, out = sys.argv[1], sys.argv[2]
EDITS = {
    'energy': [('(c.neut ? 0.8 : 1)', '1')],
    'leaving': [
        # leaves home as a young male (no effect in Old city)
        ('SR() < (c.neut || LY[tileOf(c.x, c.y)].kind === "city" ? 0.2 : 0.6)',
         'SR() < (LY[tileOf(c.x, c.y)].kind === "city" ? 0.2 : 0.6)'),
        # pushed out with nowhere to go
        ('c.age < 2 * ADULT && !c.neut && (!c.fem && SR()', 'c.age < 2 * ADULT && (!c.fem && SR()'),
        # hungry too long with empty bowls
        ('(c.neut ? 0.5 : 1)', '1'),
        # starving
        ('c.bc < 0.6 && c.age >= ADULT && !c.hero && !c.leaving && !c.neut &&',
         'c.bc < 0.6 && c.age >= ADULT && !c.hero && !c.leaving &&'),
    ],
    'fighting': [('cat.tr.esc * (cat.neut ? 0.6 : 1)', 'cat.tr.esc')],
}
EDITS['all'] = EDITS['energy'] + EDITS['leaving'] + EDITS['fighting']
source = open(page).read()
for name, edits in EDITS.items():
    text = source
    for old, new in edits:
        if text.count(old) != 1:
            sys.exit(f'{name}: found {text.count(old)} times, expected once: {old}')
        text = text.replace(old, new)
    open(f'{out}/{name}-off.html', 'w').write(text)
    print(name, len(edits), 'edits')
