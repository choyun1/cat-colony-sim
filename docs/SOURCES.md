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
  compared with the code's "2.4 YEAR", and a source's "3 weeks" with
  3/52 YEAR (about 1,400 ticks at default), not with 3 x `DAY`. Only
  daily rhythms (sleep, meals, day and night) are set in `DAY`.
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
| 2. Life cycle and breeding | `sim/disease-and-life-cycle.js`, `sim/step.js`, `sim/toms-and-queens.js` | done (this page) |
| 3. Food, hunting and body condition | `sim/genetics.js`, `sim/step.js`, `sim/decisions.js` | done (this page) |
| 4. Deaths from cars, predators, weather | `sim/step.js`, `sim/wildlife.js`, `sim/weather.js` | done (this page) |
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
| Cat flu length | `infectURI` | 500 to 1,200 ticks at the default year of 24,000 ticks, scaled with YEAR: 1.1 to 2.6 weeks of the sim's year | how long a cat is ill | cited: sick cats shed for up to 3 weeks (Thiry 2009). |
| Cat flu immunity | `step` | 0.25 YEAR (10 days at default) after recovery | | uncited: tuning guess. (Thiry 2009: most cats stay latent carriers, so immunity is partial.) |
| Cat flu spread | `contact` | 8% x catFluRateScale() x closeness per check, x2 for kittens, x0.4 if vaccinated, x0.6 at normal body condition rising to x1.4 when very thin, x immune weakening | | direction cited: direct contact with a shedding cat (Thiry 2009). Values: tuning guess. |
| Cat flu energy cost | `step` | 0.015 x catFluRateScale() energy per tick | | uncited: tuning guess. |
| Cat flu death | `step` | 7e-4 per tick for kittens, 2e-5 for adults, both x catFluRateScale(), raised by wet weather, parasites, thinness, age and immune weakening | | uncited: tuning guess. |
| Other illness death | `step` | kittens 1.5e-5 + 2e-4 x e^(-age / 0.04 YEAR) per tick, adults 2.5e-6 | background deaths from illness | uncited: tuning guess. Area 2 will compare kitten deaths with Nutter et al. 2004. |
| Parasite load | `step`, `cats.js` | rises 1 per 2.5 days, groomed down 0.006 to 0.009 a session; founders 0.2 to 0.6 | multiplies illness and abscess chances by 0.5 + load | uncited: tuning guess. |
| Wound healing | `step` | 0.0012 a tick (0.0004 with an abscess), x1.5 when groomed | | uncited: tuning guess. |
| Abscess | `step` | 0.0004 x wound x (0.5 + parasites) x (2 - body condition) per tick; death 2.3e-5 a tick while it lasts | | uncited: tuning guess. |

### Differences to decide

These are gaps between a source and the code, with what Cho decided
(2026-12-21: follow the recommendations).

1. **Cat flu is short (withdrawn 2026-12-21).** This compared the illness
   with real days of behavior. Durations should be compared on the sim's
   year, as ages are: a year is 24,000 ticks at the default season length,
   so a week is about 460 ticks and 500 to 1,200 ticks is 1.1 to 2.6 weeks,
   in line with Thiry 2009. Not a gap. Cat flu's length now scales with
   YEAR, so this holds at any season length (`notes/NOTES.md`, 2026-12-21).
   *Scale for later areas:* every duration is checked against YEAR (a week
   is YEAR / 52), not against DAY.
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

## Area 2: life cycle and breeding

All ages and lengths below are compared on the sim's year (see Terms): a
week is YEAR / 52, about 460 ticks at the default season length, and a
month is YEAR / 12, 2,000 ticks.

### Sources read

- **[Nutter 2004]** Nutter FB, Levine JF, Stoskopf MK. Reproductive
  capacity of free-roaming domestic cats and kitten survival rate.
  *JAVMA* 225(9):1399–1402. Read: abstract. 71 queens and 171 kittens in
  50 litters in managed colonies in North Carolina, plus 2,332 queens at a
  TNR clinic: 1.4 litters per queen per year on average, median 3 kittens
  per litter (range 1 to 6), 75% of kittens died or disappeared before
  6 months (trauma the most common cause), pregnancies all year with a
  peak from March to May.
