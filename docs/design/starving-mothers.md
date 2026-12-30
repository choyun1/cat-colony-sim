# Why so many mothers starve

Status: options 1A, 2A and 3A are built in PR 116 (2026-12-27); see the end.
Written with AI help and under review.

## In short

In an old city without neutering, 35 of every 100 adult females starve per
year, against 9 of every 100 adult males. Nearly all of them start losing
condition while pregnant or nursing.

What nursing costs a sim mother is about right. What is wrong is that she does
not eat enough to pay for it: real mothers eat about twice their normal food,
and sim mothers eat a quarter more. They also store nothing during pregnancy,
which real cats do.

Fixing the mothers alone does not lower starvation. Ten changes were tried one
at a time, and none clearly lowered the total. Six of them together halved
starvation among females, with 37% more adults.

Proposal: build the two mother changes that have sources, add more bowls for
big colonies, and test them together on a copy at today's amount of food.

## Terms

- **Energy**: a cat's fuel, 0 to 100. A resting adult uses about 30 a day.
- **Reserves**: body condition; 1 is normal weight. A cat with no energy left
  burns reserves, and starves when they reach 0. Going from 1 to 0 pays for
  180 energy.
- **In the nest**: kittens younger than 7.5% of a year, 3 sim days. **Weaning**
  lasts until 16% of a year, 6.4 sim days.
- **Per 100 a year**: deaths for every 100 cats of that kind living one sim
  year.

## What happens to a mother

8 Old city maps, 4 counted years each, neutering off
(`results/starving-mothers-2026-12-25/`), before PR 112 (at most two litters to
a nest) was merged.

| Females, by stage | Share of adult time | Energy eaten a day | Energy used a day | Average reserves | Starved per 100 a year |
|---|---|---|---|---|---|
| No litter | 19% | 39 | 40 | 0.94 | 11 |
| Pregnant | 13% | 38 | 40 | 0.96 | 4 |
| Kittens in the nest | 5% | 49 | 81 | 0.70 | 85 |
| Kittens weaning | 5% | 51 | 46 | 0.64 | 149 |
| Just after a litter | 6% | 46 | 41 | 0.74 | 62 |

- **She falls behind in the nest.** She is short about 32 energy a day for 3
  days, more than a third of her reserves. Of what she uses, 16 is milk, 10 is
  the birth, 7 is carrying kittens to new nests and 4 is chasing off threats.
- **She cannot catch up.** Reserves only refill while energy is above 55.
  Mothers average 27 in the nest and 47 while weaning. Many die then.
- **The code puts nursing before eating.** Every 6 hours a mother goes back to
  nurse if her reserves are above 60%, even with no energy left
  (`src/sim/decisions.js`). She is also reluctant to eat more than 150 px from
  the nest.
- **Hungry cats walk a lot for little food.** On 2 maps, cats low on both
  energy and reserves spent about 16 hours a day heading for food, against 3
  for the others. They gave up on 9 to 11 trips a day, most often because the
  scrap pile turned out empty or crowded. An old city has 2 caretaker bowls
  and 11 to 13 scrap piles.

## What the sources say

