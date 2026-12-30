# Stress effects build up gradually, and are a bit stronger

Asked for by Cho; design in `docs/design/gradual-stress.md`. Made with AI help and under review.

**What changed.** Stress changed what a cat does only from 50 up, all at once. Now the effects grow
evenly from none at a stress of 20 to full at 70:

- **Play, perches and topping up at a full bowl** get rarer in step, to never at 70. They stopped at 50.
- **Hiding**: every 6 hours each cat draws a number from 0 to 1, and it keeps to cover while the
  effect of its stress is above it. At full effect, a cat that has eaten enough looks up to 400 px
  for a tree or building (it was 300).
- **Eating**: a cat that is not thin looks for food below an energy that falls from 88 (72 in quiet
  hours) at a stress of 20 to 50 at 70. It was 60 for every cat at 50 or more.

Cat flu risk, fighting, leaving and breeding are untouched. The help text, dashboard and cat's
panel say so.

**Why.** With every weaned cat held at 80 or at 20, stress clearly mattered (32 maps x 2 years): cats
at 80 rested out of sight more (79% of rest against 65%), did not play, and ended with 89 cats
against 111. But cats are at 50 or more only about 12% of the time, so a normal colony showed little.

**Source.** In shelter cats, food intake was lower when stress scores were higher (r = -0.98;
Tanaka et al. 2012, abstract read), which fits a gradual effect on eating. The abstract does not say
whether that is across cats or across days. For play and hiding the gradual shape is an
assumption. The 20, 70, 50 and 400 are guesses.

**Result**, 32 maps x 6 years (4 landscapes x seeds 1001 to 1008), paired by map, mean ± standard
error. A year is 40 sim days.

| Measure | Before | After | Difference |
|---|---|---|---|
| Share of rest spent out of sight | 64.9% | 66.5% | +1.5 ± 0.7 points |
| Share of time playing | 0.96% | 0.86% | -0.11 ± 0.03 points |
| Games of tag per weaned cat per year | 96 | 89 | -7 ± 3 |
| Energy, 0 to 100 | 57.8 | 57.4 | -0.4 ± 0.6 |
| Cat flu cases per weaned cat per year | 0.64 | 0.69 | +0.05 ± 0.02 |
| Adult deaths per 100 adult-years | 21.4 | 21.7 | +0.3 ± 0.9 |
| Adults starved per 100 adult-years | 4.3 | 4.5 | +0.2 ± 0.4 |
| Kitten deaths per 100 born | 61.4 | 63.3 | +1.9 ± 1.1 |
| Cats, average over the run | 94.3 | 91.3 | -3.0 ± 4.7 |
| Cats at the end | 98.6 | 99.7 | +1.1 ± 8.2 |

**What it means.** The change does what it should for cats between 35 and 50, who felt nothing before:
paired by map, they play less (-0.24 ± 0.02 points of their time), hide more (+3.0 ± 1.0 points of their
rest) and have less energy (-1.5 ± 0.6). Cats at 50 to 70 now feel 60 to 100% of the effect instead
of all of it, so they play a little more (+0.11 ± 0.01 points) and hide no more than before (-0.9 ± 1.2). For the whole colony it is small. Cat numbers and starvation did not
change measurably, but a loss of up to about 12 cats on average is not ruled out.

**What limits it.**

- 21 measures were compared and 4 are past 2 standard errors (hiding, play, tag and cat flu); about one
  is expected by chance. The rises in hiding and cat flu are only just past that. Why cat flu would rise was not tested.
- Average energy hardly moved, probably because it is about 58, so many cats are already hungry
  enough to look for food whatever their stress. This was not measured.

**Checks.** A behavior change, so the replay check cannot match and new traces were recorded (33
cases). The smoke test reports no errors. The fuzz test reports `stalled` 5 times (3 in the last note),
the known kind, and nothing new. A separate Claude reviewed the design note against the code, the data
and the sources; the pull request lists what it found.
