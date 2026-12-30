# Cats that hunt for fun

Status: built as recommended (2026-12-29).
Written with AI help and under review.

## In short

Real cats hunt even when they are full. Sim cats hunt mostly when hungry. That is
a main reason Old city cats, who live on food scraps, killed only 5 birds each per year
in these trials.

Making fed cats more interested in prey does not work: rural cats, with many mice around,
then kill too many. What works better is an **urge to hunt**: about once a day, a fed cat
goes after the nearest prey it notices, whatever its hunger. On copies this raised Old city
birds from 5 to 19 per cat a year and left the average over all landscapes inside the real
ranges.

Proposal: add the urge, let it take over from most of today's fed hunting, and test it on
32 maps.

## Terms

- **Energy**: a cat's fuel, 0 to 100. Here a cat is **fed** at 35 or more.
- **Per cat a year**: kills per adult cat, daily rate x 365. The real ranges for unowned
  cats are 23 to 46 birds and 139 to 329 mammals (Loss et al. 2013).
- **±**: standard error over maps. Differences are paired by map.

## How it works now

- Prey is worth a tenth as much to a fed cat as to a starving one (`FED_HUNTING`, 0.1).
- A cat above 88 energy (72 around midday) goes home without looking for prey, unless it is
  thin.
- Cats play with each other or bat at leaves, never at live prey.

Fed cats make 23% of mammal kills and 21% of bird kills.

## What the sources say

