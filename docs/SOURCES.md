# Sources of the simulator's rates

In short: this page lists the simulator's behavioral rates, what each one
does, and where its value comes from. A rate with a source names the
paper, says what the paper found, and says how that number became the
code's value. A rate without one is marked **uncited: tuning guess**.
No citation here is invented: each source was found by a search and read,
at least its abstract or the passage quoted, before it was listed. This
page only documents. When a source disagrees with the code, the gap is
listed under "Differences to decide", and the rate stays as it is until
Cho decides, since changing a rate changes behavior and needs its own
32-map test (design note `docs/design/refactor-and-pages.md`,
decision 9).

## Terms

- **tick**: one simulation step. `DAY` = 600 ticks.
- **YEAR**: the simulated year, 4 seasons x `P.slen` days (40 days at the
  default season length of 10 days, so 24,000 ticks). A simulated day is a
  real day of behavior, but the year is compressed, so ages, pregnancy and
  survival times are set as shares of `YEAR`. A source's "2.4 years" is
  compared with the code's "2.4 YEAR".
- **per tick** chances: a chance p per tick is about 600 p per day while it
  is small.
- **Status**: *cited* (a source gives the number or a range it falls in),
  *direction cited* (a source supports the effect but gives no number we
  can use; the size is a guess), *uncited: tuning guess*.

## Areas

The rates are audited one area at a time. Map drawing, colors and
geometry (`sim/map/`, `sim/season-looks.js`) are not rates and are left
out.

| Area | Files | State |
|---|---|---|
| 1. Disease: cat flu, FeLV, FIV, wounds | `sim/disease-and-life-cycle.js`, `sim/step.js`, `sim/cats.js` | done (this page) |
| 2. Life cycle and breeding | `sim/disease-and-life-cycle.js`, `sim/step.js`, `sim/toms-and-queens.js` | not yet |
| 3. Food, hunting and body condition | `sim/genetics.js`, `sim/step.js`, `sim/decisions.js` | not yet |
| 4. Deaths from cars, predators, weather | `sim/step.js`, `sim/wildlife.js`, `sim/weather.js` | not yet |
| 5. People: caretakers, neighbors, TNR, adoption | `sim/people.js`, `sim/trust.js`, `sim/caretaker-lives.js`, `sim/step.js` | not yet |
| 6. Behavior: senses, fights, movement, rats | `sim/cats.js`, `sim/contests.js`, `sim/movement.js`, `sim/rats.js` | not yet |

## Sources already cited before this audit

These were in the code before the audit. None of them sets a rate in the
simulation: the first group is what the reality-check panel compares a run
with (`ui/charts-and-panels.js`, `realityRows`), the second explains the
rat behavior (`sim/rats.js`).

- Reality-check panel: Nutter et al. 2004 (kitten survival), Miller et al.
  2014 (litters per year, litter size), Warner 1985 (adult life span),
  Burling et al. 2017 (FeLV and FIV prevalence), Loss et al. 2013 (prey
  killed per cat), Foley et al. 2005 and Andersen et al. 2004 (share
  neutered for a colony to shrink). Not re-read in this audit.
- Rats: Parsons et al. 2018, Blanchard, Mast & Blanchard 1975, Dielenberg &
  McGregor 2001 (`RAT_WARY` and `RAT_SMELL` themselves are marked tuning
  guesses; NOTES.md, 2026-12-20).
- `docs/HANDOFF.md` section 8: Bradshaw 2012 ch. 8 and Devillard et al.
  2003 (dispersal), used for behavior in v74.

## Area 1: disease

### Sources read

- **[AAFP 2020]** Little S, Levy J, Hartmann K, et al. 2020 AAFP Feline
  Retrovirus Testing and Management Guidelines. *J Feline Med Surg*
  22(1):5–30. https://pmc.ncbi.nlm.nih.gov/articles/PMC11135720/ . Read:
  the FeLV and FIV pathogenesis, transmission and prognosis sections.
  Findings used: kittens have the highest risk of FeLV infection and
  resistance rises with age; FeLV spreads through nursing, mutual
  grooming and shared food, water and litter boxes, and from queens to
  kittens in utero or in milk; median survival after diagnosis 2.4 years
  for progressively FeLV-infected cats (more than 800 cats, Levy et al.
  2006 conference abstract, its ref. 122) and 312 days mean in a German
  subset (Gleich et al. 2009); all progressively infected cats in a
  26-cat household died within 5 years (Addie et al. 2000); FIV spreads
  mainly through bite wounds; intact males and outdoor access are risk
  factors; FIV-positive cats' median survival after the first test was
  4.9 years against 6.0 for negative controls (ref. 122), and 3.9 years,
  not significantly different from uninfected cats, in western Canada
  (Ravi et al. 2010).
