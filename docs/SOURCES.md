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

- **tick**: one simulation step. `DAY` = 1,200 ticks (600 until
  2026-12-22). **Tick counts, year lengths in ticks, and per-tick amounts on
  this page are for the 600-tick day they were checked at.** Those that
  belong to the clock keep their value per day through `TICK_SCALE` and
  `clockTicks()`; times spent walking or doing something are still the same
  number of ticks (`docs/design/longer-days.md`).
- **YEAR**: the simulated year, 4 seasons x `P.slen` days (40 days at the
  default season length of 10 days, so 24,000 ticks). A simulated day is a
  real day of behavior, but the year is compressed, so ages, pregnancy, and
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

The rates are audited one area at a time. Map drawing, colors, and
geometry (`sim/map/`, `sim/season-looks.js`) are not rates and are left
out.

| Area | Files | State |
|---|---|---|
| 1. Disease: cat flu, FeLV, FIV, wounds | `sim/disease-and-life-cycle.js`, `sim/step.js`, `sim/cats.js` | done (this page) |
| 2. Life cycle and breeding | `sim/disease-and-life-cycle.js`, `sim/step.js`, `sim/toms-and-queens.js` | done (this page) |
| 3. Food, hunting, and body condition | `sim/genetics.js`, `sim/step.js`, `sim/decisions.js` | done (this page) |
| 4. Deaths from cars, predators, weather | `sim/step.js`, `sim/wildlife.js`, `sim/weather.js` | done (this page) |
| 5. People: caretakers, neighbors, TNR, adoption | `sim/people.js`, `sim/trust.js`, `sim/caretaker-lives.js`, `sim/step.js` | done (this page) |
| 6. Behavior: senses, sleep, fights, movement, personality, rats | `sim/cats.js`, `sim/genetics.js`, `sim/contests.js`, `sim/toms-and-queens.js`, `sim/movement.js`, `sim/rats.js`, `sim/step.js` | done (this page) |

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
  *2026-12-30:* Loss et al. 2013, Table 1, was read and gives the ranges used
  (per un-owned cat a year, US and European studies: 23.2 to 46.2 birds, 139.4
  to 328.6 mammals). The limits of the panel's other ranges have no source; they
  are judgment calls, wider than what was measured.
- Rats: Parsons et al. 2018, Blanchard, Mast & Blanchard 1975, Dielenberg &
  McGregor 2001 (`RAT_WARY` and `RAT_SMELL` themselves are marked tuning
  guesses; NOTES.md, 2026-12-20).
- `docs/HANDOFF.md` section 8: Bradshaw 2012 ch. 8 and Devillard et al.
  2003 (dispersal), used for behavior in v74.

## Related work: other models of cats and dogs

Models that ask similar questions, added 2026-12-22 at Cho's request.
None of them sets a rate here, and no code was taken from any of them.
A model's result follows from its own assumptions, so agreeing with one
is a cross-check, not evidence about real cats.