- **[Little 2012]** Female Reproduction. In: Little SE (ed.), *The Cat:
  Clinical Medicine and Management*. Elsevier, 2012, ch. 40, pp.
  1195–1227. https://pmc.ncbi.nlm.nih.gov/articles/PMC7158189/ . Read:
  the puberty, estrous cycle, pregnancy and lactation passages. First
  estrus usually at 5 to 9 months (3.5 to 18); estrus 5.8 ± 3.3 days
  (2 to 19); interestrus 7 days on average (2 to 19) in an unbred queen;
  pregnancy 62 to 74 days, 65 to 67 on average; average litter 3.7 to
  4.6 kittens (mostly pedigreed cats); seasonally polyestrous long-day
  breeder, peak February to April in the northern hemisphere; nursing
  queens often have a lactational anestrus lasting up to 8 weeks after
  weaning, but can come into heat while still nursing; queens produce
  litters for 5 to 7 years after maturity.
- **[Ahola 2017]** Ahola MK, Vapalahti K, Lohi H. Early weaning increases
  aggression and stereotypic behaviour in cats. *Sci Rep* 7:10412.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC5583233/ . Read: the
  introduction. Feral cats wean their kittens at 4 to 8 weeks, and
  kittens usually stay with their mother for their first four months
  (citing Bradshaw, Casey & Brown 2012, *The Behaviour of the Domestic
  Cat*, not read here).