- **[Lee 2002]** Lee IT, Levy JK, Gorman SP, Crawford PC, Slater MR.
  Prevalence of feline leukemia virus infection and serum antibodies
  against feline immunodeficiency virus in unowned free-roaming cats.
  *JAVMA* 220:620–622. Read: abstract. 1,876 unowned free-roaming cats
  in Raleigh, NC and Gainesville, FL: FeLV 4.3%, FIV 3.5%.
- **[Burling 2017]** Burling AN, Levy JK, Scott HM, et al. Seroprevalences
  of feline leukemia virus and feline immunodeficiency virus infection in
  cats in the United States and Canada and risk factors for
  seropositivity. *JAVMA* 251(2):187–194. Read: abstract. 62,301 cats:
  FeLV 3.1%, FIV 3.6%; adult age, outdoor access, illness and being an
  intact male raise the odds for both.
- **[Thiry 2009]** Thiry E, Addie D, Belák S, et al. Feline herpesvirus
  infection. ABCD guidelines on prevention and management. *J Feline Med
  Surg* 11(7):547–555. Read: abstract. Acute rhinitis and conjunctivitis
  with fever and loss of appetite; sick cats shed virus for up to 3
  weeks; most become lifelong latent carriers; spread needs direct
  contact with a shedding cat.

### Rates

| Rate | Code | Value | What it does | Status and source |
|---|---|---|---|---|
| FeLV at the start | `newCat` (`sim/cats.js`) | 3% of founders | share of starting cats already FeLV-positive | cited: Lee 2002 4.3% of free-roaming cats, Burling 2017 3.1% of all cats tested. The code is a little below the free-roaming figure. |
| FIV at the start | `newCat` | 6% of toms, 1% of queens (about 3.5% overall) | share of starting cats already FIV-positive | cited: Lee 2002 3.5% overall; more in males (Burling 2017, AAFP 2020). The 6:1 split is a tuning guess. |
| FeLV takes hold, by age | `infectFeLV` | 70% before weaning, 40% before adulthood, 15% adults; otherwise the cat becomes immune | chance that an exposure leads to lasting infection | direction cited: kittens most at risk, resistance rises with age (AAFP 2020). The three values are a tuning guess. |
| FeLV survival | `infectFeLV` | 75% of kittens infected before weaning die in 0.04 to 0.3 YEAR; older kittens 0.5 to 2.5 YEAR; adults 1 to 3 YEAR; founders 1 to 3 YEAR after infection | when an infected cat dies of FeLV | cited for adults: median 2.4 years after diagnosis, all dead within 5 years in one household (AAFP 2020). The code's adult range (mean 2 YEAR from infection) is a little short, since diagnosis comes after infection. Kitten values: tuning guess. |
| FeLV spread by contact | `contact` | 1.2% per check with a groomer or nursing kitten, 0.6% sleeping together, 0.12% nearby, 0.05% sharing a bowl (checked every 20 ticks) | close contact between an infected and an uninfected cat | direction cited: grooming, nursing and shared dishes (AAFP 2020). Values: tuning guess. |
| FeLV from fights | `bite` | 15% winner to loser, 5% loser to winner per fight bite | | direction cited: bite wounds are a route (AAFP 2020). Values: tuning guess. |
| FeLV queen and litter | `step` (births) | 40% of an infected queen's litters lost; 80% of kittens born to her infected | | direction cited: in utero and milk transmission (AAFP 2020). Values: tuning guess. |
| FIV from fights | `bite` | 12% winner to loser, 3% loser to winner per fight bite | the only way FIV spreads in the code | cited for the route: bites are the main route, sexual spread unusual (AAFP 2020). Values: tuning guess. |
| Immune weakening | `immunityFactor` | x3 for FeLV after 0.3 YEAR; x1.2 for FIV after 3 YEAR | multiplies cat flu, illness and abscess death chances | FeLV: direction cited (FeLV-associated disease, AAFP 2020); size a tuning guess. FIV: cited, 6.0 / 4.9 years median survival, negative against positive cats (AAFP 2020); was x2, changed 2026-12-21 (difference 2 below). |
| Cat flu length | `infectURI` | 7 to 21 days (mean 14) | how long a cat is ill | cited: sick cats shed for up to 3 weeks (Thiry 2009). Was 500 to 1,200 ticks (0.8 to 2 days); changed 2026-12-21 (difference 1 below). The 7-day low end is a tuning guess. |
| Cat flu immunity | `step` | 0.25 YEAR (10 days at default) after recovery | | uncited: tuning guess. (Thiry 2009: most cats stay latent carriers, so immunity is partial.) |
| Cat flu spread | `contact` | 8% x CAT_FLU_RATE_SCALE (0.101) x closeness per check, x2 for kittens, x0.4 if vaccinated, x0.6 at normal body condition rising to x1.4 when very thin, x immune weakening | | direction cited: direct contact with a shedding cat (Thiry 2009). Values: tuning guess. |
| Cat flu energy cost | `step` | 0.015 x CAT_FLU_RATE_SCALE (0.101) energy per tick, about 13 energy per illness as before | | uncited: tuning guess. |
| Cat flu death | `step` | 7e-4 per tick for kittens, 2e-5 for adults, both x CAT_FLU_RATE_SCALE (0.101) so the chance per illness is unchanged, raised by wet weather, parasites, thinness, age and immune weakening | | uncited: tuning guess. |
| Other illness death | `step` | kittens 1.5e-5 + 2e-4 x e^(-age / 0.04 YEAR) per tick, adults 2.5e-6 | background deaths from illness | uncited: tuning guess. Area 2 will compare kitten deaths with Nutter et al. 2004. |
| Parasite load | `step`, `cats.js` | rises 1 per 2.5 days, groomed down 0.006 to 0.009 a session; founders 0.2 to 0.6 | multiplies illness and abscess chances by 0.5 + load | uncited: tuning guess. |
| Wound healing | `step` | 0.0012 a tick (0.0004 with an abscess), x1.5 when groomed | | uncited: tuning guess. |
| Abscess | `step` | 0.0004 x wound x (0.5 + parasites) x (2 - body condition) per tick; death 2.3e-5 a tick while it lasts | | uncited: tuning guess. |