- **[Ireland 2016]** Ireland T, Miller Neilan R. A spatial agent-based
  model of feral cats and analysis of population and nuisance controls.
  *Ecological Modelling* 337:123–136.
  https://doi.org/10.1016/j.ecolmodel.2016.06.014 . Read: abstract, on its
  [CoMSES page](https://catalog.comses.net/publications/59581), which
  lists NetLogo and R and says the code was not found. The closest
  published relative of this simulator: individual cats survive, breed,
  and move on a map. It compares TNR with trap-vasectomy-hysterectomy-return
  (TVHR), which leaves a cat infertile but still making the hormones that
  drive mating behavior. Both can cut the population greatly; TVHR does
  moderately better on numbers, TNR much better on nuisance such as
  spraying and noise. Used in area 5 (nuisance from intact cats).
- **[Miller 2014]** Full entry in area 5. An individual-based model built in
  the Vortex software, without a map or behavior, run for 50 years. For
  an isolated population it expects decline when 15% to 20% of the
  breeding cats are sterilized every 6 months; with cats arriving from
  untreated neighbors, 30% of the unsterilized cats every 6 months. At that
  30% the colony does not disappear: it averages 129 cats at year 50,
  against 193 untreated (Table S5, large urban population).
- **[Venning 2021]** Venning KRW, Saltré F, Bradshaw CJA. Predicting targets
  and costs for feral-cat reduction on large islands using stochastic
  population models. *Conservation Science and Practice* 3(8):e448.
  https://doi.org/10.1111/csp2.448 . Code in R:
  https://github.com/KathrynVenning/FeralCatEradication . Read: abstract
  and the code's README. Culling, not TNR, on Kangaroo Island, Australia:
  removing at least 35% of the cats every year for 10 years leaves 10% of
  the starting number. A population model with no individual cats.
- **Feline-Simulation-GAMA-Env**, GitHub user razyrick:
  https://github.com/razyrick/Feline-Simulation-GAMA-Env . Read: README. An
  "academic project" on stray cat reproduction
  in the GAMA modeling platform. No paper found.
- **Urban Stray Dog Populations**, GitHub user HudaF:
  https://github.com/HudaF/Urban-Stray-Dog-Populations-Agent-Based-Modeling .
  Read: README. A NetLogo model of stray dogs and rabies in Pakistan,
  built to argue for vaccination and neutering over culling. No paper
  found.

**Cross-check with Miller 2014, run 2026-12-22:** the two models disagree.
Given the paper's neutering rates, Old city colonies in this simulator
shrink only at about twice the paper's rate when isolated, and do not
clearly shrink at any rate up to 50% every half year when newcomers
arrive. Neutering here also changes survival, which the paper leaves out on
purpose. A second test turned those effects off: with newcomers, the
neutered cats' lower energy use explained most of the extra adults, but
colonies still did not shrink without it. Numbers and limits:
`notes/NOTES.md`, 2026-12-22. The simulator has no TVHR option, so Ireland
2016's comparison would need new code.

**Suburbs and farms, run 2026-12-25** (a newer version, so not comparable with
the Old city runs): with newcomers, the number of cats on Suburban edge falls
about as much as in the paper's small urban population (Table S9), to 67 ± 6% of
untreated at 50% every half year against 68%, but only because there are fewer
kittens. Farmstead shows no clear change with newcomers. Isolated colonies hold
out at higher rates than the paper's. Numbers and limits:
`notes/2026-12-25-neutering-suburbs-and-farms.md`.

**Old city again, run 2026-12-26** on the same version as suburbs and farms: it
now shrinks less than on 2026-12-22. With newcomers, neutering up to 50% every
half year never lowers the number of cats, and isolated colonies no longer halve
at any rate up to 50%. Old city keeps more of its cats than Suburban edge at
every rate with newcomers; against Farmstead the gap is unclear. Numbers and
limits: `notes/2026-12-26-neutering-old-city-rerun.md`.
Caretakers feeding by colony size likely explain the change for isolated
colonies at 50%, but not at 40%: `notes/2026-12-27-neutering-with-old-feeding.md`.

**All three landscapes, run 2026-12-27** after the starving mothers fix; this
replaces the comparisons between landscapes above. With newcomers, neutering up
to 50% every half year does not clearly lower the number of cats in any
landscape, the gap between Old city and Suburban edge is gone, and Suburban edge
no longer fits the paper. Isolated suburban and farm colonies still die out at
50%. Numbers and limits: `notes/2026-12-27-neutering-three-landscapes.md`.
More maps confirm it for suburbs with newcomers at 50%: 93 ± 7% of the cats are
left on 24 maps, against 68% in the paper
(`notes/2026-12-28-neutering-suburbs-24-seeds.md`).

**Out of date since 2026-12-28.** All these runs predate the calmer birds, the
caretaker handover, four bowls on industrial lots, hunting for fun, and stress.
The handover matters most for isolated colonies, which used to crash when their
only caretaker left. The comparison has not been rerun.

- **[Gunther 2022]** Gunther I, Hawlena H, Azriel L, et al. Reduction of
  free-roaming cat population requires high-intensity neutering in spatial
  contiguity to mitigate compensatory effects. *PNAS* 119(15):e2119000119.
  https://doi.org/10.1073/pnas.2119000119 . Read: abstract. A 12-year field
  experiment over 20 km² of an Israeli city, not a model. Cats did not
  decline in highly neutered areas while the rest of the city was not
  neutered as much, "presumably due to cat immigration". With over 70%
  neutered in the whole city they fell about 7% a year, limited by "a
  rebound increase in cat reproduction and longevity".

## Area 1: disease

### Sources read

- **[AAFP 2020]** Little S, Levy J, Hartmann K, et al. 2020 AAFP Feline
  Retrovirus Testing and Management Guidelines. *J Feline Med Surg*
  22(1):5–30. https://pmc.ncbi.nlm.nih.gov/articles/PMC11135720/ . Read:
  the FeLV and FIV pathogenesis, transmission, and prognosis sections.
  Findings used: kittens have the highest risk of FeLV infection and
  resistance rises with age; FeLV spreads through nursing, mutual
  grooming, and shared food, water, and litter boxes, and from queens to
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
  FeLV 3.1%, FIV 3.6%; adult age, outdoor access, illness, and being an
  intact male raise the odds for both.
- **[Thiry 2009]** Thiry E, Addie D, Belák S, et al. Feline herpesvirus
  infection. ABCD guidelines on prevention and management. *J Feline Med
  Surg* 11(7):547–555. Read: abstract. Acute rhinitis and conjunctivitis
  with fever and loss of appetite; sick cats shed virus for up to 3
  weeks; most become lifelong latent carriers; spread needs direct
  contact with a shedding cat.
- **[Povey 1975]** Povey C, Ingersoll J. Cross-protection among feline
  caliciviruses. *Infect Immun* 11(5):877–885.
  https://pubmed.ncbi.nlm.nih.gov/1173064/ . Read: abstract. 58 cats
  infected with one calicivirus strain and exposed to another or the same
  one 3 months later: 6 of 28 conventionally reared cats showed any signs,
  and none of 30 specific-pathogen-free cats did.
- **[Scott 1999]** Scott FW, Geissinger CM. Long-term immunity in cats
  vaccinated with an inactivated trivalent vaccine. *Am J Vet Res*
  60(5):652–658. https://pubmed.ncbi.nlm.nih.gov/10328440/ . Read:
  abstract. 7.5 years after vaccination, signs were still reduced by 63%
  (calicivirus) and 52% (herpesvirus).

### Rates

| Rate | Code | Value | What it does | Status and source |
|---|---|---|---|---|
| FeLV at the start | `newCat` (`sim/cats.js`) | 3% of founders | share of starting cats already FeLV-positive | cited: Lee 2002 4.3% of free-roaming cats, Burling 2017 3.1% of all cats tested. The code is a little below the free-roaming figure. |
| FIV at the start | `newCat` | 6% of toms, 1% of queens (about 3.5% overall) | share of starting cats already FIV-positive | cited: Lee 2002 3.5% overall; more in males (Burling 2017, AAFP 2020). The 6:1 split is a tuning guess. |
| FeLV takes hold, by age | `infectFeLV` | 70% before weaning, 40% before adulthood, 15% adults; otherwise the cat becomes immune | chance that an exposure leads to lasting infection | direction cited: kittens most at risk, resistance rises with age (AAFP 2020). The three values are a tuning guess. |
| FeLV survival | `infectFeLV` | 75% of kittens infected before weaning die in 0.04 to 0.3 YEAR; older kittens 0.5 to 2.5 YEAR; adults 1 to 3 YEAR; founders 1 to 3 YEAR after infection | when an infected cat dies of FeLV | cited for adults: median 2.4 years after diagnosis, all dead within 5 years in one household (AAFP 2020). The code's adult range (mean 2 YEAR from infection) is a little short, since diagnosis comes after infection. Kitten values: tuning guess. |
| FeLV spread by contact | `contact` | 1.2% per check with a groomer or nursing kitten, 0.6% sleeping together, 0.12% nearby, 0.05% sharing a bowl (checked every 20 ticks) | close contact between an infected and an uninfected cat | direction cited: grooming, nursing, and shared dishes (AAFP 2020). Values: tuning guess. |
| FeLV from fights | `bite` | 15% winner to loser, 5% loser to winner per fight bite | | direction cited: bite wounds are a route (AAFP 2020). Values: tuning guess. |
| FeLV queen and litter | `step` (births) | 40% of an infected queen's litters lost; 80% of kittens born to her infected | | direction cited: in utero and milk transmission (AAFP 2020). Values: tuning guess. |
| FIV from fights | `bite` | 12% winner to loser, 3% loser to winner per fight bite | the only way FIV spreads in the code | cited for the route: bites are the main route, sexual spread unusual (AAFP 2020). Values: tuning guess. |
| Immune weakening | `immunityFactor` | x3 for FeLV after 0.3 YEAR; x1.2 for FIV after 3 YEAR | multiplies cat flu, illness, and abscess death chances | FeLV: direction cited (FeLV-associated disease, AAFP 2020); size a tuning guess. FIV: cited, 6.0 / 4.9 years median survival, negative against positive cats (AAFP 2020); was x2, changed 2026-12-21 (difference 2 below). |
| Cat flu length | `infectURI` | 500 to 1,200 ticks at the default year of 24,000 ticks, scaled with YEAR: 1.1 to 2.6 weeks of the sim's year | how long a cat is ill | cited: sick cats shed for up to 3 weeks (Thiry 2009). |
| Cat flu immunity | `step`, `infectURI` | full for 0.25 YEAR (10 days at default) after recovery; after that an exposure that would infect a new cat makes this one ill with chance 6/28 (21%), otherwise it stays well and the 0.25 YEAR starts again | how often cat flu comes back | cited: 6 of 28 conventionally reared cats showed signs when exposed again after 3 months (Povey 1975). Limits: one virus, one time point; protection fades slowly over years (Scott 1999, for a vaccine), which the code leaves out. The full 0.25 YEAR is a tuning guess. Until 2026-12-22 a cat had no protection after it (`notes/2026-12-22-lasting-cat-flu-immunity.md`). |
| Cat flu spread | `contact` | 8% x catFluRateScale() x closeness per check, x2 for kittens, x0.4 if vaccinated, x0.6 at normal body condition rising to x1.4 when very thin, x immune weakening | | direction cited: direct contact with a shedding cat (Thiry 2009). Values: tuning guess. |
| Cat flu energy cost | `step` | 0.015 x catFluRateScale() energy per tick | | uncited: tuning guess. |
| Cat flu death | `step` | 7e-4 per tick for kittens, 2e-5 for adults, both x catFluRateScale(), raised by wet weather, parasites, thinness, age, and immune weakening | | uncited: tuning guess. |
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
   3 YEAR, FIV doubles a cat's chance of dying of cat flu, illness, and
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
  the puberty, estrous cycle, pregnancy, and lactation passages. First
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
| Coming into heat | `step` | per tick: `breed`[season] x `BREED` (1.5, was 6.0) x fertility x (1 - 0.8 x crowding) / (`DAY` x `P.slen` / 10), only while awake | mean wait in New England spring at full fertility: about 1,670 waking ticks, about 3,300 in all, 3.6 weeks | direction cited: long-day breeder, peak in spring (Little 2012, Nutter 2004). `BREED` set from litters per queen-year (difference 1). The seasonal values per climate (`CLIMS`, `sim/weather.js`) and the crowding term are tuning guesses. |
| No heat while nursing | `step` (`c.litter` kept until the youngest is weaned) | | 8.3 weeks after birth | direction cited: lactational anestrus is common (Little 2012), though a nursing queen can come into heat. |
| Rest after a heat with no tom | `step` (`c.cool`) | 400 ticks | 6.1 days | cited: interestrus about 7 days (Little 2012). |
| Pregnant without a tom seen | `step` | 50% of heats with no suitor | | uncited: tuning guess (stands for toms from outside the map). |
| Litter size | `step` | 2 + three coin flips (70%, 45%, 15%), x (0.7 + 0.3 x fertility), rounded, at least 1: mean 3.3 at full fertility | | cited: median 3, range 1 to 6 in free-roaming cats (Nutter 2004); the 32-map test gives 3.29 (results/fiv-illness-2026-12-21). The spread of values is a tuning guess. |
| Fertility and body condition | `fertility` | 0 at body condition 0.4, 1 at 0.9 and above | | uncited: tuning guess. |
| Litter lost to FeLV | `step`, `felvLitterLoss` | 40% of litters of FeLV-positive queens | | uncited: tuning guess (whether AAFP 2020 covers FeLV and reproduction was not checked). |
| Natural life span | `newCat` (`sim/cats.js`) | 9 to 15 YEAR, uniform; dies of old age after it (x1.5 with plot armor) | | cited: median 14.0 years for owned cats, interquartile range 9 to 17 (O'Neill 2015). Free-roaming cats almost never get there: the reality-check panel's Warner 1985 gives 3 to 5 years on average, and old age is 0.1% of deaths in the 32-map test. |
| Founders' ages | `newCat` | `ADULT` + 5 YEAR x (a uniform number)^1.6 | 5.4 months to 5.5 years, mostly young | uncited: tuning guess. |

### Differences to decide

1. **Litters per year, and how often queens come into heat.** (Settled; the
   text up to the last paragraph is as written on 2026-12-21.) After weaning a litter, a queen at full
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
   *Changed 2026-12-22 (Cho: fix the bug list):* pregnancy and heat had
   been counted down only while the cat was awake, so a pregnancy took
   about twice as long as set, and that was what limited the litters a
   year holds. With that fixed, 6.0 gives 2.02 litters per queen-year, so
   `BREED` is now 1.5, which gives 1.47
   (`notes/2026-12-22-pregnancy-during-sleep.md`). The waits quoted above
   were ten times too long: they left out the "/ 10" in the rate. At 1.5
   the mean wait in New England spring is about 3.6 weeks, inside the
   range the sources give.
2. **Small timing offsets, all within the sources' ranges.** Pregnancy
   is 62 days against an average of 65 to 67; weaning is at 8.3 weeks,
   the late end of 4 to 8; adulthood at 5.4 months is the early end of
   5 to 9; kittens stay with their mother 5.4 months against about 4.
   Recommendation: leave them.

### Kitten survival

Kittens surviving to adulthood is an outcome, not a rate. The 32-map test
gives 0.27 (results/fiv-illness-2026-12-21) against about 25% in Nutter
2004, a close match.

**Update 2026-12-30.** It is now 37% (average over 200 maps,
`results/default-200-maps-2026-12-30/`), well above Nutter's 25%. Part of the
gap can be the count: since 2026-12-22 kittens that were adopted or taken away
are left out, while Nutter counts kittens that disappeared as lost.

### Not yet checked

- Nutter 2004's full text (how litters per year was counted; Bradshaw
  2012 for weaning and dispersal).
- Breeding season by climate: no source per region was looked for.
- Dispersal of thin or hungry cats (`step`, 0.12 and 0.5 per DAY): see
  area 6 (behavior).

## Area 3: food, hunting, and body condition

Energy (`c.E`, 0 to 100) is the sim's own unit, not kilocalories. Eating
and hunting are daily behavior, so they are compared per `DAY` (600
ticks), not per YEAR. The caretakers' bowls are area 5.

### Sources read

- **[Merenda 2021]** Merenda MEZ, Sato J, Scheibel S, et al. Growth curve and
  energy intake in male and female cats. *Top Companion Anim Med*
  44:100518. https://doi.org/10.1016/j.tcam.2021.100518 . Read: abstract.
  Eighteen cats neutered at 12 months and followed for 3 months.
- **[Mitsuhashi 2011]** Mitsuhashi Y, Chamberlin AJ, Bigley KE, Bauer JE.
  Maintenance energy requirement determination of cats after spaying. *Br J
  Nutr* 106(Suppl 1):S135–138. https://doi.org/10.1017/S0007114511001899 .
  Read: abstract. Twenty-two females.
- **[Wei 2014]** Wei A, Fascetti AJ, Kim K, et al. Early effects of neutering
  on energy expenditure in adult male cats. *PLOS ONE* 9(2):e89557.
  https://doi.org/10.1371/journal.pone.0089557 . Read: abstract. Early
  weight gain came from eating more, not from using less energy.
- **[Bermingham 2010]** Bermingham EN, Thomas DG, Morris PJ, Hawthorne AJ.
  Energy requirements of adult cats. *Br J Nutr* 103(8):1083–1093.
  Read: abstract. Meta-analysis of 115 groups of healthy adult cats:
  maintenance energy 55.1 ± 1.2 kcal per kg body weight per day, so
  about 220 to 275 kcal a day for a 4 to 5 kg cat; the authors note
  that age, sex, neutering, and body composition change it.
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
- **[Ruscoe 2023]** Ruscoe WA, et al. Effects of harvesting and stubble
  management on abundance of pest rodents (*Mus musculus*) in a
  conservation agriculture system. *Pest Manag Sci*.
  https://doi.org/10.1002/ps.7670 . Read: the abstract and the passages on
  burrows. At least 18 of 20 radio-tracked house mice that survived the
  harvest kept burrows out in the paddocks; a fix taken by day was used to
  find each mouse's home burrow.
- Prey killed per cat per year is already checked by the reality-check
  panel against Loss et al. 2013 (139 to 329 mammals a year for unowned
  cats).

### Rates

| Rate | Code | Value | What it means per DAY | Status and source |
|---|---|---|---|---|
| Energy use at rest | `step` | 0.05 per tick, x0.7 kittens, x0.8 neutered, x0.75 to 1.5 with body condition, x0.75 resting | about 30 energy a day for an intact adult at normal condition | neutered x0.8 cited: energy needed to hold weight fell 17.6% on average after neutering in 18 young cats (Merenda 2021), and spayed females needed 25% less than the National Research Council figure (Mitsuhashi 2011). In males, energy use had not fallen 9 days after neutering (Wei 2014). The other values are a tuning guess. |
| Energy use moving | `step` | + 0.018 x type speed per tick of moving (was 0.012) | about 8 energy a day for an adult that moves 30% of the day | uncited: tuning guess. |
| Cold, wet, and heat costs | `step` | cold: climate value x body condition and shelter terms; wet 0.03 x wetness; heat 0.03 above a threshold | | uncited: tuning guess (direction only: kittens lose heat fastest). Climate values are area 4. |
| Mouse | `PREY_V` (`sim/constants.js`) | 4 energy (was 10) | about an eighth of a resting adult's daily use | cited: a real mouse, about 30 kcal, is an eighth to a ninth of a cat's 220 to 275 kcal a day (Bermingham 2010; the mouse figure is soft). Changed 2026-12-21 (difference 1). |
| Mice in the nest by day | `updatePrey` (`sim/step.js`) | a mouse out by day goes to its nest with chance 0.01 per 600-a-day tick, anywhere but on a road (in cover only until 2026-12-25), and stays until dusk unless scared | about 27% to 38% of mice are in a nest at a given moment of the day | open ground cited: house mice keep home burrows out in harvested paddocks (Ruscoe 2023). The chance is a tuning guess. |
| Bird, rat | `BIRD_VALUE`, `RAT_VALUE`, `BIG_RAT_VALUE` | 1.4, 1.5 and 2.5 mice | | uncited: tuning guess. Written as multiples of a mouse since 2026-12-21, so they scale with it. |
| Bird scared by a cat | `BIRD_SCARE_DISTANCE` (`sim/step.js`) | takes off when a fast-moving cat comes within 30 px (60 until 2026-12-28) | | uncited: tuned, with the birds arriving, so that the birds killed per cat fall inside the Loss 2013 range (23 to 46 a year). City birds take off about 8 m from a person, but the sim has no scale in meters. See `notes/2026-12-28-calmer-more-numerous-birds.md`. |
| Birds arriving | `BIRD_ARRIVALS` (`sim/step.js`) | 0.16 per patch per 600-a-day tick by day, less in rain, by season (0.08 until 2026-12-28) | about 1,700 birds landing per map per 40-day year | uncited: tuned with the row above. |
| Scared bird's flight | `BIRD_FLIGHT` (`sim/step.js`) | 85 px on average (170 until 2026-12-28), spread like an exponential; then it lands again | nearly 3 times the 30 px at which it can take off | ratio cited: city birds flew about 23 m (preprint, doi 10.21203/rs.3.rs-3677253/v1) and took off about 8 m from a person (8.7 m, Díaz et al. 2022, doi 10.1016/j.scitotenv.2022.154401); search excerpts read. Applying it to cats is an assumption. Added 2026-12-25. |
| Young rabbit | `rabbitMeal`, `YOUNG_WEIGHT` (`sim/rabbits.js`) | 75 to 220 g at 0.2 energy per gram, so 15 to 44 energy (4 to 11 mice) | up to a day and a half of a resting adult's use | size limit cited: cats rarely bring in cottontails over about 220 g (Paul & Friend 2020, abstract read). Energy per gram is a mouse's. Added 2026-12-22. |
| Young rabbits arriving | `YOUNG_PER_DAY`, `YOUNG_BY_SEASON` | 1.2 per patch per day in summer, x0.7 in spring, x0.4 in autumn, none in winter; catchable for 4 weeks of the simulated year (about 3 days) | tuned so that a fed cat catches about 2 to 5 per 365 DAY | season cited: litters February to September (Animal Diversity Web). The rate is a tuning guess; two house cats took about 1 to 2 a year (Flux 2017). |
| Grown rabbits | `GROWN_PER_PATCH`, `GROWN_OTHER_DEATHS`, `MOVE_IN` | 3 per patch; other causes kill one after 2.5 years on average, on top of predators and cars; replaced after about a month | | life span cited: 15 months on average (Virginia DWR). Numbers and hunters' odds are tuning guesses. |
| Pounce success | `step` | 1 - `P.dodge` (0.65 by default, was 0.5) adjusted by prey type, ambush, skill, thinness, fat, wounds, age, tiredness, snow, and woods cover, kept between 3% and 97% | 35% of pounces caught prey in the 32-map test (kills / (kills + escapes), results/hunting-2026-12-21; 47% before) | cited: 32% overall, 17% in dense cover to 70% in the open (McGregor 2015). Changed 2026-12-21 (difference 2). The adjustments are a tuning guess; cover lowering success is cited (McGregor 2015). |
| Final rush at prey | `RUSH_SPEED` (`sim/constants.js`) | 2.4 x walking speed (was 1.6) | | direction cited: real cats gallop 5 to 7 times as fast as they walk (Verdugo 2013, Kim 2014). The value is a tuning guess. Changed 2026-12-22. |
| Staying on a hunt | `choose` (`sim/decisions.js`) | up to +3 to the value of the prey already being chased, in proportion to hunger | | uncited: tuning guess. Added 2026-12-22. |
| Fed cats hunt less | `FED_HUNTING` (`sim/decisions.js`) | prey is worth 0.03 as much (0.1 until 2026-12-29) to a cat with 35 energy or more as to one with 10 or less | | direction cited: owned cats that were poorly fed were more likely to prey on wild vertebrates, odds ratio 4.7 (Silva-Rodríguez & Sieving 2011, Conserv Biol 25:808-815, doi 10.1111/j.1523-1739.2011.01690.x; abstract read). The value is tuned to keep mammals killed inside the Loss 2013 range. Added 2026-12-22. |
| Hunting for fun | `feelsLikeHunting`, `funHuntDrive`, `FUN_HUNT_REACH`, `FUN_HUNT_LASTS` (`sim/decisions.js`) | a fed adult goes for the nearest prey it notices within 200 px, for up to 300 ticks (6 hours); the next urge comes 0.5 to 1.5 days later, divided by (0.5 + playfulness) x (1.25 - caution), scaled to average 1 over the types | 0.5 such hunts a day per cat in the test | direction cited: cats that are not hungry also kill (Biben 1979, doi 10.1016/0003-3472(79)90129-5; secondary summary read), and pet cats that bring home prey score higher on extraversion or lower on neuroticism (sources in `docs/design/hunting-for-fun.md`). All the numbers are tuning guesses. Added 2026-12-29. |
| Hunting skill | `step`, `newCat` | adults start clumsy to expert; +3% of the gap per catch, +1.5% per miss, kittens learn near a mother who hunts well and in play | up to about 20 points on pounce success | uncited: tuning guess. |
| Mammals killed | outcome | | 166 per adult cat per year in the 32-map test (203 before the 2026-12-21 changes) | cited: 139 to 329 for unowned cats (Loss et al. 2013, reality-check panel). Inside the range. |
| Body reserve | `BODY_RESERVE` (`sim/genetics.js`) | 180 energy (kittens 50) | about 6 days of resting use for an adult, under 2 for a kitten | uncited: tuning guess (no source read on how long a free-roaming cat survives without food). |
| Rebuilding reserves | `step` | up to 0.06 energy a tick moves into reserve above 55 energy, at 80% efficiency; fat (condition above 1) is used up over 14 DAY | | uncited: tuning guess. |
| Reserves in pregnancy | `PREGNANT_RESERVES` (`sim/genetics.js`), `rebuildReserves` (`sim/step.js`) | a pregnant cat fills reserves up to 1.4 and keeps them until birth, then uses them while raising kittens (none until 2026-12-27) | | direction cited: queens gain about 40% of their weight in pregnancy, and the 60% of the gain left after birth is used up in nursing (Loveridge & Rivers 1989, as given in *Small Animal Clinical Nutrition*, 5th ed., [ch. 22](https://s3.amazonaws.com/mmi_sacn5/2019/SACN5_22.pdf); the original was not read). Value: tuning guess, since 40% is a share of weight and 1.4 is a share of reserves. |
| Mothers eat before nursing | `NURSE_ENERGY` (`sim/decisions.js`) | with 30 energy or less a mother eats before she nurses again (until 2026-12-27 she nursed at any energy while reserves were above 60%) | | direction cited: mothers eat about twice their normal food while nursing (same chapter). Value: tuning guess. |
| Fat from overeating | `gain`, `FAT_CONVERSION` | 0.6 of what is eaten past full, x appetite | | uncited: tuning guess. |
| Palatability | `PALATABILITY` | kibble 0.7, treats 0.8, mouse 0.15, bird 0.2, rat 0.3, rabbit 0.3 | how readily a full cat keeps eating | uncited: tuning guess. |
| Thirst | `updateHealth` (`sim/step.js`) | water lasts about 2.7 DAY at rest with no heat, less in heat, moving, or nursing; death after 2.5 DAY without water | | uncited: tuning guess. |
| Drinking in passing | `drinkDetour`, `DRINK_BELOW` (`sim/decisions.js`), `BADLY_THIRSTY` (`sim/constants.js`) | a cat under 80% water turns aside for known water within 60 px, up to 200 px as it dries out, and up to twice that in heat; under 15% it goes however far | | direction cited: 8 cats drank 0.7 ml a day on canned food that was 82% water and 101 ml on dry food (Thomas et al. 2017, doi 10.1017/jns.2017.9; read through a summarizing tool). All the numbers are tuning guesses. Changed 2026-12-31. |
| Water in prey | `PREY_WATER` (`sim/constants.js`) | 0.01 of a full cat's water per point of energy: 0.04 for a mouse, about a tenth of a resting day's use (a mouse gave 0.15 until 2026-12-31) | | derived: prey is about 70% water and a cat needs about 50 ml per kg a day ([Royal Canin Academy](https://academy.royalcanin.com/en/veterinary/the-water-requirements-and-drinking-habits-of-cats); read through a summarizing tool), so a 20 g mouse holds about 7% of a 4 kg cat's day; water made in digestion is a rough allowance. |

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
- Hunting success by prey type (birds, rats, rabbits), and how many rabbits a
  North American feral cat kills in a year.

## Area 4: deaths from cars, predators, and weather

Cars, coyotes, foxes, hawks, owls, raccoons, and dogs are agents on the
map, so most of their numbers are speeds, ranges, and the chance of a kill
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

**Update 2026-12-30.** These shares are out of date. Added up over the 200 maps
in `results/default-200-maps-2026-12-30/`, about 19 adults die per 100
adult-years: illness is 40% of those deaths, trauma 36%, and starvation 22%. Of
100 kittens born, 60 die; illness is 60% of those deaths and starvation 12%.
The comparison below uses the older shares.

### Contact rules

| Rule | Code | Value | Status and source |
|---|---|---|---|
| Coyote reaching a cat | `step` | a coyote within 7 px of a cat it is chasing kills it (plot-armor cats escape 85%) | direction cited: coyotes kill cats, at night, more while raising pups (Grubbs 2009, 53% of interactions). Whether the sim's chases end in a kill as often was not measured. |
| Night visits by coyotes, foxes, raccoons, opossums, and skunks | `NIGHT_OUT` (`sim/step.js`) | each heads home after about half the night (35% to 65%); coyotes and foxes sooner if fed, raiders keep looking until then | uncited: tuning guess, set so that longer days don't raise what they take. Added 2026-12-22. |
| Walking on roads | `route` (`sim/routing.js`) | in planning a way, 1 px on a road counts as 5 px of open ground, and 1 px within 10 px of a road as 2 | uncited: tuning guesses. Added 2026-12-31. |
| Car hitting a cat | `step` | a cat struck survives badly hurt with chance 0.6 (main road) to 0.85 (lane or alley), +0.25 in the city, at most 0.95, halved if already badly wounded; otherwise dies | uncited: tuning guess. |
| Foxes, hawks, owls, raccoons, and dogs | `step`, `sim/wildlife.js` | kill chances on contact, mostly kittens; numbers per predator in the code | uncited: tuning guesses (predation on kittens is consistent with Nutter 2004's trauma finding, but no source gives per-predator rates). |
| Cold, wet, and heat | `step` | energy costs (area 3); no direct weather death | uncited: tuning guess. |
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
- Predation rates by foxes, raptors, and raccoons on kittens.

## Area 5: people (caretakers, neighbors, TNR, adoption)

Outcomes below come from the 32-map Default test on the current defaults
(`results/no-feeding-2026-12-21/default.jsonl`: 4 landscapes x 8 seeds x
6 years, so 192 colony-years, about 9,900 cat-years and 8,037
adult-years), added up over all maps. They are from 2026-12-21 and were not
measured again after later changes, except where a dated line says so.

### Sources read

- **[Levy 2003]** Levy JK, Gale DW, Gale LA. Evaluation of the effect of a
  long-term trap-neuter-return and adoption program on a free-roaming cat
  population. *JAVMA* 222(1):42–46. Read: abstract. University of Central
  Florida campus, 155 cats over 11 years: 75% feral and 25% socialized;
  47% adopted, 15% remained, 15% disappeared, 11% euthanized, 6% died, 6%
  moved to the woods nearby; 68 cats in 1996 fell to 23 in 2002, while
  stray and abandoned cats kept arriving.
- **[Spehar 2019]** Spehar DD, Wolf PJ. Back to school: an updated
  evaluation of the effectiveness of a long-term trap-neuter-return
  program on a university's free-roaming cat population. *Animals*
  9(10):768. https://pmc.ncbi.nlm.nih.gov/articles/PMC6826864/ . Read:
  results and discussion. The same campus over 28 years, 204 cats: 45%
  adopted, against 30% in a Chicago program and 27% in a Sydney one; 28
  of the 92 adopted cats (30%) were kittens when they left; 74% of
  socialized adults were adopted and 25% of feral adults; 14 cats (7%)
  were already neutered when first caught, 9 of them among the 31
  socialized adults (29%).
- **[Kreisler 2019]** Kreisler RE, Cornell HN, Levy JK. Decrease in
  population and increase in welfare of community cats in a twenty-three
  year trap-neuter-return program in Key Largo, FL. *Front Vet Sci* 6:7.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC6367225/ . Read: the methods
  and results passages on trapping and outcomes. Cats were trapped when
  an unmarked one turned up at a feeding station; last recorded outcome
  of 2,530 cats: 1,111 released, 510 adopted, and 201 sent to the
  adoption center (28% together).
- **[Natoli 2006]** Natoli E, Maragliano L, Cariola G, et al. Management of
  feral domestic cats in the urban environment of Rome (Italy). *Prev Vet
  Med* 77(3–4):180–185. Read: abstract. 103 colonies under TNR: "the
  percentage of cat immigration (due to abandonment and spontaneous
  arrival) is around 21%". The abstract does not say what the 21% is a
  share of.
- **[Protopopova 2014]** Protopopova A, Wynne CDL. Adopter-dog
  interactions at the shelter: behavioral and contextual predictors of
  adoption. *Appl Anim Behav Sci* 157:109–116. Read: only the summary at
  https://faunalytics.org/adopter-dog-interactions-at-the-shelter-behavioral-and-contextual-predictors-of-adoption/ .
  250 meetings between shelter visitors and a dog outside its kennel: 41%
  of the people who meant to adopt did not. About dogs; no such figure
  was found for cats.
- **[Centonze 2002]** Centonze LA, Levy JK. Characteristics of free-roaming
  cats and their caretakers. *JAVMA* 220(11):1627–1633. Read: abstract.
  101 caretakers of 920 cats in 132 colonies in north central Florida:
  median age 45 years (19 to 74); most said their cats were too wild to
  be adopted; mean colony 7 cats before TNR and 5.1 after; 70% neutered
  at the time of the survey.
- **[Scott 2002]** Scott KC, Levy JK, Crawford PC. Characteristics of
  free-roaming cats evaluated in a trap-neuter-return program. *JAVMA*
  221(8):1136–1138, and **[Wallace 2006]** Wallace JL, Levy JK. Population
  characteristics of feral cats admitted to seven trap-neuter-return
  programs in the United States. *J Feline Med Surg* 8(4):279–284. Read:
  abstracts. 1.9% of 5,323 and 2.3% of 103,643 cats were already neutered
  when brought in.
- **[Neal 2023]** Neal SM, Wolf PJ. A cat is a cat: attachment to community
  cats transcends ownership status. *J Shelter Med Community Anim Health*
  2:62. https://doi.org/10.56771/jsmcah.v2.62 . Read: the passages and
  tables on time caring and cover. Clients of one organization in
  Louisville, Kentucky. Of 291 caretakers, 13.1% had cared for their cats
  for under 1 year, 21.6% for 1 to 2, 29.9% for 3 to 5, 18.6% for 6 to 10,
  6.9% for 11 to 15 and 10.0% for longer; 67% (194 of 289) agreed that
  someone can cover for them when they are out of town.
- **[Drašković 2026]** Drašković V, Hajzler I, Nenadović K, et al.
  Caretaking practices for unowned free-roaming cats in Belgrade. *Acta Vet
  Eurasia* 52:0136. https://doi.org/10.5152/actavet.2026.26136 . Read:
  methods, tables, and parts of the discussion. 65 caretakers at the study
  clinics: 26 worked alone, 22 in neighborhood groups, and 17 in
  organizations; they had cared for cats for 4.88 years on average (SD
  1.87).
- **[Census 2025]** US Census Bureau. *Birth Cohort Geographic Mobility in
  the United States: 2005–2023* (ACS-60).
  https://www2.census.gov/library/publications/2025/demo/acs-60.pdf .
  Read: the passages on mover rates. In 2023, 8.3% of Generation X and 5.8%
  of Baby Boomers had moved in the past year.
- **[Andersen 2004]** Andersen MC, Martin BJ, Roemer GW. Use of matrix
  population models to estimate the efficacy of euthanasia versus
  trap-neuter-return for management of free-roaming cats. *JAVMA*
  225(12):1871–1876. Read: abstract. A model: control needs more than 75%
  of the fertile population neutered *each year*, or at least 50%
  euthanized each year.
- **[Wolf 2021]** Wolf PJ, Kreisler RE, Levy JK. Cats are not fish: a
  Ricker model fails to account for key aspects of trap–neuter–return
  programs. *Animals* 11(7):1928.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC8300256/ . Read: the passages
  on critical neutering rates and the conclusion. It quotes Foley et al.
  2005 (*JAVMA* 227(11):1775–1781; only its abstract was read here): for
  a population to shrink, 71% of cats in San Diego County and 94% in
  Alachua County must be neutered, as a standing share, which means
  neutering 14% and 19% a year. Its authors conclude that this kind of
  model is not valid for judging TNR programs.
- **[Miller 2014]** Miller PS, Boone JD, Briggs JR, et al. Simulating
  free-roaming cat population management options in open demographic
  environments. *PLOS ONE* 9(11):e113553.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC4245120/ . Read: the methods
  passages on abandonment and dispersal. Their model adds four abandoned
  6-month-old kittens per 6 months to a 0.5 km² area. That is their
  assumption, not a measurement; they call abandoned adults
  "comparatively rare". Their sterilization results are under "Related
  work" above.
- **[Gunther 2015]** Gunther I, Raz T, Berke O, Klement E. Nuisances and
  welfare of free-roaming cats in urban settings and their association
  with cat reproduction. *Prev Vet Med* 119(3–4):203–210. Read: abstract.
  87,764 calls to five Israeli cities, sorted into carcasses, kittens,
  births, aggression, cats entering buildings, and injured cats. No
  shares per category in the abstract.
- **[Rand 2024]** Rand JS, Scotney RL, Enright A, et al. A situational
  analysis of attitudes toward stray cats and preferences and priorities
  for their management. *Animals* 14(20):2953. Read: abstract. 343
  residents of Ipswich, Australia: of those who had seen stray cats, 38%
  had serious or moderately serious problems; key concerns were killing
  birds (38%) and other animals (35%), noise (33%) and soiling (32%); 18%
  caught the cat or called the council.

### Time scale

The settings "per week" (strays, adoption visits, TNR traps) use weeks of
7 `DAY`, not YEAR / 52. The 40-day default year holds 5.7 such weeks, so
"4 traps a week" means about 23 a year. This is a labeling matter while
results per cat-year are in line, which is what the comparison below
checks. It does mean that these rates per year grow with the season
length: twice as long a season brings twice as many strays a year.
Dumping (per season) and caretakers' life events (per YEAR) do not have
this problem.

### Rates

| Rate | Code | Value | What it gives in the 32-map test | Status and source |
|---|---|---|---|---|
| Strays arriving | `P.imm`, `step` | 1 per 7 `DAY` per colony, plus vacancies left by removed cats (`S.vac`) and replacements for dispersed males (`S.tomDebt`, 0.85 per male, aged 1 to 2 `YEAR`, was 8 to 12 months) | 1,643 cats, 8.6 per colony-year | direction cited: arrivals continue under management (Levy 2003, Natoli 2006). Value: tuning guess, checked below as a share of all new cats. |
| Abandoned pets | `P.dump`, `step` | 1 drop-off per season per colony; 25% are a box of 2 to 4 kittens | 1,233 cats, 6.4 per colony-year | direction cited: abandonment (Levy 2003, Natoli 2006). Value: tuning guess, close to Miller 2014's assumed 8 kittens a year; most of ours are adults, which Miller calls comparatively rare. |
| Abandoned pets already neutered | `step` | 50% of single adults | | direction cited: 29% of socialized adults at first capture (9 of 31, Spehar 2019). See difference 2. |
| Strays already neutered | `step` | none | | cited: 1.9% to 2.3% of free-roaming cats (Scott 2002, Wallace 2006). |
| Strays' sex | `step` | 30% of strays are female; the young toms that replace dispersed males (`S.tomDebt`) are all male | strays 29.6% ± 1.2% female (343 of 1,159); with replacement toms 22.8% ± 1.1% (343 of 1,502); dumped pets 51.5% ± 1.4%; all arrivals 35.3% ± 1.0% (936 of 2,654); mean ± SE over maps | uncited: tuning guess (Cho, 2026-12-22). Small counts point the same way: on a university campus 4 of 15 unsocialized adult immigrants of known sex were female (Animals 2018, 8(5):77); in Brazil's Federal District all 7 immigrants were adult males (Animals 2024, 14(17):2478). But Devillard 2003 (*J Anim Ecol* 72:203, abstract) found females, not males, dispersing in an urban population, and 68% of long-distance movers on Catalina Island were female (Guttilla 2010). |
| Adoption visits | `P.rate`, `step` | 3 per 7 `DAY` per colony (2 until 2026-12-22); the visitor picks a cat by type, tameness squared, and 0.05 for a nursing queen | 1,512 adoptions of all kinds, 15 per 100 cat-years, 24% of them kittens (895 since adopters can decline, see the note under Comparison) | value: tuning guess, checked below. Tamer cats go first: cited (74% of socialized against 25% of feral adults, Spehar 2019). |
| Adopter takes the cat they picked | `ADOPTER_TAKES`, `step` | chance 0.59 x tameness (added 2026-12-22) | 652 adopters declined the cat they picked; 501 cats went with an adopter (kittens with their mother included) | 0.59: cited for dogs, 41% did not adopt (Protopopova 2014, read in summary). Multiplying by tameness: tuning guess; direction cited (Spehar 2019, above). |
| Tame kittens adopted from traps | `P.kitadopt`, `step` | trapped kittens under 1.5 x weaning age (12 weeks), or with tameness above 0.45 | 148 kittens | direction cited: 46% of feral and all socialized kittens adopted (Spehar 2019). Cutoffs: tuning guess. |
| Caretaker finds a home | `carerHands` | a cat with trust 0.7 or more, at most one per 16 to 40 `DAY` | 235 cats | direction cited: caretakers adopt feral adults that grew sociable (Spehar 2019). Values: tuning guess. |
| TNR traps | `P.tnr`, `step` | 4 a week per colony (Steady) | 5,060 set, 1,212 catches (24% of trap-days) | uncited: tuning guess (no capture rate per trap found). |
| Campaign target | `P.tgt` | 75% of adults neutered | not used by default | cited, but disputed: inside Foley 2005's 71% to 94% as a standing share (Wolf 2021, who reject the model). Andersen 2004's 75% is neutered *per year*, a different quantity. |
| Neutering by hand | `carerHands` | a cat with trust 0.65 or more; 50% per check | 1,452 of 2,128 neuterings (68%) | uncited: tuning guess. See difference 1. |
| Share of adults neutered | outcome | | 57% (mean at the ends of years 2 to 6) | cited: 70% in colonies already in a TNR program (Centonze 2002). |
| Returned after neutering | `step` | after 0.6 `DAY`, the next morning | | uncited: tuning guess. |
| Trust | `sim/trust.js` | ceiling 0.3 + 1.1 x tameness; +0.07 for each day met, +0.04 per hand-fed treat, +0.025 for being near; halved after a trapping | | uncited: tuning guess. |
| Vet care | `carerHands` | sick or hurt cat with trust 0.65: 50% per check, cured, back in 1.5 to 3 `DAY` | 907 trips | uncited: tuning guess. (Kreisler 2019 describes trapping sick cats for care.) |
| Food put out | `step` (7 x `P.food` x `P.share` per tick), `makeCarer` | caretakers differ by a factor of 0.7 to 1.3, x1.2 on farms and in suburbs | | uncited: tuning guess. |
| Food by colony size | `updateFoodScale` (`sim/caretaker-lives.js`) | (cats seen on the last 7 rounds / 54)^0.83 x a normal fill, at most 1.5 | dry food per cat per day 62, 55, 50, and 38 g at 3.3, 8.4, 15 and 54.9 cats fed on average | Gunther et al. 2016, *Front Vet Sci* 3:21 (222 feeders, one city, self-reported; Table 1). The power is our arithmetic from the averages. Uncited: the 1.5 limit, the 7 rounds, and the normal fill itself, which is more generous than the survey. |
| Bowls by colony size | `CATS_PER_BOWL`, `MOST_BOWLS`, `BOWL_SLACK` (`sim/caretaker-lives.js`) | one bowl per 30 cats seen on the last 7 rounds, from the Number of stations setting (2) up to 4; one is taken away once 10 fewer are seen; same food in all | | uncited: tuning guess. No source was found for bowls per cat. |
| Bowls on an industrial patch | `INDUSTRIAL_BOWLS` (`sim/caretaker-lives.js`) | always at least 4, with the same food split over them | | uncited: tuned so that birds killed per cat there fall inside the Loss 2013 range (23 to 46 a year). See `notes/2026-12-29-four-bowls-on-industrial-lots.md`. |
| Daily rounds | `makeCarer`, `step` | made on 75% to 100% of days by caretaker, less in rain | | uncited: tuning guess. |
| Length of a round | `CARER_WALK` (`sim/step.js`), `pat` in `makeCarer` | walk 6 px a tick, wait 10 to 30 ticks at each bowl (of a 1,200-tick day) | about 3 hours on average | uncited: tuning guess. |
| Caretakers' ages | `makeCarer` | 30 to 75 years, uniform (new ones 25 to 65) | | cited: median 45, range 19 to 74 (Centonze 2002). The code's median, 52, is a little old. |
| Moving away | `caretakerLifeDay` | 8% a year | 13 in 192 caretaker-years | cited: 5.8% to 8.3% of US adults of about the caretakers' ages moved in 2023 (Census 2025). |
| Giving up or dying | `caretakerLifeDay` | 1% a year under 60, 5% from 60, 15% from 75 | 1 | uncited: tuning guess. With moving, 10% leave a year (200 maps x 10 years, 2026-12-28). The times in Neal 2023 fit 16% to 18% stopping a year if people start and stop at steady rates (our estimate), likely too high because people also stop when their few cats are gone. |
| Trips and illness | `caretakerLifeDay` | 1.5 a year, 1 to 4 `DAY` each (1.3 to 5 weeks of the sim's year) | 629 `DAY`, 8% of the year | uncited: tuning guess. |
| Someone takes over at once | `HANDOVER_CHANCE` (`sim/caretaker-lives.js`) | 2 of 3 departures (added 2026-12-29) | | direction cited: 67% have someone to cover for a trip (Neal 2023) and 60% work in a group (Drašković 2026). Using that for good departures is a guess; no study of who takes over was found. |
| New caretaker in an empty house | `caretakerLifeDay` | 2 a year; a tolerant neighbor may feed before that | 12 | uncited: tuning guess. |
| Neighbors' causes of annoyance | `COMPLAINT_CAUSES` | dead cats, noise, mess, too many cats | 229 complaints: mess 38%, too many cats 36%, dead cats 23%, noise 3% | causes cited: carcasses (Gunther 2015), noise and soiling (Rand 2024). See difference 3. |
| Nuisance from intact cats | `step`, neighbors | annoyance added at each half-day check, per cat near a house: mess 0.4 for an intact tom and 0.12 for any other adult; at night, noise 2.5 for a queen in heat | | direction supported by another model, not by data: with TNR, nuisance falls much more than with a surgery that keeps the hormones (Ireland 2016). Values: tuning guess. |
| Neighbors' tolerance and grudges, animal control's response | `sim/people.js` | tolerance 1 to 1.8 and response 35% to 80% by landscape | 82 visits, 31 cats removed | uncited: tuning guess. |
| Animal control policy | `ANIMAL_CONTROL_POLICY` | farm: removes every cat; suburb, industrial: spares ear-tipped cats; city: neuters and returns healthy adults | | uncited: tuning guess (which policy goes with which landscape). |
| Passers-by feeding cats | `step` | Old city only; 90% carry 1 to 3 snacks | | uncited: tuning guess. |

### Comparison

- **New cats.** Strays and abandoned pets are 27% of all new cats (2,876
  of 10,556; the rest, 7,680, were born). Natoli 2006 gives about 21%, if
  its share is also of all new cats, which the abstract does not say. The
  sim is a little higher, on the side of more cats. No change
  recommended.
- **Adoption.** Real programs count cats enrolled, not kittens that died
  in the nest, so the fair comparison leaves kitten deaths out: of the
  4,545 cats that were adopted as kittens, or left or died as adults,
  1,512 were adopted, or 33%. Real programs: 45% at
  UCF, 30% Chicago, 27% Sydney (Spehar 2019) and 28% Key Largo (Kreisler
  2019), all as shares of the cats enrolled. Kittens are 24% of the
  sim's adoptions and 30% at UCF. Both are in line. No change
  recommended.
  - 2026-12-22: adopters can now decide against the cat they picked
    (`ADOPTER_TAKES`). On the 32-map test the same share fell from 35.3%
    (1,648 of 4,669) to 22.4% (895 of 3,987), which is below the lowest
    real program (27%). With 3 visits a week instead of 2 it is 25.7%
    (1,105 of 4,294). See NOTES.md for that date.
  - 2026-12-30: on 200 maps the share is 19.7% (15,773 of 80,010,
    `results/default-200-maps-2026-12-30/`). So adoption is no longer in line
    with real programs (27% to 45%), but below them. Nothing was changed.

### Differences to decide

1. **Most cats are neutered by hand, not in traps.** Caretakers picking
   up trusting cats do 68% of the neutering (1,452 of 2,128); all other
   routes, traps included, do at most 32%. In the sources, trapping is
   the usual way (Kreisler 2019), most caretakers call their cats too
   wild to be adopted (Centonze 2002), and 75% of the UCF cats were feral
   (Levy 2003). In the sim, a cat needs a tameness of only 0.32 to reach
   the trust of 0.65 that allows it, which is below the average of four
   of the six types (Bully 0.35, Gremlin 0.55, Bold 0.7, Mellow 0.9). No
   source gives the share neutered by hand, so the size of the gap is
   unknown. Raising the threshold would mean fewer neutered cats and so
   more kittens, unless trapping made up for it. Recommendation: leave
   it, because the result, 57% of adults neutered, is already below
   Centonze's 70%.
2. **Half of abandoned adult pets arrive neutered**, against 29% of
   socialized adults at UCF (9 of 31, a small sample, and not all of them
   abandoned pets). Lowering it to 30% would change about 0.6 cats per
   colony-year. Recommendation: leave it.
3. **Noise causes only 3% of complaints** (8 of 229). In Rand 2024, noise
   and soiling concern residents about equally (33% and 32%). A survey of
   concerns is not a count of complaints, so this is a weak comparison,
   but the sim's ratio of mess to noise is about 11 to 1. Raising the
   noise from fights and queens in heat would bring more complaints, and
   so more visits by animal control. Recommendation: leave it.
4. **The reality-check panel's neutering row leaves out "per year".** It
   says "Models say 71% to 94% must be neutered for a colony to shrink"
   (Foley et al. 2005; Andersen et al. 2004) next to the share of adults
   neutered now. Andersen's figure is more than 75% of the fertile cats
   neutered *each year*, a different quantity. Foley's abstract gives no
   percentage, so the 71% to 94% could not be confirmed from it. Recommendation:
   check the range in Foley's full text, then correct the wording. It
   changes only the panel's text.
   *Changed 2026-12-22 (Cho):* the 71% to 94% is confirmed through Wolf
   2021 and is a standing share, so it does belong beside the share
   neutered now. The panel now names it as one disputed model and gives
   Andersen's figure separately, "each year". The help text said "field
   studies suggest" about three quarters; it now says "models suggest".

### Not yet checked

- Natoli 2006's full text (what the 21% is a share of), and the counts of
  births and arrivals in Centonze 2002's full text.
- Catches per trap-day for free-roaming cats.
- How many pet cats are abandoned per year in a given area.
- How often someone takes over when a caretaker stops or moves: no study
  found (searched 2026-12-28).

## Area 6: behavior (senses, sleep, fights, movement, personality, rats)

Distances in the sim are pixels with no scale in meters, so ranges of
sight, hearing, travel, and home range cannot be compared with field
studies. This area compares what has no length in it: shares of the day,
ages, ratios between groups. Daily behavior is compared per `DAY`. Test
outcomes are from the same 32 maps as area 5 (321,474 adult-days).

### Sources read

- **[Guitterres-Rivas 1980]** Guitterres-Rivas E. El ciclo vigilia-sueño
  del gato I. *Archives Open Neurobiology* (Madrid) 43:185–200, as listed
  in Boston University's Phylogeny of Sleep database
  (https://www.bu.edu/phpbin/sleep/record/?id=120, which gives this
  spelling). Read: the database record, not the paper. 35 adult
  laboratory cats, 24-hour brain-wave recordings: 12.2 hours of sleep a
  day, 8.9 without drowsiness; sleep in many bouts.
- **[Horn 2011]** Horn JA, Mateus-Pinilla N, Warner RE, Heske EJ. Home
  range, habitat use, and activity patterns of free-roaming domestic
  cats. *J Wildl Manage* 75(5):1177–1185. Read: abstract, and the
  University of Illinois news release for the percentages. Unowned cats
  were more nocturnal and more active than owned ones, and "highly
  active" (running, stalking) 14% of the time against 3%; no consistent
  difference in home range between the sexes.
- **[Izawa 1983]** Izawa M. Daily activities of the feral cat *Felis catus*
  Linn. *J Mammal Soc Japan* 9(5):219–228. Read: abstract, methods, and
  results, as text taken from the scanned PDF. Ainoshima, an island in
  Japan where feral cats live on fishery waste: seven cats rested
  (slept, lay, sat, or groomed) 18 h 51 min a day (± 44 min, 95%
  confidence), 78.5%; short moves of under 30 minutes between rests of two
  hours or more.
- **[Bishop 2008]** Bishop KL, Pai AK, Schmitt D. Whole body mechanics of
  stealthy walking in cats. *PLOS ONE* 3(11):e3808.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC2583958 . Read: parts of the
  results. Six cats changed from a walk to a trot at about 1 m/s.
- **[Finkler 2011]** Finkler H, Gunther I, Terkel J. Behavioral differences
  between urban feeding groups of neutered and sexually intact
  free-roaming cats following a trap-neuter-return procedure. *JAVMA*
  238(9):1141–1149. Read: abstract. 184 cats in 4 feeding groups in
  Israel, weekly for a year: fewer hostile encounters in the neutered
  groups; of 199 between males, 1 was between two neutered males.
- **[Cafazzo 2019]** Cafazzo S, Bonanni R, Natoli E. Neutering effects on
  social behaviour of urban unowned free-roaming domestic cats. *Animals*
  9(12):1105. https://pmc.ncbi.nlm.nih.gov/articles/PMC6940995/ . Read:
  results and discussion. One Rome colony of about 17 cats, neutered
  together: a linear rank order before and after, with the same ranking
  at food; aggression fell away from food (n = 6 cats, p = 0.027) but not
  detectably at food (n = 7, p = 0.18); urine spraying almost stopped;
  cats were less active and spent less time close together.
- **[Liberg 2000]** Liberg O, Sandell M, Pontier D, Natoli E. Density,
  spatial organisation and reproductive tactics in the domestic cat and
  other felids. In: Turner DC, Bateson P (eds.), *The Domestic Cat*, 2nd
  ed., Cambridge University Press, 2000, ch. 7. Read: the natal dispersal
  section. Females mostly stay where they were born; males leave more
  often. In one group-living population all males left between the ages
  of 1 and 2 years (citing Dards 1983). In rural Sweden 16 of 19 barn
  toms left in their 2nd or 3rd year of life, against 7 of 19 house pets
  that were partly protected from dominant toms (Table 7.6).
- **[McCune 1995]** McCune S. The impact of paternity and early
  socialisation on the development of cats' behaviour to people and novel
  objects. *Appl Anim Behav Sci* 45:109–124. Read: abstract. Kittens
  handled between 2 and 12 weeks of age, and kittens of a friendly
  father, were friendlier to people at one year.
- **[Salonen 2019]** Salonen M, Vapalahti K, Tiira K, Mäki-Tanila A, Lohi
  H. Breed differences of heritable behaviour traits in cats. *Sci Rep*
  9:7949. Read: abstract. Owner survey of 5,726 cats: heritability of
  seven behavior traits 0.40 to 0.53, estimated in three breeds.
- **[Say 1999]** Say L, Pontier D, Natoli E. High variation in multiple
  paternity of domestic cats (*Felis catus* L.) in relation to
  environmental conditions. *Proc R Soc B* 266:2071–2074. Read: abstract.
  70% to 83% of litters had more than one father in a dense urban
  population, 0% to 22% in a rural one.
- **[Feldman 1993]** Feldman HN. Maternal care and differences in the use
  of nests in the domestic cat. *Anim Behav* 45, 13-23. Read: a summary of
  the abstract. Two groups of semi-feral cats in a large outdoor enclosure.
- **[Pontier 1999]** Pontier D, Natoli E. Infanticide in rural male cats
  (*Felis catus* L.) as a reproductive mating tactic. *Aggr Behav*
  25(6):445–449. Read: abstract. Six cases seen, all by adult males
  unknown to the observers, all of kittens in their first week; mothers
  fought back but could not prevent it.
- **[Childs 1986]** Childs JE. Size-dependent predation on rats (*Rattus
  norvegicus*) by house cats (*Felis catus*) in an urban setting. *J
  Mammal* 67(1):196–199. Read: whole note. Baltimore alleys, about 912
  hours: five kills seen; all 22 carcasses that could be weighed were
  under 200 g, while trapped rats averaged 393 g; cats rarely chased
  large rats and never touched one. It quotes an older estimate, from rat
  remains in droppings, of about 28 rats per cat per year (Jackson 1951,
  not read).
- **[Glass 2009]** Glass GE, Gardner-Santana LC, Holt RD, et al. Trophic
  garnishes: cat–rat interactions in an urban environment. *PLOS ONE*
  4(6):e5794. Read: abstract. Baltimore: killed rats averaged 145 g,
  trapped ones 385 g; cats "only occasionally" take rats and have little
  effect on their number.

### Rates

| Rate | Code | Value | What it gives | Status and source |
|---|---|---|---|---|
| Sleep | `step`, `sim/decisions.js` | the need for sleep fills in 0.33 `DAY` awake and drains in 0.45 `DAY` asleep; bedtime most likely around midday, least at dawn and dusk; a coyote, a raccoon, or a chasing dog wakes a cat at 30% of the distance at which it would move away awake | fed adults sleep 41% of the day, 9.8 hours (6 rural runs of 10 days, project folder `diagnostics/timebudget-2026-12-22`) | cited: 8.9 to 12.2 hours in the laboratory (Guitterres-Rivas 1980). Waking distance: tuning guess. Time of day: tuning guess (Horn 2011: unowned cats are more nocturnal than owned ones). |
| Sleep debt, catnaps | `sim/cats.js` | penalties from 6 hours owed; naps of 1 to 2 hours | | uncited: tuning guess. |
| Sight and hearing | `sim/cats.js` | sight 220 px x senses, x0.75 at night, less in rain; hearing 70 px x senses | | uncited: tuning guess (no scale in meters). |
| Heritability of personality | `HERITABILITY` (`sim/genetics.js`) | 0.45 for every trait | | cited: 0.40 to 0.53 (Salonen 2019, pedigreed pets; speed, senses, and fighting ability were not among the traits). |
| The six personality types | `TY` (`sim/constants.js`) | trait averages per type | | uncited: tuning guess. |
| Tamer after handling as a kitten | `handlingNear`, `step` | up to +0.3 tameness for time near people before weaning (8.3 weeks); a caretaker counts 3 times as much as anyone else, to make up for their faster rounds (`notes/2026-12-30-kittens-grow-up-tame.md`) | | direction cited: handling at 2 to 12 weeks (McCune 1995). Size: tuning guess. The code's window closes earlier than McCune's. |
| Contests at food | `resolveContest` | a cat fights or yields by aggression, hunger, rank, friendship, familiarity, and past results | 31 contests and 2.7 fights per 100 adult-days | uncited: tuning guess (no rate per cat-day found). |
| Neutering lowers aggression at food | `resolveContest` | x0.6 on the chance to fight | | direction cited: Finkler 2011 (lower rate in neutered feeding groups); Cafazzo 2019 found no detectable change at food in 7 cats. Size: tuning guess. |
| Neutered males don't fight over queens or spray | `isTom` | intact toms only | 3.4 tom fights per 100 adult-days | cited: 1 of 199 encounters between males was between two neutered ones (Finkler 2011); spraying almost stopped (Cafazzo 2019). |
| Rank after neutering | `step`, `carerHands` | rank score x0.5 | | uncited: tuning guess. Cafazzo 2019 found the same ranking after neutering, but the whole group was neutered together, and halving every score keeps the order too, so it does not test one neutered cat among intact ones. |
| Winner's chance, fight cost, coalitions, tolerance of familiar cats | `sim/contests.js` | see code | | uncited: tuning guess. |
| Harassed cats shift their range | `noteWin`, `step` | after about 2 lost contests, fading over 10 `DAY` | | direction cited before this audit (`docs/HANDOFF.md` section 8). Values: tuning guess. |
| Young males leave home | `step` | once, at an age drawn between 1 and 2 YEAR (was 8.6 months): 60% of intact males, 20% of neutered ones and of all males in Old city; a male that arrived from elsewhere before that age decides too | 5.3 per 100 adult-years leave this way (7.0 before), 16.4 with the other reasons for leaving (17.7 before; means over maps, results/leave-age-2026-12-22) | direction cited: males leave, females mostly stay (Liberg 2000). See difference 1. |
| Hungry cats leave | `step` | 0.5 a `DAY` after 0.8 `DAY` of steady hunger, 0.12 a `DAY` when very thin | 417 left with empty bowls (part of the 1,328) | direction cited: Liberg 2000 links females' leaving to food. Values: tuning guess. Since 2026-12-31 pregnant queens stay, like mothers of unweaned kittens: females mostly stay where they were born (Liberg 2000), but no source on pregnant ones was found. |
| Several fathers per litter | `pickDadFrom`, `step` | each kitten's father is drawn separately, weighted by the matings each tom won | litters with more than one father: Farmstead 69%, Suburban edge 36%, Industrial lot 63%, Old city 60% (290 litters, results/kitten-fathers-2026-12-22) | cited: 70% to 83% in a dense town, 0% to 22% in the country (Say 1999). The sim is a little low in town and does not show the contrast: Farmstead is far too high. |
| Mothers move the nest after trouble | `kittenStages` (`sim/step.js`) | 25% per check (every 10 ticks), at most once in 1.5 `DAY`, when a strange tom is within 50 px, a fox, dog, or raccoon within 60 px, or a coyote within 90 px of her young | 1.5 moves per map in 2 years because of a coyote, 5% of all nest moves (24 maps without Old city, results/coyote-nest-moves-2026-12-22) | direction cited: cats move nests several times before weaning, and Feldman 1993 suggests this hides kittens from predators and infanticidal cats. No source found for moves triggered by a coyote. Values: tuning guess. |
| Litters that share a nest | `findNest` (`sim/disease-and-life-cycle.js`) | `LITTERS_PER_NEST` 2, only for mothers of one female line or with friendship over 0.1; nests closer than `NEST_GAP` (24 px) count as one | 8% of litters share a nest (37% before; 8 maps, results/litters-per-nest-2026-12-25) | direction cited: 8 of 9 pairs of mothers shared a nest at Church Farm; on Ainoshima, 14 of 19 cases of shared care were between mother and daughter or littermates (both as reported in Vitale 2022). No count of litters per nest found, so the 2 is read from studies that report pairs. The gap is a modeling choice. |
| Toms kill kittens | `step` | 0.0015 per check for an unguarded nest with unrelated kittens | 37 kittens, 0.5 per 100 born | direction cited: it happens (Pontier 1999), but no rate, and all cases seen were in the first week (the code allows it for the whole nest age, 3.9 weeks). Value: tuning guess. |
| Cats against rats | `sim/decisions.js`, `step` | a grown rat is worth chasing mostly for bold, strong adults and is caught in at most about 1 pounce in 10; young rats more easily | 2,148 rats killed; 2.4 per adult a year at the daily rate x 365, 3.0 in Old city | cited for size: cats take young rats and avoid grown ones (Childs 1986, Glass 2009). For the number, sources disagree: "only occasionally" (Glass 2009) against about 28 a year (Jackson 1951, in Childs 1986). |
| Rats' numbers and behavior | `RAT_CAPACITY` (`sim/weather.js`), `sim/rats.js` | 8 to 45 per map by landscape; see code | | uncited: tuning guess; the papers on wariness are listed under "Sources already cited". |
| Rats kill kittens | `ratStep` | 1% (grown rat) or 0.3% per check for a newborn left alone | 52 kittens, 0.7 per 100 born | uncited: tuning guess. |
| Walking speeds, steering, beds, perches | `sim/movement.js`, `sim/knowledge.js` | see code | | uncited: tuning guess (no scale in meters). |
| Pace on a trip | `TRIP_PACE` (`sim/step.js`) | 1.6 x walking speed on the way to a bowl, water, or bed, until 40 px away (1 until 2026-12-31) | median trip to food that ended in a meal: 1.4 hours before, 1.0 after (16 maps) | cited for size: walk of about 0.6 m/s (Verdugo 2013), change to a trot near 1 m/s (Bishop 2008). That cats go to food and bed at that pace is a guess. |
| Resting between meals | `HUNGRY_AT` (`sim/decisions.js`) | a healthy adult with 60 energy or more does not look for food | adults rest 62.5% of the day before, 68.1% after (16 maps) | direction cited: feral cats rested 78.5% of the day (Izawa 1983). The 60 is a guess. |
| Most cats that rest together | `sim/resting-spots.js` | `GROUP_LIMIT` 5, `PERCH_LIMIT` 2 | room for 3 to 5 cats in an outdoor shelter ([Alley Cat Allies](https://www.alleycat.org/outdoor-cat-cold-weather-tips/), advice, not a study); farm cats were asleep alone in 31.7% of observations and in bodily contact in 16% (Macdonald et al. 1987, as reported in Vitale 2022, *Animals* 12:126) | 5 is the top of the advice; 2 is a guess. See `docs/design/cats-sharing-a-spot.md`. |
| Stress level | `sim/stress.js` | `RESTING_STRESS` 25; points per event 4 to 30 (coyote: 22 if it is after the cat, 8 if not); falls by half in 3 days, or 1 out of sight | average 31.4 of 100 over 32 maps (2026-12-30) | resting level: settled shelter cats averaged 2.6 on a 1 to 7 score, which is 27 of 100 ([Kessler & Turner 1997](https://doi.org/10.1017/s0962728600019837)). Fall: shelter cats settled by day 9, or day 2 with a hiding box ([van der Leij et al. 2019](https://doi.org/10.1371/journal.pone.0223492)). Fewer points for a coyote that is not after the cat: stress hormones in fur seals followed shark attacks, not shark numbers ([Hammerschlag et al. 2017](https://doi.org/10.1002/ecy.2049), abstract read). Points and the pull below 25: uncited: tuning guess. |
| What stress changes | `sim/stress.js`, `sim/decisions.js`, `sim/movement.js` | from none at 20 to full at 70: hides, no play, looks for food at 50 energy or less; cat flu chance x (0.7 + stress / 100) / 1.01 | cats -3.0 ± 4.7 against the switch at 50 (32 maps) | hiding and less play ([Carlstead et al. 1993](https://doi.org/10.1016/0168-1591(93)90062-t)); eating less ([Tanaka et al. 2012](https://doi.org/10.2460/javma.240.5.570)); illness: anxious cats that were not stroked fell ill 2.4 times as often as stroked ones ([Gourkow et al. 2014](https://doi.org/10.1016/j.prevetmed.2014.06.005)); using 2.4 for stress 100 against 0 is a guess. The 20, 70, and 50 are uncited: tuning guess. |

### Differences to decide

1. **Young males leave home too early, and fewer of them do.** The code
   decides once, at 8.6 months of age: 60% of intact males leave. In
   Liberg 2000, males left between 1 and 2 years of age in one population
   (all of them), and in their 2nd or 3rd year in another (16 of 19 barn
   toms, 84%; 7 of 19 protected house pets, 37%). A dense urban colony
   showed no male dispersal at all (Devillard et al. 2003, as summarized
   in `docs/HANDOFF.md`), while the code's 60% is the same in Old city.
   Leaving is not the end of the count: each one that leaves the map
   brings in 0.85 of a new tom. Recommendation: move the age to between 1
   and 2 years, drawn per cat, and use 20% in Old city, the share the
   code already uses there for harassed young males; keep 60% elsewhere,
   which lies between Liberg's two groups. This changes behavior, so it
   needs its own 32-map test.
   *Changed 2026-12-22 (Cho):* as recommended. The number of cats did not
   change measurably (-2.1 ± 2.7 on average). See `notes/NOTES.md`,
   2026-12-22.

### Not yet checked

- Rates of hostile encounters per cat (Finkler 2011's full text).
- Hours of sleep in free-roaming cats; the laboratory figure is all that
  was found.
- Neutering and rank for a single cat in a mostly intact colony.