| Question | Real cats | The sim | Source |
|---|---|---|---|
| Energy a nursing mother needs | About 2 times normal: for a 4 kg cat with 3 or 4 kittens, 253 + 257 kcal a day | 2.0 times (81 against 40) | FEDIAF 2021 formula, as given in *Veterinary Nursing Journal* 38, July 2022; my arithmetic |
| What she eats while nursing | Rises from 90 kcal per kg at birth to 229 in week 6, for the mother alone | 1.25 times normal | Gross et al., *Small Animal Clinical Nutrition*, 5th ed., [ch. 22](https://s3.amazonaws.com/mmi_sacn5/2019/SACN5_22.pdf), citing Loveridge 1985 and Munday & Earle 1991 |
| Food in pregnancy | 25 to 50% above normal | The same as normal | Same chapter |
| Stores for nursing | Gains about 40% of her weight; 60% of the gain is left after birth and is used up in nursing | None; reserves stop at 1 | Same chapter, citing Loveridge & Rivers 1989 |
| Do unowned cats starve? | 0.3% of 598 in Denmark were emaciated and 11% thin | 20 of 48 adult deaths per 100 a year | Thuesen et al. 2022, [PMC8909710](https://pmc.ncbi.nlm.nih.gov/articles/PMC8909710/) |

**Limits.** The feeding figures are from fed pet or laboratory cats; I read the
textbook chapter, not the papers it cites. No study was found that gives the
share of colony mothers that starve, so there is no exact number to aim for.

## What was tried

Each change ran on a copy, on the same 8 maps. Differences are from today's
sim, mean ± standard error; bold is at least 2 standard errors from zero.

| Change | Females starved per 100 (today 35.1) | All adults starved per 100 (today 22.3) | Adults (today 92.5) |
|---|---|---|---|
| 1. Eat before nursing when energy is under 30 | -3.6 ± 5.2 | -0.0 ± 3.5 | +3.7 ± 3.8 |
| 2. The same, and go as far as needed to eat | **-6.9 ± 3.4** | -3.0 ± 2.6 | +4.4 ± 3.6 |
| 3. Store reserves up to 1.4 in pregnancy | -3.0 ± 2.5 | -0.1 ± 2.6 | +1.1 ± 3.9 |
| 4. Changes 2 and 3 | -4.9 ± 3.1 | -0.4 ± 2.9 | +0.2 ± 5.3 |
| 5. No routine nest moves | +5.0 ± 6.3 | +3.3 ± 4.2 | +4.3 ± 2.5 |
| 6. Milk costs nothing (a check, not a proposal) | -3.7 ± 4.7 | +1.8 ± 3.8 | **+10.3 ± 4.3** |
| 7. Thin females breed less | +3.4 ± 6.0 | +2.2 ± 4.7 | +0.1 ± 4.3 |
| 8. Twice the caretaker food | -2.3 ± 3.9 | -2.2 ± 2.7 | **+7.3 ± 3.0** |
| 9. 4 caretaker bowls instead of 2, same food | -3.4 ± 5.0 | -2.8 ± 3.1 | **+11.5 ± 4.5** |
| 10. Hungry cats brave a crowded, full bowl | +5.1 ± 4.7 | +2.7 ± 3.2 | +2.3 ± 3.6 |
| **Changes 2, 3, 5, 8, 9 and 10 together** | **-17.1 ± 3.5** | **-8.4 ± 2.9** | **+34.3 ± 5.9** |

- **One at a time, nothing clearly works.** With ten tries, one result of 2
  standard errors (change 2) is about what chance could give. Effects under
  about 6 to 10 per 100 females would be missed.
- **Together they do.** Females starved 18.0 per 100 instead of 35.1, and all
  adult deaths fell from 49.6 to 41.4 (-8.2 ± 1.8).
- **Why (a guess).** More bowls and food raised cat numbers without lowering
  starvation, so extra cats seem to use up what one fix frees. The combined
  run does not show which parts matter.
- **The cost.** The combined run had 37% more adults and 66% more births.

## Decisions

### 1. How a mother feeds herself

- **A. Changes 2 and 3**: she eats before nursing when she is low, goes as far
  as she needs, and stores reserves in pregnancy. The directions have sources;
  the numbers (30 energy, 1.4 reserves) are guesses.
- B. Change 2 only.
- C. Leave it.

Recommendation: **A**. It is what real cats do, even though it did not lower
starvation by itself.

### 2. Bowls for big colonies

A caretaker already puts out more food for more cats, but always in 2 places.

- **A. Add a bowl for about every 30 cats the caretaker sees**, from 2 up to 4.
  Same food in all. The 30 is a guess; no source was found for bowls per cat.
- B. 4 bowls everywhere.
- C. Keep 2.

Recommendation: **A**. Small colonies stay as they are.

### 3. The amount of food

- **A. Keep today's amount.** It was matched to a survey of feeders
  (`docs/design/caretaker-food.md`).
- B. Double it, as in the combined run. That has no source.

Recommendation: **A**, and look at B only if the test below fails.

### 4. The other changes

Recommendation: **leave out changes 5, 6, 7 and 10**. None helped alone, and
only 7 has some support (underweight cats may fail to conceive, same chapter).

## How it would be tested

1. Build 1A and 2A on a copy of the current version, which now includes
   PR 112. This exact combination, without extra food, has not been run.
2. Run the same 8 untreated Old city maps (about 5 minutes). Worth keeping if
   females starved falls by at least 2 standard errors.
3. If it passes, run the 32-map Default test (about 15 minutes) and check that
   the other landscapes do not get worse.
4. Report to Cho, and only then put it in the sim. The neutering comparison
   with Miller 2014 would then need new runs, because fewer starving mothers
   leaves neutering less to improve.

## What came of it (2026-12-27)

Cho chose to test the recommended options, then to put them in the sim. Options
1A, 2A and 3A are in PR 116, without changes 5, 6, 7 and 10. Both tests passed
(mean ± standard error, paired by map):

- **8 untreated Old city maps:** females starved fell from 43.8 to 28.7 per 100
  a year (-15.1 ± 5.7). All adults starved did not clearly fall (-4.6 ± 3.4),
  and kittens starved rose from 7.2 to 12.9 per 100 born (+5.7 ± 1.7).
- **32-map Default test:** average cats rose from 80.8 to 90.7 (+9.9 ± 2.3), and
  adults starved fell from 6.9 to 3.8 per 100 a year (-3.1 ± 0.8). In the old
  city, kitten deaths rose by 7.0 ± 1.9 per 100 born.

Full tables: `notes/2026-12-27-mothers-eat-first.md`. The neutering comparison
with Miller 2014 has not been rerun.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. All
eleven trial rows and both final tests came out the same. The text above is left as it was written,
so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/starving-mothers/`.

1. **The recommended change harmed kittens in the trial, and the note does not say so.** With
   changes 2 and 3 together, kittens starved rose from 2.8 to 5.0 per 100 born (+2.2 ± 0.8), and
   kitten deaths from 69.7 to 72.5 (+2.8 ± 0.6). This was known before the decision and should have
   been in it. The final test found the same (kittens starved +5.7 ± 1.7). Cho saw the higher kitten
   starvation on 2026-12-27 and left it as it is.
2. **The final test had other costs that are missing here:** males starved +3.5 ± 1.5 per 100 a
   year, all kitten deaths +5.2 ± 2.4 per 100 born, and adults leaving +8.6 ± 3.4 per 100. They are
   in `notes/2026-12-27-mothers-eat-first.md`.
3. **"What nursing costs a sim mother is about right" compares unlike things.** The formula's 257
   kcal is for milk alone, about 100% on top of normal. The sim's 81 also holds the birth, nest
   moves, and chases; its milk is 16 a day, about 39% on top. The textbook gives 2.3 to 5 times the
   resting need, against 1.4 to 1.6 for other adults. So the sim may charge too little for milk.
   That is for Cho to decide.
4. **"Fixing the mothers alone does not lower starvation" is too strong.** The change was -4.9 ± 3.1
   per 100 females, so no clear fall was found, but a large one is not ruled out.
5. **Wrong or mixed numbers:** "20 of 48 adult deaths" should be 22.3 of 49.6. The 90 kcal is for
   mothers with their kittens and the 229 for the mother alone, so they are not one series.

**Changed since:** the neutering comparison was rerun
(`notes/2026-12-27-neutering-three-landscapes.md`), and industrial lots always have 4 bowls
(2026-12-29).

**Not verified:** the journal article with the FEDIAF formula, and the papers the textbook cites.
