# A stress level for cats

Status: built. Cho approved step 1, the level and its bar, and step 2, the effects (both
2026-12-30). What came of each is at the end. Written with AI help and under review.

## In short

A selected cat has four bars, and all are physical. This note proposes a fifth, **stress**,
from 0 (fully relaxed) to 100.

- **It rises** when a cat is chased, loses a fight, is trapped, arrives somewhere new or has
  to rest among cats that are not its friends. Cautious cats react more.
- **It settles at a resting level of 25**, not at 0, about three times faster while the cat rests
  out of sight.
- **It sinks below 25** in relaxed surroundings: resting out of sight, or beside a friend.
- **It changes three things**: a stressed cat keeps to cover and stops playing, a stressed cat
  that is well fed puts off eating, and a stressed cat catches cat flu more easily.
- **It does not change** leaving, fighting or breeding.

Studies support what raises and lowers stress, and its link to illness. Almost all of them
are of cats in shelters and laboratories, not colonies, and **none gives the points per event,
so those are guesses**.

Proposal: build it in two steps. First the level and its bar, with no effect on behavior, so
we can see whether the numbers look right. Then the three effects, tested on 32 maps.

## Terms

- **Points**: stress runs from 0 to 100 points. A cat is **stressed** at 50 or more.
- **Resting level**: where stress settles when nothing happens, 25 points.
- **Ease**: how far relaxed surroundings pull a cat below the resting level, in points.
- **Halving time**: how long the stress above the resting level takes to fall by half when nothing
  new happens.
- **Adult-day**: one adult cat living for one day.
- **Cat Stress Score**: a scale that observers use to rate a cat's posture and behavior, from
  1 (fully relaxed) to 7 (terrorized).
- **Cortisol**: a hormone that rises with stress, measured in blood, urine, droppings or hair.
- **±**: standard error over maps. Differences are paired by map.

## How it works now

Nothing in the simulator is called stress. These pieces are close to it, and each works alone:

| What a cat has now | What it does |
|---|---|
| A record of lost contests, fading over about 10 days | at 2 points, the cat moves its home away from the cats that beat it, or in a few cases leaves |
| Avoiding the winner of a lost fight | lasts 2 days |
| Fear of a dog that chased it | the cat keeps 100 px away instead of 50 |
| Trap-shyness | lasts for life |
| Caution, a fixed trait | how far away it reacts to danger, and how much crowds and roads put it off |

A chase by a coyote leaves no trace once it is over: the cat can go straight back to playing.

## What the sources say

"Abstract" means only the abstract was read.

### What raises stress