- **[O'Neill 2015]** O'Neill DG, Church DB, McGreevy PD, Thomson PC,
  Brodbelt DC. Longevity and mortality of cats attending primary care
  veterinary practices in England. *J Feline Med Surg* 17(2):125–133.
  Read: abstract. 4,009 owned cats that died: median longevity 14.0
  years (interquartile range 9 to 17, longest 26.7).

### Rates

| Rate | Code | Value | In weeks or months of the sim's year | Status and source |
|---|---|---|---|---|
| Nest age | `NEST_A` (`sim/disease-and-life-cycle.js`) | 0.075 YEAR | 3.9 weeks | cited: kittens start on solid food at about 4 weeks (Ahola 2017's 4 to 8 week weaning window). |
| Weaning age | `WEAN_A` | 0.16 YEAR | 8.3 weeks | cited: weaning at 4 to 8 weeks in feral cats (Ahola 2017). The code is at the late end. |
| Adulthood | `ADULT` | 0.45 YEAR | 5.4 months | cited: first estrus usually 5 to 9 months (Little 2012). The code is at the early end; toms and queens both become adults then. |
| Kittens stay with their mother | `step` (`c.mom` cleared at `ADULT`) | until 0.45 YEAR | 5.4 months | cited: about four months (Ahola 2017). A little long. |
| Heat length | `step` | 0.02 YEAR | 7.3 days | cited: 5.8 ± 3.3 days (Little 2012). |
| Pregnancy | `step` | 0.17 YEAR | 62 days | cited: 62 to 74 days, 65 to 67 on average (Little 2012). The code is at the short end. |
| Coming into heat | `step` | per tick: `breed`[season] x `BREED` (6.0, was 1.95) x fertility x (1 - 0.8 x crowding) / (`DAY` x `P.slen` / 10) | mean wait in New England spring at full fertility: about 2,100 ticks, 1 month (was 3.2 months at 1.95) | direction cited: long-day breeder, peak in spring (Little 2012, Nutter 2004). `BREED` set from litters per queen-year (difference 1). The seasonal values per climate (`CLIMS`, `sim/weather.js`) and the crowding term are tuning guesses. |
| No heat while nursing | `step` (`c.litter` kept until the youngest is weaned) | | 8.3 weeks after birth | direction cited: lactational anestrus is common (Little 2012), though a nursing queen can come into heat. |
| Rest after a heat with no tom | `step` (`c.cool`) | 400 ticks | 6.1 days | cited: interestrus about 7 days (Little 2012). |
| Pregnant without a tom seen | `step` | 50% of heats with no suitor | | uncited: tuning guess (stands for toms from outside the map). |
| Litter size | `step` | 2 + three coin flips (70%, 45%, 15%), x (0.7 + 0.3 x fertility), rounded, at least 1: mean 3.3 at full fertility | | cited: median 3, range 1 to 6 in free-roaming cats (Nutter 2004); the 32-map test gives 3.29 (results/fiv-illness-2026-12-21). The spread of values is a tuning guess. |
| Fertility and body condition | `fertility` | 0 at body condition 0.4, 1 at 0.9 and above | | uncited: tuning guess. |
| Litter lost to FeLV | `step`, `felvLitterLoss` | 40% of litters of FeLV-positive queens | | uncited: tuning guess (whether AAFP 2020 covers FeLV and reproduction was not checked). |
| Natural life span | `newCat` (`sim/cats.js`) | 9 to 15 YEAR, uniform; dies of old age after it (x1.5 with plot armor) | | cited: median 14.0 years for owned cats, interquartile range 9 to 17 (O'Neill 2015). Free-roaming cats almost never get there: the reality-check panel's Warner 1985 gives 3 to 5 years on average, and old age is 0.1% of deaths in the 32-map test. |
| Founders' ages | `newCat` | `ADULT` + 5 YEAR x (a uniform number)^1.6 | 5.4 months to 5.5 years, mostly young | uncited: tuning guess. |

### Differences to decide

1. **Queens come into heat less often than the sources suggest, and the
   colony has fewer litters.** After weaning a litter, a queen at full
   fertility waits on average about 3.2 months of the sim's year for her
   next heat in New England spring (longer in summer). The sources give a
   lactational anestrus of up to 8 weeks after weaning and, for an unbred
   queen, a heat about every week or two to three weeks (Little 2012).
   The 32-map test gives 1.10 litters per breeding queen per year
   (results/fiv-illness-2026-12-21) against 1.4 in Nutter 2004. Raising
   `BREED` would bring litters closer to 1.4 and give more cats (which
   suits the "slightly more cats" default), but `BREED` and the seasonal
   values were tuned together with kitten survival and the colony's
   size, so it needs its own 32-map test. Recommendation: try a `BREED`
   that gives about 1.4 litters per queen-year, and report the paired
   change.
   *Changed 2026-12-21 (Cho):* `BREED` 1.95 to 6.0, giving 1.32 litters
   per queen-year overall and 1.36 on the Mid-Atlantic map, the closest
   climate to Nutter's North Carolina. Higher values add little (3.0
   gave 1.20), because the breeding season limits the litters a year
   holds. See `notes/NOTES.md`, 2026-12-21.
2. **Small timing offsets, all within the sources' ranges.** Pregnancy
   is 62 days against an average of 65 to 67; weaning is at 8.3 weeks,
   the late end of 4 to 8; adulthood at 5.4 months is the early end of
   5 to 9; kittens stay with their mother 5.4 months against about 4.
   Recommendation: leave them.

### Kitten survival

Kittens surviving to adulthood is an outcome, not a rate. The 32-map test
gives 0.27 (results/fiv-illness-2026-12-21) against about 25% in Nutter
2004, a close match.

### Not yet checked

- Nutter 2004's full text (how litters per year was counted; Bradshaw
  2012 for weaning and dispersal).
- Breeding season by climate: no source per region was looked for.
- Dispersal of thin or hungry cats (`step`, 0.12 and 0.5 per DAY): left
  for area 6 (behavior).

## Area 3: food, hunting and body condition

Energy (`c.E`, 0 to 100) is the sim's own unit, not kilocalories. Eating
and hunting are daily behavior, so they are compared per `DAY` (600
ticks), not per YEAR. The caretakers' bowls are area 5.

### Sources read

- **[Bermingham 2010]** Bermingham EN, Thomas DG, Morris PJ, Hawthorne AJ.
  Energy requirements of adult cats. *Br J Nutr* 103(8):1083–1093.
  Read: abstract. Meta-analysis of 115 groups of healthy adult cats:
  maintenance energy 55.1 ± 1.2 kcal per kg body weight per day, so
  about 220 to 275 kcal a day for a 4 to 5 kg cat; the authors note
  that age, sex, neutering and body composition change it.
- **[McGregor 2015]** McGregor H, Legge S, Jones ME, Johnson CN. Feral
  cats are better killers in open habitats, revealed by animal-borne
  video. *PLOS ONE* 10(8):e0133915.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC4545751/ . Read: abstract.
  Collar cameras on feral cats in northern Australia: 32 of 101 hunts
  ended in a kill (32%); 70% in open ground, 17% near dense grass or
  rocks; 28% of kills were not eaten.
- **[Verdugo 2013]** Verdugo MR, Rahal SC, Agostinho FS, Govoni VM,
  Mamprim MJ, Monteiro FOB. Kinetic and temporospatial parameters in male
  and female cats walking over a pressure sensing walkway. *BMC Vet Res*
  9:129. https://pmc.ncbi.nlm.nih.gov/articles/PMC3701551/ . Read: the
  passages on walking speed. 18 cats walked at 0.63 ± 0.06 m/s (males)
  and 0.61 ± 0.04 m/s (females).
- **[Kim 2014]** Kim YK, et al. The role of relative spinal motion during
  feline galloping for speed performance. *J Bionic Eng*.
  https://link.springer.com/article/10.1016/S1672-6529(14)60064-0 . Read:
  parts of the abstract, as quoted by a web search. A domestic cat
  galloped at 3.2 and 4.33 m/s.
- **Mouse energy:** about 30 to 35 kcal per mouse is the figure commonly
  quoted (for example in a Canadian Veterinary Medical Association talk
  on multi-cat feeding, 2021). No primary measurement was read, so this
  is a soft figure.
- Prey killed per cat per year is already checked by the reality-check
  panel against Loss et al. 2013 (139 to 329 mammals a year for unowned
  cats).

### Rates

| Rate | Code | Value | What it means per DAY | Status and source |
|---|---|---|---|---|
| Energy use at rest | `step` | 0.05 per tick, x0.7 kittens, x0.8 neutered, x0.75 to 1.5 with body condition, x0.75 resting | about 30 energy a day for an intact adult at normal condition | direction cited: neutered cats need less (Bermingham 2010 lists neutering among the factors). The values are a tuning guess. |
| Energy use moving | `step` | + 0.012 x type speed per tick | | uncited: tuning guess. |
| Cold, wet and heat costs | `step` | cold: climate value x body condition and shelter terms; wet 0.03 x wetness; heat 0.03 above a threshold | | uncited: tuning guess (direction only: kittens lose heat fastest). Climate values are area 4. |
| Mouse | `PREY_V` (`sim/constants.js`) | 4 energy (was 10) | about an eighth of a resting adult's daily use | cited: a real mouse, about 30 kcal, is an eighth to a ninth of a cat's 220 to 275 kcal a day (Bermingham 2010; the mouse figure is soft). Changed 2026-12-21 (difference 1). |
| Bird, rat | `BIRD_VALUE`, `RAT_VALUE`, `BIG_RAT_VALUE` | 1.4, 1.5 and 2.5 mice | | uncited: tuning guess. Written as multiples of a mouse since 2026-12-21, so they scale with it. |
| Pounce success | `step` | 1 - `P.dodge` (0.65 by default, was 0.5) adjusted by prey type, ambush, skill, thinness, fat, wounds, age, tiredness, snow and woods cover, kept between 3% and 97% | 35% of pounces caught prey in the 32-map test (kills / (kills + escapes), results/hunting-2026-12-21; 47% before) | cited: 32% overall, 17% in dense cover to 70% in the open (McGregor 2015). Changed 2026-12-21 (difference 2). The adjustments are a tuning guess; cover lowering success is cited (McGregor 2015). |
| Final rush at prey | `RUSH_SPEED` (`sim/constants.js`) | 2.4 x walking speed (was 1.6) | | direction cited: real cats gallop 5 to 7 times as fast as they walk (Verdugo 2013, Kim 2014). The value is a tuning guess. Changed 2026-12-22. |
| Staying on a hunt | `choose` (`sim/decisions.js`) | up to +3 to the value of the prey already being chased, in proportion to hunger | | uncited: tuning guess. Added 2026-12-22. |
| Hunting skill | `step`, `newCat` | adults start clumsy to expert; +3% of the gap per catch, +1.5% per miss, kittens learn near a mother who hunts well and in play | up to about 20 points on pounce success | uncited: tuning guess. |
| Mammals killed | outcome | | 166 per adult cat per year in the 32-map test (203 before the 2026-12-21 changes) | cited: 139 to 329 for unowned cats (Loss et al. 2013, reality-check panel). Inside the range. |
| Body reserve | `BODY_RESERVE` (`sim/genetics.js`) | 180 energy (kittens 50) | about 6 days of resting use for an adult, under 2 for a kitten | uncited: tuning guess (no source read on how long a free-roaming cat survives without food). |
| Rebuilding reserves | `step` | up to 0.06 energy a tick moves into reserve above 55 energy, at 80% efficiency; fat (condition above 1) is used up over 14 DAY | | uncited: tuning guess. |
| Fat from overeating | `gain`, `FAT_CONVERSION` | 0.6 of what is eaten past full, x appetite | | uncited: tuning guess. |
| Palatability | `PALATABILITY` | kibble 0.7, treats 0.8, mouse 0.15, bird 0.2, rat 0.3 | how readily a full cat keeps eating | uncited: tuning guess. |
| Thirst | `step` | water lasts about 1.6 DAY, faster in heat, moving or nursing; death after 2.5 DAY without water | | uncited: tuning guess. |

### Differences to decide

1. **A mouse feeds a sim cat about three times as long as a real one.**
   A resting adult uses about 30 energy a day and a mouse gives 10, so a
   mouse is about a third of a day's food. A real adult needs about 220 to
   275 kcal a day (Bermingham 2010) and a mouse gives about 30 to 35
   kcal, about an eighth to a ninth. Kills per cat per year still fall
   in the Loss 2013 range (203 a year before the change), because most food comes from the
   bowls: cats ate about 0.54 mice per adult-day in the 32-map test.
   Halving `PREY_V` would push hunting cats toward starvation unless the
   map held about twice the mice. Recommendation: leave it, and say in
   the code that a sim mouse stands for more food than a real one. The
   mouse figure itself is soft (see Sources read).
   *Changed 2026-12-21 (Cho: "reduce both"):* `PREY_V` 10 to 4.
2. **Pounce success, 47%, is above the 32% overall figure** but inside
   the 17% to 70% range by habitat (McGregor 2015). It depends on the
   Prey dodging slider (`P.dodge`, default 0.5). Recommendation: leave it.
   *Changed 2026-12-21 (Cho):* default `P.dodge` 0.5 to 0.65, giving
   35%. Both changes together: `notes/NOTES.md`, 2026-12-21.

### Not yet checked

- A primary source for mouse energy content, and one for how long a
  free-roaming cat survives without food or water.
- Hunting success by prey type (birds, rats).

## Area 4: deaths from cars, predators and weather

Cars, coyotes, foxes, hawks and owls, raccoons and dogs are agents on the
map, so most of their numbers are speeds, ranges and the chance of a kill
on contact, not death rates. This area therefore checks the outcome, the
causes of death, against field studies, and lists the contact rules.

### Sources read

- **[Grieco 2021]** Grieco V, Crepaldi P, Giudice C, et al. Causes of
  death in stray cat colonies of Milan: a five-year report. *Animals*
  11(11):3308. https://pmc.ncbi.nlm.nih.gov/articles/PMC8614475/ .
  Read: results. 186 necropsied colony cats, 2014 to 2018: infectious or
  inflammatory disease 38%, organ failure 25%, trauma 14%, other 23%.
  Kittens: infectious or inflammatory 81% (26 of 32), trauma 9%. Adults:
  trauma 25% (11 of 44), infectious 27%. Old cats: mostly organ failure.
  These are cats found dead and brought in, in a city without large
  predators, so deaths that leave no body (predation) are missing.
- **[Nutter 2004]** (area 2): trauma was the most common cause of death
  of kittens in North Carolina colonies; 75% died or disappeared before
  6 months.
- **[Grubbs 2009]** Grubbs SE, Krausman PR. Observations of coyote–cat
  interactions. *J Wildl Manage* 73(5). Read: abstract. Eight
  radio-collared coyotes in Tucson, 790 hours: 36 coyote–cat
  interactions, 19 ended in a kill (53%), mostly at night in residential
  areas during pup rearing.

### Causes of death in the 32-map test

From `results/hunting-2026-12-21/after.jsonl` (current defaults; exits
such as adoption and dispersal left out). Adult deaths per 100
adult-years: illness 11.9 (Disease 6.9, cat flu 3.5, FeLV 1.5), car 3.1,
starvation 2.2, coyote 1.8, fight injury 1.1, dog 0.9, old age 0.1;
about 21 in all. Illness is 56% of adult deaths and trauma (car,
predators, dogs, fights) 33%. Kitten deaths per 100 kittens born:
illness 51 (cat flu 27, Disease 21, FeLV 3), trauma 16 (fox 5.7, hawk or
owl 3.8, raccoon 2.5, car 1.0, dog 1.0, coyote 0.7, rat 0.7, tom 0.5),
starvation 4. Illness is about 72% of kitten deaths and trauma 22%.

### Contact rules

| Rule | Code | Value | Status and source |
|---|---|---|---|
| Coyote reaching a cat | `step` | a coyote within 7 px of a cat it is chasing kills it (plot-armor cats escape 85%) | direction cited: coyotes kill cats, at night, more while raising pups (Grubbs 2009, 53% of interactions). Whether the sim's chases end in a kill as often was not measured. |
| Car hitting a cat | `step` | a cat struck survives badly hurt with chance 0.6 (main road) to 0.85 (lane or alley), +0.25 in the city, at most 0.95, halved if already badly wounded; otherwise dies | uncited: tuning guess. |
| Foxes, hawks and owls, raccoons, dogs | `step`, `sim/wildlife.js` | kill chances on contact, mostly kittens; numbers per predator in the code | uncited: tuning guesses (predation on kittens is consistent with Nutter 2004's trauma finding, but no source gives per-predator rates). |
| Cold, wet and heat | `step` | energy costs (area 3); no direct weather death | uncited: tuning guess. |
| Dehydration | `step` | death after 2.5 DAY without water | uncited: tuning guess; it caused no deaths in the 32-map test. |

### Comparison

- **Kittens:** the sim's split, illness 72% and trauma 22% of kitten
  deaths, lies between the two sources: Grieco 2021 (81% infectious,
  but predation leaves no body to necropsy) and Nutter 2004 (trauma the
  most common cause). No change recommended.
- **Adults:** trauma 33% of adult deaths against 25% in Grieco 2021's
  adults; illness 56% against 27% infectious plus some organ failure.
  The sim has no cancer or kidney failure except through "Disease", so
  the categories do not line up one to one. No change recommended.

### Not yet checked

- Nutter 2004's full breakdown of kitten deaths.
- Car-strike survival and road mortality rates for free-roaming cats.
- Predation rates by foxes, raptors and raccoons on kittens.
