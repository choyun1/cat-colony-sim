# Seeing a coyote stresses a cat less than being chased by one

Chosen by Cho after the review of `docs/design/cat-stress.md`. Made with AI help and under review.

**What changed.**

- A cat that runs from a coyote gets 22 stress points only if the coyote is after that cat. If not, it gets
  8. It was 22 for both. A sighting that turns into a chase within 6 hours is topped up to 22.
  All are for a cat of average caution (0.5) and scale with caution as before.
- Cat flu risk is scaled to the average stress, so that stress moves cat flu toward stressed cats without
  adding any. That average is now 31; it was 34. By itself this raises the chance per contact by 3%
  (1.04 / 1.01).

How cats run, and how coyotes hunt, are the same. The help text says so.

**Why.** The review found that most coyote points were not for a chase: 33 of 1,067 events (3%) on 4 maps x 60
days were followed by a coyote going for that cat (`results/cat-stress-review-2026-12-30/`).

**Source.** No study of cats and coyotes was found. In Cape fur seals at a high-risk site, stress hormones
followed how often sharks attacked, not how many sharks were around
([Hammerschlag et al. 2017](https://doi.org/10.1002/ecy.2049)). That supports fewer points for a sighting.
Against it, starlings that only watched a hawk attack another bird for a few seconds had a strong hormone response
([Jones et al. 2016](https://doi.org/10.1016/j.yhbeh.2015.10.017)). Only the abstracts were read. **The 8 is a
guess**, set between running from a person (4) and losing a fight (18).

**Result**, 32 maps x 6 years (4 landscapes x seeds 1001 to 1008), paired by map, mean ± standard error. A
year is 40 sim days.

| Measure | Before | After | Difference |
|---|---|---|---|
| Average stress, 0 to 100 | 33.7 | 31.4 | -2.3 ± 0.6 |
| Stress points from coyotes | 4.0 | 1.6 | -2.4 ± 0.5 |
| Share of time at 50 or more | 11.9% | 6.7% | -5.2 ± 1.1 points |
| Share of rest spent out of sight | 66.5% | 66.6% | +0.1 ± 0.4 points |
| Share of time playing | 0.86% | 0.87% | +0.02 ± 0.03 points |
| Cat flu cases per weaned cat per year | 0.69 | 0.66 | -0.04 ± 0.02 |
| Adult deaths per 100 adult-years | 21.7 | 21.8 | +0.0 ± 1.0 |
| Adults starved per 100 adult-years | 4.5 | 4.5 | +0.0 ± 0.6 |
| Kitten deaths per 100 born | 63.3 | 61.6 | -1.8 ± 0.9 |
| Cats, average over the run | 91.3 | 95.4 | +4.1 ± 4.0 |
| Cats at the end | 99.7 | 98.2 | -1.5 ± 8.5 |

**What it means.** Cats are calmer, most of all on Suburban edge: average stress 38.1 to 32.8, and time at 50 or
more 21.5% to 10.0%. Nothing measured about how the colony does changed clearly. The scaling of cat flu risk made no
measurable difference by itself (cases -0.01 ± 0.01).

**What limits it.** Old city has no coyotes, so only the new scaling of cat flu risk reaches its 8 maps, and they pull
most average differences toward zero. The 25 measures in `summary.txt` were compared, so about one is expected past 2 standard errors by
chance. The results page (200 maps) was made before this change and the gradual effects.

**Checks.** A behavior change, so the replay check cannot match and new traces were recorded (33 cases). The
page used for the 32 maps matches them. The smoke test reports no errors. The fuzz test reports only `stalled`,
the known kind, 4 times. With the points for a sighting set back to 22 and cat flu left alone, a test copy ran the
same as the version before on 3 maps x 60 days.