| Finding | Source | What was read |
|---|---|---|
| Irregular feeding, no petting and daily unpredictable handling for 21 days kept cortisol raised the whole time (8 cats against 8 controls) | [Carlstead et al. 1993](https://doi.org/10.1016/0168-1591(93)90062-t) | abstract |
| Cats not used to other cats were more stressed in groups than those that were. Cats not used to people were more stressed throughout (169 shelter cats) | [Kessler & Turner 1999a](https://doi.org/10.1017/s0962728600021163) | abstract |
| The more crowded a shelter group, the higher its stress | [Kessler & Turner 1999b](https://doi.org/10.1017/s0962728600021746) | abstract |
| **Against crowding:** cortisol did not differ between pet cats living alone and with others | [Ramos et al. 2013](https://doi.org/10.1016/j.physbeh.2013.08.028), [Lichtsteiner & Turner 2008](https://doi.org/10.1017/s0962728600032152) | abstracts |
| **Against crowding:** in boarding, single, paired or group housing made no difference to stress (140 cats). Added 2026-12-30 | Kessler & Turner 1997, below | abstract |
| In 8 street colonies in Tel Aviv, neutered females had less cortisol and were less aggressive than intact ones. Among intact females, the more aggressive had more cortisol | [Finkler & Terkel 2010](https://doi.org/10.1016/j.physbeh.2009.11.014) | abstract |
| In the same city, neutered females in better cared for colonies had less cortisol | [Finkler et al. 2011](https://doi.org/10.2752/175303711x12923300467320) | abstract |
| Owners reported that cats ate, slept and played less and hid more after another pet died. The authors warn that owners may be seeing their own grief (412 owners) | [Greene & Vonk 2024](https://doi.org/10.1016/j.applanim.2024.106355) | abstract |

### What lowers it

| Finding | Source | What was read |
|---|---|---|
| New shelter cats given a hiding box settled by day 2, and those without one by day 9 (12 against 11 cats) | [van der Leij et al. 2019](https://doi.org/10.1371/journal.pone.0223492) | summary of the paper |
| Stress fell over 14 days with a hiding box and rose between days 5 and 14 without one (43 cats) | [Kry & Casey 2007](https://doi.org/10.1017/s0962728600027196) | abstract |
| The stressed cats that hid more had less cortisol | Carlstead et al. 1993 | abstract |
| In boarding, stress fell most in the first days. About a third of cats were still tense in week 2 (140 cats) | [Kessler & Turner 1997](https://doi.org/10.1017/s0962728600019837) | abstract |
| In three groups of five cats, those with more cortisol had less contact with the others. This does not show which causes which | [Koyasu et al. 2022](https://doi.org/10.1371/journal.pone.0269589) | abstract |
| Settled shelter cats did not reach the bottom of the scale: they averaged 2.6 of 7, between "weakly relaxed" and "weakly tense", and stayed there. Daily averages ran from 1.8 to 3.5 (45 cats) | Kessler & Turner 1997 | table 2, results and discussion |

### Does grooming calm a cat?

No study was found that measured it, and what exists leans against it.

| Finding | Source | What was read |
|---|---|---|
| Between cats, 35% of grooming sessions had aggression in them, mostly by the groomer after grooming. Groomers often groomed themselves afterward. The author tested the idea that being groomed calms a cat and concluded that the data speak for redirected aggression instead (83 sessions, 25 neutered cats living indoors) | [van den Bos 1998a](https://doi.org/10.1007/bf02896348) | abstract and discussion |
| Cats groomed themselves more in the first minute after a conflict, so self-grooming is a sign of stress. It does not show that it helps | [van den Bos 1998b](https://doi.org/10.1016/s0168-1591(98)00147-6) | a search summary only |
| Macaques scratched and groomed themselves less after grooming each other, both giver and receiver | [Yates et al. 2022](https://doi.org/10.1016/j.beproc.2022.104740) | abstract |
| Being stroked by a person helped anxious shelter cats | Gourkow et al. 2014, below | abstract |

### What stress does

| Finding | Source | What was read |
|---|---|---|
| Stressed cats played and explored less, stayed alert longer and tried to hide | Carlstead et al. 1993 | abstract |
| Cats with high stress scores in their first shelter week were 5.6 times as likely to get a respiratory infection. The more stressed, the less they ate (60 cats) | [Tanaka et al. 2012](https://doi.org/10.2460/javma.240.5.570) | abstract |
| Anxious shelter cats that were not stroked daily were 2.4 times as likely to fall ill as those that were (139 cats in an experiment) | [Gourkow et al. 2014](https://doi.org/10.1016/j.prevetmed.2014.06.005) | abstract |
| Cats ate less in weeks with unusual events (9.3 times the risk; 32 cats) | [Stella et al. 2011](https://doi.org/10.2460/javma.238.1.67) | abstract |
| After moving to new housing, 4 of 22 cats that had recovered from feline herpesvirus shed it again, about a week later. Without any known cause, 9 of 31 did over about 9 months | [Gaskell & Povey 1977](https://doi.org/10.1136/vr.100.7.128) | abstract |

**Limits.** Only the two Tel Aviv studies are of free-roaming cats. A shelter cat cannot get
away from what frightens it, and a colony cat usually can, so real effects outdoors may be
smaller. I found no study of how often a colony cat is stressed.

## Decisions

### 1. What raises stress

- **A. Events, plus resting among cats that are not friends.**
- B. Events only.
- C. Everything, hunger, thirst and illness included.

Recommendation: **A**. Hunger, thirst and illness have their own bars or labels and already
change behavior, so adding them would count them twice and make this bar copy the others.

All points are guesses. Only the ideas behind them have a source. They were cut to about three
quarters when the resting level came in, because the room above it is 75 points and not 100.

| Event | Points | Support |
|---|---|---|
| Caught in a trap, or taken to the vet | +30 | handling, Carlstead 1993 |
| Chased by a dog or a coyote | +22 | no study of cats and predators found |
| Ran from a coyote that was not after it (was +22; changed 2026-12-30, see "What came of it") | +8 | direction only: [Hammerschlag et al. 2017](https://doi.org/10.1002/ecy.2049), fur seals and sharks, abstract |
| Lost a fight | +18 | fighting and cortisol go together, Finkler & Terkel 2010 |
| Its best friend died or left | +11 | weak: owners' reports, Greene & Vonk 2024 |
| Backed down over food | +4 | as for fights |
| Ran from a person (shy cats) | +4 | cats not used to people, Kessler & Turner 1999a |
| New to the map | starts at 60 | shelter and boarding arrivals |
| Resting within 30 px of cats that are not friends | up to +15 a day for an unsociable cat (before the factor for caution, decision 2), near 0 for a sociable one | Kessler & Turner 1999a; the pet studies found no effect of numbers alone |

The same kind of event counts at most once in 6 hours, so one long chase is one event. Kittens
get a level once they are weaned.

### 2. Should some cats react more than others?

- **A. Yes, by caution**: points x (0.5 + caution). The simulator already uses this formula for
  how far away a cat reacts to danger.
- B. The same for every cat.

Recommendation: **A**. The match between caution and stress is a guess. For a chase (+22):

| Type | Caution | Points |
|---|---|---|
| Gremlin | 0.08 | 13 |
| Bold | 0.30 | 18 |
| Mellow | 0.50 | 22 |
| Hider | 0.95 | 32 |

### 3. Where it settles, and how it falls

**The resting level: 25.** The Cat Stress Score gives an anchor. Setting its 1 to 0 points and its 7
to 100, settled shelter cats at 2.6 come to 27 points, rounded here to 25. Their daily range of 1.8
to 3.5 is 13 to 42 points. "Very tense", 4 on that scale, is 50 points, where a cat counts as
stressed.

**Below it, in relaxed surroundings.** Each hour of rest pulls the level down:

| Surroundings | Pull below 25 | Support |
|---|---|---|
| Resting out of sight | up to 15 | hiding boxes, Kry & Casey 2007 |
| Resting beside a friend or family | up to 10 | weak: Koyasu 2022, three small groups |
| Cats that are not friends close by | takes away up to all of it, most for unsociable cats | Kessler & Turner 1999a |

A cat that did both all day would reach 0. Cats rest for about two thirds of the day, so one that
always rests hidden and beside a friend settles near 8, and one that rests alone and hidden near
15. The pull builds up and wears off by half in a day. The sizes are guesses, set so that calm cats
land near the calm end of the shelter range (13).

**Grooming has no pull of its own.** No study was found that measured it in cats, and the closest
one argues against it. Friends that groom each other are resting side by side, so they already
get the friend's pull. Self-grooming after a fright is already in the simulator, as a sign of
stress. If Cho wants it anyway, a few points for being groomed by a friend is a small addition,
marked as a guess.

**The fall from above.**

- **A. The part above 25 falls by half every 3 days, or every day while the cat rests under cover.**
- B. As A, and faster beside a friend too.
- C. At one speed everywhere.

Recommendation: **A**. In van der Leij's shelter, cats settled in 9 days without a hiding box.
Three halvings of 3 days are 9 days and leave 12%. With a box they needed 2 days, which would be
even faster than 1 day per halving. For B, the friend's pull above already covers it.

**Example.** A Mellow cat at 25 is chased by a dog and jumps to 47. If it rests under cover for
half of each day, the 22 points above its resting level are 14 a day later, 9 after two days and
5 or 6 after three. The cover also pulls it down by up to 7, so it is back at about 25 after
three days. Two chases a day apart take it to nearly 60, which is stressed.

### 4. What stress changes

Each part can be chosen alone.

| Effect | Rule | Support | Recommendation |
|---|---|---|---|
| **a. Keeps to cover** | at 50 or more, it picks a resting place under cover if it knows one, and does not play | good | **yes** |
| **b. Puts off eating** | at 50 or more, a cat that is not thin looks for food only below 60 energy, instead of 88 (72 in quiet hours) | good in shelters | **yes** |
| **c. Catches cat flu more easily** | the chance per contact is multiplied by 0.7 + stress / 100, scaled so that the average cat stays at 1 | the best supported | **yes** |
| d. Leaves the colony | | no study found, and lost contests already do this | no |
| e. Fights more | | which causes which is unknown, and it could feed itself | no |
| f. Breeds less | | Carlstead found a weaker hormone response, but no change in litters was measured | no |

- **For b**, a thin or hungry cat acts as it does now, so stress alone should not starve a cat.
- **For c**, a cat at 100 is 2.4 times as likely to catch it as one at 0 (1.7 / 0.7). The
  2.4 is borrowed from Gourkow's experiment, which compared something else (see "What a review
  found"). Tanaka's 5.6 compares calm and stressed cats as they came, so other
  differences between them may be part of it. The scaling keeps the total amount of cat flu
  roughly as it is and moves it toward stressed cats.
- **Left out of c:** Gaskell's finding that stress makes recovered cats infectious again. The
  simulator has no lasting carriers, so that would be a separate change to the disease.

### 5. The bar

- **A. "Stress", below Wakefulness**: it fills as stress rises and turns red at 50. Under it, the
  main cause in words, such as "chased by a dog, yesterday".
- B. "Calm": the same number upside down, so that a full bar is good, like the other four.

Recommendation: **A**, because "stress" is the word people will look for. The cost is that this
is the one bar where full is bad; the red color and the cause should make that clear.

The dashboard would also get a line with the colony's average, which is useful for comparing
colonies and for Clowder City.

### 6. In what order

- **A. Two pull requests.** The first adds the level and the bar and changes no behavior. The
  second adds the effects.
- B. All at once.

Recommendation: **A**. The points are guesses, so it is better to see the levels they give before
they change anything. The first step uses no random numbers, so the replay check should still
match, which proves that it moved nothing.

## What levels to expect

**Made before the resting level, with the larger points.** Step 1's measured levels, under "What
came of it", replace it.

A hand estimate from the newest 32-map test (`results/four-bowls-industrial-2026-12-29`, 6 years,
579,000 adult-days), not a simulation. It assumes average caution, half of each day under cover
(so stress halves about every day and a half) and 5 points for each of about 0.3 times a day that
a cat backs down over food. That last number is a rough upper guess, because the test counts
contests but not who backed down.

| | Escapes from a dog or coyote, per 100 adult-days | Fights, per 100 adult-days | Expected average stress |
|---|---|---|---|
| All maps | 25 | 6 | 23 |
| Suburban edge | 57 | 4 | 43 |
| Industrial lot | 29 | 6 | 26 |
| Farmstead | 23 | 6 | 21 |
| Old city | 5 | 8 | 10 |

- **Chases would matter most**, not fights. Suburban cats would be the most stressed and Old city
  cats the least, unless crowding, which is left out here, changes that.
- **The suburban figure is probably too high.** A cat that dodges in and out of cover counts as
  several escapes, which the 6-hour rule would merge. Escapes also include cats that are not
  adults yet.
- **The aim** is an average of about 20 to 40, with most cats under 50 on most days. If step 1 shows
  much more, the points come down before step 2.

## How it would be tested

1. **Step 1, the level.** The replay check must match. Then read the levels on 32 maps: the
   average, the share of time at 50 or more, and what causes it, by landscape and type.
2. **Compare with Tel Aviv.** Neutered females should be less stressed than intact ones, and
   intact females that fight more should be more stressed. No rule says so directly, but it is
   not a fully independent check, because neutered cats in the simulator already fight less.
3. **Step 2, the effects.** The 32-map Default test before and after (about 15 minutes each),
   reporting cats, adult deaths, starvation, cat flu and leaving as differences ± standard error.
4. **Worth keeping** if stressed cats catch more cat flu than calm ones, and neither cat numbers
   nor starvation are clearly worse. A difference in cats between 1 and 2 standard errors would
   get more maps before deciding.

It should start after hunting for fun is in, because that changes the same decision code and the
baseline.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code and the saved
runs, tried to break it. This is still Claude checking Claude and does not replace Cho's own
review. The arithmetic and every saved 32-map number it recomputed came out the same. Four
statements here go too far. Scripts and output: `results/cat-stress-review-2026-12-30/`.

1. **What adds the most stress depends on how it is averaged.** "What came of it" says resting
   among cats that are not friends adds more than chases. That pools all cats, so crowded maps
   count most. Averaged over maps, as the levels are, the two are equal: chases by dogs and
   coyotes 4.9 points, resting among others 4.8 (difference +0.1 ± 0.9). Chases add more on
   Suburban edge (+4.7 ± 2.5), resting among others in Old city (-3.7 ± 0.1) and on Farmstead
   (-2.2 ± 0.7).
2. **Most coyote points are not for a chase.** A dog has to be chasing the cat. A coyote only has
   to be hungry and close enough for the cat to run from it. On 4 maps x 60 days, 33 of 1,067 such
   events (3%) were followed within 6 hours by a coyote going for that cat, though some may
   have escaped notice by running early. Caution also counts twice: a cautious cat runs from
   farther away and gets more points each time. Whether seeing a coyote should count less than
   being chased is for Cho to decide.
3. **The effects are small only at today's stress levels.** Holding every weaned cat at 80 instead of 20
   (32 maps x 2 years, test copies) put 13.7 ± 2.0 points more of their rest out of sight and
   left 11.3 ± 3.2 fewer cats on average, with 5.4 ± 1.7 more kitten deaths per 100 born. No rise in adult
   starvation was detected (+0.7 ± 0.9 per 100 adult-years), but one of up to about 2.4 is not ruled
   out. No real colony is stressed all the time, so this shows the direction, not what to expect.
4. **The 2.4 times for cat flu is a guess in size.** Gourkow compared anxious cats that were
   stroked with anxious cats that were not, and counted signs of illness. It did not compare
   stress 100 with 0. The direction is supported; the real slope may be steeper.

One assumption was not stated: turning the Cat Stress Score into points treats its seven steps
as evenly spaced.

**A planned check, half done.** Neutered females are 5.7 ± 0.4 points less stressed than intact
ones. Whether intact females that fight more are more stressed was not checked.

**Not verified:** the 2.6 average behind the resting level (Kessler & Turner 1997, table 2) and
Carlstead 1993, because the reviewer could not open them.

## Not covered

- **Other feelings.** Happiness or loneliness have much less to measure them by.
- **Trust in people.** It stays as it is, and could get its own bar without changing behavior.

## What came of it

**2026-12-30:** Cho approved step 1, and asked for a resting level that stress can go below and
a check on grooming (PR 131). Step 1 moved nothing else. Over 32 maps x 6 years the average is
33.7 ± 0.9: Farmstead 30.7, Old city 33.3, Industrial lot 33.7, Suburban edge 37.0. Cats spend
12% of their time at 50 or more and 10% under 20. Resting among cats that are not friends adds
the most, not chases as estimated above. See `notes/2026-12-30-stress-level.md`.

**2026-12-30, step 2:** Cho said go to the three effects of decision 4. Over 32 maps x 6 years,
cat numbers (+2.6 ± 3.7), adult deaths and starvation did not change measurably. Stressed cats now
catch more cat flu than calm ones (1.20 against 1.05 times per 100 healthy cat-days) and no longer
play. They hide only a little more, because most cats already rested out of sight. See
`notes/2026-12-30-stress-effects.md`.

**2026-12-30, gradual effects:** the effects no longer switch on at 50. They build up from 20 to 70, and
eating is put off until 50 energy instead of 60. See `docs/design/gradual-stress.md`.

**2026-12-30, coyotes:** Cho chose to test fewer points for seeing a coyote than for being chased by one, and
then to build it: 8 against 22. Over 32 maps x 6 years, average stress went from 33.7 to 31.4 (-2.3 ± 0.6) and
time at 50 or more from 11.9% to 6.7%. Cat numbers (+4.1 ± 4.0) and deaths did not change measurably. See
`notes/2026-12-30-coyote-sighting-points.md`.
