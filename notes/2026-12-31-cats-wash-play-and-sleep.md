# Cats have eyes, and can be seen to wash, play, eat, and lie down

Requested by Cho in Clowder City, the game built on this simulator
([ticket 44](https://github.com/choyun1/clowder-city/issues/44) there, phase 4). Only the drawing changes. The
colony behaves as before, and no number the simulator reports changes. Written with AI help and under review.

## What changed

- **Eyes.** Cats on the map have eyes in the color of their portrait. How far apart they are, their slant,
  size, and shape, and how far they are from the nose follow the portrait too. They are closed in sleep.
- **Washing.** A cat sits, licks a paw, wipes its face with it, and then licks its side. When two cats
  groom each other, one licks and the other holds still with its eyes closed. This replaces the small white arc
  by the head, which is still drawn where cats are too small to see them wash.
- **Playing.** A cat leaps over the last stretch to its leaf, or to the cat it chases. If it stands by its
  toy, it bats at it with its paws, and now and then crouches and wiggles.
- **Lying down.** A cat turns around once before it curls up. It goes down in steps to rest on tucked
  paws or to lie flat. Asleep, it breathes, and now and then the tip of its tail twitches. When it wakes, it stretches,
  unless something has scared it or it walks off at once.
- **Eating.** A cat lowers its head and chews for as long as its meal lasts. Most meals last only a step or a few
  steps today, so this can hardly be seen.

The sample that Cho approved also had a cat roll onto its side in play. That is not drawn, because two
cats that play here never stop: one always runs after the other.

## How it works

Each pose is now a list of numbers (`CatShape` in `src/ui/cat-looks.js`): where the trunk, head, tail, and legs are, and
whether the eyes are closed. A cat goes from one pose to another by mixing the two lists. If it is interrupted, it
starts from the shape it has at that moment. The poses in which cats sleep have the same numbers as before.

What a cat does is read from the colony's state (`doingOf`). The rest is kept outside that state, as with
the walk, and draws nothing from `SR`. Everything goes by the time on the screen and stops while the colony is paused.

A cat that stands, walks, or sleeps is still copied from kept pictures. A sleeper has two, its body and
its head, so that only the body breathes. A cat that washes, plays, or changes its pose is drawn anew
each time. As with the walk, none of this happens on larger maps, where cats are small
(`catView.smallestWalker`).

The poses and times were set by eye. Cho looked at a moving sample with them and approved it on 2026-12-31. The eyes
are 40% larger, for their head, where half the width of a cat is 6 px of the page or less, and less so up to 18 px. Cho
saw the 40% in the sample; the two widths are guesses.

## Time to draw

Time to draw the whole map once, in milliseconds, on Old city with seed 1001, with two steps between drawings. Each
number is the median of 30 drawings, and each version ran twice, so there are two numbers. This was headless Chromium
without a graphics card. A real computer will give other times. The times wait until the picture is
finished, so they are longer than those in `2026-12-31-cats-walk.md`.

| Cats | Screen | Before | After |
| --- | --- | --- | --- |
| 38 | ordinary | 5.5, 5.5 | 7.2, 7.2 |
| 146 | ordinary | 12.2, 12.0 | 15.8, 15.4 |
| 325 | ordinary | 25.1, 25.3 | 33.1, 31.3 |
| 38 | sharp | 13.1, 13.5 | 14.1, 14.0 |
| 146 | sharp | 28.8, 28.6 | 31.7, 30.0 |
| 325 | sharp | 62.0, 60.2 | 68.1, 66.9 |

"Ordinary" is a window 1,400 px wide, and "sharp" is one 1,920 px wide with two device pixels per pixel. The map takes
1 to 2 ms longer with 38 cats, and 6 to 8 ms longer with 325.

## Checks

- Replay test (`trace.mjs check`): all 33 golden traces match, with no new recordings. Those runs never draw.
- Smoke test: no errors. Its drawing check ends in the same state with drawing on and off. Step 12 now also checks
  that a cat's picture keeps changing while it lies down, breathes, stretches, plays, and eats, that it looks different while it
  washes, and that a sleeper holds still while the colony is paused.
- Fuzz test: `stalled` six times. The page from `main` before this change gives the same six.
- No kept picture of a sleeper is cut off at its edge: 2,128 pictures of the cats of 8 seeds were checked.
