# Stress effects that build up gradually

Status: built (2026-12-30) with the settings Cho chose on a decision card. Written with AI
help and under review. It changes decision 4 of `docs/design/cat-stress.md`.

## In short

Until now a cat's stress changed nothing below 50 and everything from 50 up. Cats spend about
12% of their time at 50 or more, so stress mattered little in a normal colony. Now the effects
**build up evenly from none at 20 to full at 70**, and the full effect on eating, and on how far a
full cat goes to hide, is a bit stronger than before.

**This is not stronger for every cat.** Between 50 and 70 a cat used to feel the whole effect and now
feels 60 to 100% of it. So it plays a little and does not always hide, and only above a stress of about 57
(47 in quiet hours) does it put off eating longer than before. The gain is below 50, where cats spend
89% of their time and used to feel nothing.

## Terms

- **Stress**: 0 (fully relaxed) to 100. The average is about 34 and the resting level 25.
- **Strength**: how much of the full effect a cat feels, 0 to 100%:
  (stress - 20) / 50, kept between 0 and 1.
- **Energy**: a cat's fuel, 0 to 100.

## Decisions

### 1. Where the effects start and end

- A. From 20 to 80, half strength at 50.
- **B. From 20 to 70.** Chosen by Cho: he asked for stronger effects, felt sooner.
- C. From 35 to 80, so that cats up to the average do not change.

| Stress | Strength | Chance to start playing | Time it wants to hide | Looks for food below energy |
|---|---|---|---|---|
| 20 or less | 0% | as before | never | 88 (72 in quiet hours) |
| 34, the average | 28% | 28% lower | 28% | 77 (66) |
| 50 | 60% | 60% lower | 60% | 65 (59) |
| 70 or more | 100% | none | always | 50 (50) |

Before, the first row held for every cat under 50, and every cat at 50 or more did not play, always
wanted to hide and looked for food below 60.

### 2. How strong the full effect is

- **Eating**: a cat at full strength looks for food below 50 energy; it was 60. A thin cat still
  eats as if calm, which limits starvation.
- **Hiding**: when it has eaten enough, it looks for a tree or building up to 400 px away; it was 300.
  Where it sleeps is still chosen within 250 px, so this touches only a small part of hiding.
- **Play** already stopped completely, so it cannot get stronger.
- Perches and topping up at a full bowl shrink with strength, as play does.

### 3. How hiding can be gradual

A cat either hides or does not. Choosing anew at each decision, about every 15 ticks, would make
it turn back halfway. So each cat draws a number from 0 to 1 every 6 hours of the day and hides
while its strength is above it. This decides where it sleeps, where it goes when it has eaten enough,
and that other cats do not pick it for a game. It can still start a game or climb a perch itself, at
the lower chance in the table.

### 4. What stays as it is

Cat flu risk, which was already gradual, and fighting, leaving and breeding, which do not depend on
stress.

## What supports it

- **Gradual**: in shelter cats, food intake was lower when stress scores were higher (r = -0.98;
  Tanaka et al. 2012, abstract read). The abstract does not say whether that is across cats or across
  days, so it fits a gradual effect on eating but does not show its shape. No study found gives such a curve for hiding or play, so there it is
  an assumption.
- **The numbers** 20, 70, 50 and 400, and the 6 hours, are guesses.
- The table was worked out again without the simulator's code
  (`results/gradual-stress-2026-12-30/check-table.mjs`).
- The sources of the effects themselves are in `docs/design/cat-stress.md`.

## What came of it

**2026-12-30:** built with option B. Over 32 maps x 6 years, cats play less (-0.11 ± 0.03 points of their
time, from 0.96%) and rest a little more out of sight (+1.5 ± 0.7 points). Average cats (-3.0 ± 4.7),
energy and starvation did not change measurably. See `notes/2026-12-30-gradual-stress.md`.
Compared with the old switch, cats at 35 to 50 play less and hide more, and cats at 50 to 70 play a
little more.
