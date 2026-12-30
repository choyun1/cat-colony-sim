# How many cats can share a spot

Status: accepted and built (2026-12-24); see "What came of it". Written with
AI help and under review.

## In short

Nothing in the sim keeps cats apart. A cat looking for a bed, a nap, shade or
shelter goes to the nearest perch, tree or building, and always to the same
exact point, without checking whether it is taken. So 16% of sleeping cats are
in groups of 10 or more, and most maps see such a group nearly every day.

Real cats do sleep in contact, but mostly alone or in small groups.

Proposal: at most 2 cats on a perch or at a tree, and 5 in any other sleeping
group. In big buildings, cats spread out instead of all lying at the center. A
cat that finds a spot full tries the next one. Cats fleeing a predator, and
cats with no other cover from the rain, can still squeeze in.

**What to expect (reasoned, not tested):** less cat flu and FeLV, so somewhat
more cats.

## Terms

- **Group**: the cats within 16 px of a cat, counting itself. A cat is drawn
  about 16 px long, so this is about one body length.
- **Perch**: a spot up high, such as a fence top, a wall, a roof or a ledge.
- **Building**: a cat house, shed, house, barn or warehouse. The code calls
  them all sheds.
- **Refuge**: the nearest perch, tree or building center to a cat, as picked
  by `refuge()` in `src/sim/weather.js`.

## How it works today

- `refuge()` returns the nearest one, however many cats are there. Cats use it
  for beds, naps, shade, rain and escape.
- Every cat that picks a building walks toward its center, even in a warehouse
  of 200 x 120 px.
- The only limit is for sleeping beside a friend: a cat does not join one that
  already has 4 sleeping cats around it. That makes groups of 5. It does not
  apply at refuges.

## What was measured

8 maps x 6 years at the default settings
(`results/cat-stacking-2026-12-24/`), mean ± standard error over the maps.

| Share of cats in a group of | 5 or more | 10 or more | 20 or more |
|---|---|---|---|
| Sleeping cats (counting sleepers) | 41% ± 2% | 16% ± 2% | 2% ± 1% |
| Awake cats (counting all cats) | 19% ± 1% | 9% ± 1% | 2% ± 1% |

- **Where:** of the sleepers in groups of 10 or more, 73% ± 9% were at a
  perch, 9% ± 6% at a tree, 9% ± 5% in a building and 6% ± 4% in a cat house.
  Bowls had under 1%.
- **How often:** some group reached 10 cats on 94% ± 2% of days.
- **On top of each other:** 20% ± 1% of cats were within 1 px of another cat.

**Is there room to spread out?** Often, but not always. Counting perches, trees
and building centers at least 16 px apart, on 8 maps per landscape at the
start:

| Landscape | Spots on the map, median | Spots within 250 px of a cat's home, median | Same, the worst-placed 10% of cats |
|---|---|---|---|
| Suburban edge | 61 | 16 | 2 or fewer |
| Old city | 49 | 10 | 5 or fewer |
| Farmstead | 30 | 7 | 0 |
| Industrial lot | 21 | 5 | 1 or fewer |

Maps averaged 61 to 131 cats. At 2 cats each, 21 spots hold 42 cats, so in
Industrial lots the warehouses have to take more. This is why decision 2
matters.

## What the sources say