### Differences to decide

These are gaps between a source and the code, with what Cho decided
(2026-12-21: follow the recommendations).

1. **Cat flu is short.** *Changed 2026-12-21 (Cho): it lasts 7 to 21
   days, and the per-tick spread, death and energy-drain values are scaled
   by 850 / 8,400 so that one illness costs the same as before. See
   `notes/NOTES.md`, 2026-12-21.* The code's cat flu lasts 0.8 to 2 days. Thiry
   2009 says sick cats shed herpesvirus for up to 3 weeks. A simulated day
   is a real day of behavior, so an illness of real length would last
   days to weeks, not hours. Lengthening it would raise how many cats are ill at once and how
   far it spreads; the spread and death rates would need retuning with it.
2. **FIV shortens life in the code more than in the sources.** After
   3 YEAR, FIV doubles a cat's chance of dying of cat flu, illness and
   abscesses. AAFP 2020 reports FIV-positive cats' survival close to that
   of uninfected cats (4.9 against 6.0 years median in one large group; no
   significant difference in two others).
   *Changed 2026-12-21:* the factor is now 1.2 (6.0 / 4.9). See
   `notes/NOTES.md`, 2026-12-21.
3. **FeLV at the start is a little low** (3% against 4.3% in free-roaming
   cats, Lee 2002). The reality-check panel quotes higher feral figures
   from Burling 2017 (5.6% FeLV, 11.6% FIV); those were not re-read here.
   *Kept at 3% (Cho, 2026-12-21):* the gap is small and well inside the
   spread between surveys (3.1% to 4.3%).

### Not yet checked

- Burling 2017's feral subset (needs the full paper).
- A primary source for cat flu's course in free-roaming cats, and for
  cat flu mortality in kittens.
- Per-bite FIV and FeLV transmission chances (no source with a number
  found yet).