| Finding | Source | What was read |
|---|---|---|
| Hungry cats that were eating left their food, killed a rat, and brought it back to the dish. Hunger strengthens hunting, but hunting comes before eating | [Adamec 1976](https://scilit.com/publications/6eacc4af817e0dea21524aca9d6d6e40) | summary of the abstract |
| Hungry cats killed more often, but cats that were not hungry killed too | Biben 1979, doi 10.1016/0003-3472(79)90129-5 | a secondary summary |
| 44% of 55 pet cats hunted. Those that caught prey took 2.4 a week, about 125 a year, reptiles and insects included. 49% was left where it was caught and 28% eaten | [Loyd et al. 2013](https://digitalcommons.unl.edu/bioscifacpub/618) | summary of the abstract |
| 24 of 29 fed colony cats hunted and 18 caught prey: 6.15 kills a day each, mostly insects | [Hernandez et al. 2018](https://publish.csiro.au/wr/WR17155) | search excerpts of the abstract |
| Daily play cut the prey pet cats brought home by 25%, meatier food by 36% | [Cecchetti et al. 2021](https://ore.exeter.ac.uk/repository/handle/10871/126938) | search excerpts of the abstract |
| Pet cats rated more extraverted or less neurotic brought home birds and small mammals more often (2,508 owners, France) | [Pet cat personality study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9873523/) | search excerpts |
| Pet cats that brought home prey scored higher on extraversion or lower on neuroticism, but the scores did not predict how many they brought | [Exeter study](https://ore.exeter.ac.uk/repository/handle/10871/132746) | search excerpts |
| Poorly fed pet cats were more likely to hunt (odds ratio 4.7) | Silva-Rodríguez & Sieving 2011 | in `docs/SOURCES.md` |

So hunger matters, but it is not required. **Limits:** none of these gives how often a fed
colony cat goes after a mouse or bird, so any rate here is a guess checked against the
yearly totals.

## What was tried

Copies of the current version, 16 maps x 2 years (4 landscapes x seeds 1001 to 1004). Kills
per cat a year:

| | Now | Fed cats twice as interested (0.2) | Daily urge | Daily urge, less other fed hunting (0.03) |
|---|---|---|---|---|
| **Birds, all maps** | 32.5 | 50.0 | 42.9 | 36.7 |
| Farmstead | 35.0 | 53.5 | 46.3 | 40.9 |
| Suburban edge | 38.1 | 56.5 | 49.7 | 29.4 |
| Industrial lot | 51.9 | 77.9 | 55.6 | 57.8 |
| Old city | 5.2 | 12.2 | 20.0 | 18.8 |
| **Mammals, all maps** | 204 | 317 | 250 | 246 |
| Farmstead | 252 | 412 | 332 | 334 |
| Suburban edge | 271 | 396 | 341 | 260 |
| Industrial lot | 289 | 450 | 314 | 378 |
| Old city | 4 | 10 | 12 | 12 |
| **Cats, average** | 73.7 | 73.2 | 77.3 | 71.8 |

- **The urge lifts Old city most**: +14.8 ± 1.7 birds, or +13.6 ± 1.9 with less other fed
  hunting. Twice the interest gave +7.1 ± 0.5.
- **Twice the interest overshoots elsewhere**: +113 ± 24 mammals over all maps, and above
  the real range in all three rural and industrial landscapes.
- **The two urge versions can't be told apart yet.** With 4 maps per landscape the errors
  are large (12 birds and 53 mammals on Farmstead). No version clearly changed cat
  numbers.
- **Industrial lot is still high here** (52 now). In the 6-year test of 4 bowls it was 40,
  so the short runs may read high.
- **Old city mammals stay near 12.** Only about 10 mice live there, against about 170
  elsewhere, so no hunting rule can fix that.

## Decisions

### 1. How fed cats hunt

- **A. A separate urge.** When it is due, a fed, healthy adult that is awake goes for the
  nearest prey it notices, for a limited time. Then the urge rests.
- B. Raise the interest of fed cats from 0.1 to 0.2.
- C. Leave it.

Recommendation: **A**. It fits the finding that hunting is a drive of its own, and because
it is limited per day, places full of mice do not run away with it.

### 2. Today's hunting by fed cats

- **A. Lower it from 0.1 to 0.03**, so the urge takes its place.
- B. Keep 0.1 and add the urge on top.

Recommendation: **A**. Keeping both counts the same behavior twice, and gave 42.9 birds per
cat over all maps, near the top of the range.

### 3. How often

- **A. About once a day** (between half a day and a day and a half). Fed cats then made
  about one attempt every two days, because prey is not always near, and caught about 78 a
  year this way. Loyd's successful pet hunters took about 125, small prey included.
- B. About every two days. Not tried; probably about half the effect.

Recommendation: **A**. The rate is a guess.

### 4. Should some cats hunt for fun more than others?

Cho asked on 2026-12-29 for this to follow the personality types.

- **A. Yes, by two traits each cat already has: playfulness raises the urge, caution
  lowers it.** The average cat still hunts for fun about once a day.
- B. By playfulness alone (the first version of this note).
- C. The same for every adult, as in the trials.

Recommendation: **A**. In two studies of pet cats, those that brought home prey scored high
on extraversion (active, curious) and low on neuroticism (shy, fearful). The French survey
found this for how often they did, the English one only for whether they hunted at all.
Playfulness and caution are the closest traits in the simulator; matching them up is a
guess, and so is the formula: (0.5 + playfulness) x (1.25 - caution), scaled to average 1
over the six types.

| Type | Playfulness | Caution | Urge, against the average | About one urge every |
|---|---|---|---|---|
| Gremlin | 1.00 | 0.08 | 2.2 | half a day |
| Bold | 0.60 | 0.30 | 1.3 | 0.8 days |
| Mellow | 0.45 | 0.50 | 0.9 | 1.1 days |
| Bully | 0.25 | 0.35 | 0.8 | 1.2 days |
| Loner | 0.20 | 0.60 | 0.6 | 1.8 days |
| Hider | 0.15 | 0.95 | 0.2 | 4 days |

Each cat's own traits vary around its type's, so two Gremlins differ too. Hunting from
hunger does not change: a hungry Hider hunts as it does now.

### 5. What happens to the catch

- **A. As now**: the cat eats what it has room for.
- B. Leave about half uneaten, as Loyd found, for other cats and scavengers.

Recommendation: **A**. About 78 small catches a year is roughly 300 energy, about 2%
of what a cat eats, so B would add rules for little effect.

## How it would be tested

1. Build the recommended options on a copy. The personality part has not been run.
2. Run the 32-map Default test (about 15 minutes) against the version with 4 bowls.
3. Worth keeping if Old city birds rise by at least 2 standard errors, birds and mammals
   over all maps stay inside the real ranges, and cat numbers do not clearly fall. If a
   landscape ends up clearly above a range, lower the rate or the number of birds and rerun.
4. Report to Cho, and only then put it in the simulator.

## Not covered

Few mice live in Old city, and cats there kill about 12 mammals a year at most. Whether a
city should have more mice or rats is a separate question.

## What came of it

**2026-12-29:** Cho chose the recommended version of all five decisions (PR 130). Over 96
maps x 6 years, Old city birds went from 9.0 to 17.9 per cat a year and the averages over
all maps stayed inside the real ranges. Cat numbers fell in the first 32 maps (-8.2 ± 3.7)
but not in 64 new ones (-0.4 ± 2.2). See `notes/2026-12-29-hunting-for-fun.md`.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
trial table and the saved 96-map numbers came out the same. The text above is left as it was
written, so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/hunting-for-fun/`.

1. **A result in the French study was left out.** Cats rated high in dominance (bullying, dominant,
   aggressive to other cats) brought home more birds (estimate 0.194, SE 0.084, p = 0.021;
   Cordonnier et al. 2023, section 3.3), but not clearly more mammals. The paper's abstract says the
   opposite of its own results. This points toward a stronger urge for Bullies, which now get 0.8 of
   the average. Whether to change it is for Cho to decide. The prey part of that study used 719
   owners, not 2,508.
2. **"The short runs may read high" is wrong.** The four seeds read high, not the length. With the
   same version, the four Industrial lot maps gave 51.9 birds per cat in year 2 and 58.6 in year 6,
   and 24 maps gave 34.3 and 40.3. So "42.9 birds" for option B is mostly the choice of maps, and
   the two urge versions differ by only -6.2 ± 4.3 birds. The argument that B counts hunting twice
   still stands.
3. **The Loyd comparison mixes groups.** The sim's 78 catches a year are averaged over all adults.
   Loyd's 125 is only for the 30% of pet cats that caught something. Over all her cats it is about
   37 a year, so the sim's rate is about twice as high. It stays a guess.
4. **The recommended version also went above the ranges on some landscapes in the trial:** 334 and
   378 mammals on Farmstead and Industrial lot (at most 329), and 57.8 birds on Industrial lot (at
   most 46). Over 96 maps, mammals were inside or below the range everywhere.
5. **"Hunting from hunger does not change" is not exact.** A cat at 30 energy now values prey 20%
   less, and at 34 energy 49% less.
6. **The planned test was missed at first.** It asked that cats not clearly fall, and the first 32
   maps gave -8.2 ± 3.7. All 96 maps together give -3.0 ± 1.9.

**Not verified:** Adamec, Biben, the Exeter page, and the full text of Loyd.