| Question | Finding | Source, and what was read |
|---|---|---|
| Do cats sleep alone or together? | In a farm colony with a core of 4 to 5 cats, cats were asleep alone in 31.7% of observations and in bodily contact with others in 16%. The one described as preferring company slept near one other cat in 43.1% and near several in 24.9% | Macdonald et al. 1987 (Church Farm), as reported in Vitale 2022, *Animals* 12:126, [PMC8749887](https://pmc.ncbi.nlm.nih.gov/articles/PMC8749887/). Read the review, not the original |
| How much do shelter cats keep apart? | Of 259 cats in rooms of 2 to 8, 42% were never seen within a body length of another | Suchak et al. 2016, *Pet Behaviour Science* 2:24-33, [article](https://journals.uco.es/pet/article/view/5186); results read |
| Who rests close together? | Cats lie in contact with chosen partners, even in extreme heat, so it is not only for warmth | Crowell-Davis et al. 2004, *J Feline Med Surg* 6:19-28, [PMC10822437](https://pmc.ncbi.nlm.nih.gov/articles/PMC10822437/); excerpts read |
| How many fit in an outdoor shelter? | Room for 3 to 5 cats; about 2 x 3 ft, 18 in high | [Alley Cat Allies](https://www.alleycat.org/outdoor-cat-cold-weather-tips/) winter advice; excerpts read. Advice, not a study |

**Not found:** a count of how many cats lie together in a large outdoor
colony, or on one fence or in one tree. The Church Farm colony was too small to
show a big group. So the 5 rests on shelter advice and the 2 is a guess.

## Decisions

### 1. The limit

- **A. 2 cats at a perch or tree, 5 in any other group.** 5 is the top of the
  shelter advice and matches the sim's own rule for friends. 2 is my guess for
  a fence top or a tree fork.
- B. 5 everywhere. Simpler, and gentler where spots are few.
- C. 3 everywhere. Closer to the farm data, but breaks up friends' piles.

Recommendation: **A**. Nursing mothers and kittens still with their mother are
never turned away and do not count.

### 2. Big buildings

- **A. Cats pick a free place inside the building**, not its center. A shed or
  a warehouse then holds several groups of up to 5. A cat house (22 x 16 px)
  holds one.
- B. Keep the center, so every building holds 5 cats.

Recommendation: **A**. With B, a warehouse would hold as many cats as a cat
house.

### 3. When a spot is full

- **A. Try the next nearest within the same distance as today** (120 px for a
  nap, 250 for a bed, 300 for rain or shade). If all are full, a cat going to
  bed sleeps at home, and a napping cat skips the nap.
- B. A higher-ranked cat can push a lower-ranked one out. Cats do yield resting
  places, but this adds a new kind of contest.

Recommendation: **A**. A cat checks when it chooses and again when it arrives,
because others may have got there first.

### 4. When safety matters more

- **A. Two exceptions.** A cat fleeing a predator goes to the nearest refuge,
  full or not, and has to move on before it naps. In rain, if every spot and
  the woods are out of reach, a cat squeezes into the nearest one.
- B. No exceptions. Some cats would be caught or soaked for lack of room.

Recommendation: **A**. It keeps the limit from killing cats.

### 5. Lying on top of each other

- **A. Cats at one spot lie a few px apart**: each picks a place at least 6 px
  from the others, close enough to touch and to count as a pile.
- B. Leave positions alone. Five cats could still be drawn as one.

Recommendation: **A**. On a perch the places must stay within 7 px of its
center, or the cat no longer counts as up high.

Bowls are left out. They are not where the piles are, and rank and fights
already limit who eats.

## What it could change

- **Illness.** Cat flu and FeLV can pass between cats within 14 px. A pile of
  36 cats has 36 x 35 / 2 = 630 pairs. Split into seven groups of 5 and one cat
  alone, it has 70. Infections will not fall ninefold, since most cats are not
  infected and big piles are a small share of the day.
- **Friendship and warmth.** Cats that sleep close become friends and save a
  little energy. Smaller groups mean fewer friends, so perhaps more fights.
- **Predators.** More cats may sleep at home in the open, where a coyote can
  reach them. This is the main risk to cat numbers.

## How it would be tested

1. Build it on a copy. Repeat the pile measurement on the same 8 maps. The aim
   is almost no groups above 5, apart from the exceptions.
2. Run the 32-map Default test (about 15 minutes), paired with the current
   version. Compare cats, illness deaths, predator deaths, fights and time
   spent wet.
3. Report to Cho, and only then put it in the sim.

It is best done before the 100-map run, because it will probably change the
numbers.

## What came of it

**2026-12-24, Cho's answer: build and test the recommended version** (option A
everywhere) on a copy, then, after the results, put it in the sim.

- Sleeping cats in groups of 10 or more fell from 16% to 1%, and average cat
  numbers did not clearly change (+0.8 ± 3.5).
- There was less FeLV and cat flu, but more adults left because of hunger.
- The big groups that remain are mostly litters, because several mothers can
  nest at the center of the same building.

Numbers: `notes/2026-12-24-cats-sharing-a-spot.md`.

**2026-12-25, litters.** At most 2 litters now share a nest, and only if their
mothers are related or friends (`notes/2026-12-25-litters-per-nest.md`).

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. Every
group share, the room table, and the pair arithmetic came out the same. The text above is left as it
was written, so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/cats-sharing-a-spot/`.

1. **The test's own target was met, but the note does not say so.** The aim was almost no groups
   above 5. Sleepers in groups of 6 or more fell from 34.3 ± 2.4% to 4.9 ± 2.4%, and to 0.8 ± 0.5%
   without mothers and their kittens. It is uneven: some group still reached 10 cats on 34 ± 13% of
   days (94% before), and on one map on 95%.
2. **Time spent wet was planned as a comparison and never measured,** so the rain exception in
   decision 4 is untested.
3. **The risks named above were checked, and the result is missing here.** Predator deaths did not
   clearly change (their share of deaths +0.013 ± 0.015). Fights rose from 1.83 to 2.34 per
   adult-year (+0.51 ± 0.14), and play bouts fell from 211 to 133.
4. **"In short" joins two measures.** The 16% counts sleeping cats. "Nearly every day" (94%) counts
   groups of cats awake or asleep, nest kittens included. How often sleeping cats alone form such a
   group over 6 years was not measured.
5. **"Mostly alone or in small groups" goes beyond the source.** At Church Farm cats slept alone on
   31.7% of scans and in contact on 16%, and the review gives no group sizes.
6. **The illness example uses the wrong limit.** Most big groups were at perches and trees, where
   the limit is 2. There 36 cats make 18 pairs, not 70, so the example understates the drop.

**Changed since:** a stressed cat that is hiding skips perches and looks up to 400 px away
(2026-12-30).

**Not verified:** Macdonald 1987 and the full text of Crowell-Davis 2004.
