# Cats have a stress level

Step 1 of `docs/design/cat-stress.md`: the level and its bar. **Nothing cats do depends on it
yet.** Made with AI help and under review.

**Why.** The four bars of a selected cat are all physical. Cho wanted an emotional one, with
a resting level above 0 so that a cat can also be calmer than usual.

**What changed** (`src/sim/stress.js`). Each weaned cat has a level from 0 (fully relaxed) to
100. A cat counts as stressed at 50.

- **Resting level: 25.** Settled shelter cats averaged 2.6 on the Cat Stress Score, which runs
  from 1 to 7 (Kessler & Turner 1997). With 1 as 0 points and 7 as 100, that is 27.
- **Raised by** a trap or the vet (30 points), a dog or coyote (22), a lost fight (18), losing
  the best friend (11), and backing down over food or running from a person (4 each). Each is
  multiplied by 0.5 + caution and counts at most once in 6 hours. Newcomers start at 60. Rest
  among cats that are not friends adds up to 15 a day for the least sociable cats.
- **Falls** toward 25 by half every 3 days, or every day while resting out of sight.
- **Goes below 25** by up to 15 points for resting out of sight and 10 for resting beside a
  friend or family, less if other cats close by bother it.
- **Grooming gives nothing of its own.** No study was found that measured it in cats, and the
  closest one argues against it (van den Bos 1998, 83 grooming sessions).

The cat's panel shows a Stress bar and its main cause, the dashboard (Behavior) the average and
the spread, and the help has a "Stress" section.

**Sources** are in the design note. They support what raises and lowers stress. The points, the
sizes of the pull below 25 and the link to caution are guesses.

**Nothing else moved.** The replay check matched in all 33 cases with only the new stress fields
left out, and on 32 maps x 6 years every summary number and seasonal headcount is identical to
the version before. New traces were recorded, because the saved state now holds the new fields.

**The levels**, 32 maps x 6 years (4 landscapes x seeds 1001 to 1008), weaned cats sampled four
times a day. Mean of the map averages ± standard error:

| | Average stress | Time at 50 or more | Time under 20 |
|---|---|---|---|
| All maps | 33.7 ± 0.9 | 12.2 ± 1.6% | 10.0 ± 1.2% |
| Farmstead | 30.7 ± 1.0 | 7.5 ± 1.4% | 14.9 ± 2.5% |
| Suburban edge | 37.0 ± 2.6 | 19.4 ± 5.1% | 10.2 ± 2.2% |
| Industrial lot | 33.7 ± 1.6 | 12.7 ± 2.7% | 10.3 ± 2.2% |
| Old city | 33.3 ± 0.4 | 9.1 ± 0.5% | 4.5 ± 0.5% |

- **By type** (all samples together): Gremlin 27, Mellow 28, Bold 29, Bully 34, Hider 42,
  Loner 42.
- **Correction (2026-12-30):** the next line pools all cats, so crowded maps count most. Averaged
  over maps, chases (4.9) and resting among cats that are not friends (4.8) add the same
  (`results/cat-stress-review-2026-12-30/`).
- **Where the points come from**, on average: resting among cats that are not friends 5.1,
  coyotes 3.1, fights 1.4, dogs 1.1, food 1.0, people 1.0, the rest 1.2. Relaxed surroundings
  take off 5.3.
- **Against real cats.** Neutered females are 5.7 ± 0.4 points less stressed than intact ones on
  the same map, the same direction as in Tel Aviv (Finkler & Terkel 2010). It is not an
  independent check, because neutered cats here fight less by design. Whether more aggressive
  intact females are more stressed was not checked.

**What limits it.** The largest cause, resting among cats that are not friends, is also a guess,
and two studies of pet cats found no effect of living with others. The average fits the 20 to 40
the design note aims for, but no study gives the real level in a colony.
