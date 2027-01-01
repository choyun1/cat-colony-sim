# The other animals move, have eyes, and swoop

Requested by Cho in Clowder City, the game built on this simulator
([ticket 44](https://github.com/choyun1/clowder-city/issues/44) there, phase 5). Only the drawing changes. The
colony behaves as before, and no number the simulator reports changes. Written with AI help and under review.

## What changed

- **Dogs, coyotes, foxes, raccoons, opossums, and skunks** walk on legs that step as far as they travel, and turn
  smoothly. A dog gallops when it chases a cat, and lies down and pants when it rests. A raccoon feels about in its food
  with its paws. A fox creeps up on prey and leaps. A skunk turns its back on the cat it sprays and raises its tail.
- **Rabbits, rats, mice, and birds.** Rabbits hop. Mice and rats scurry. Birds hop and peck, and fly in an arc to
  where they land, or off the map. Before, a bird that flew was simply somewhere else in the next picture.
- **Hawks and owls** are drawn as birds and no longer only as a shadow. One dives, strikes, and carries off
  what it caught. Owls come at night.
- **Eyes** suit each species: upright slits for the fox, large eyes for the owl, and plain round dots for rabbits,
  rats, mice, and birds.
- **Rabbits are smaller:** a grown one is drawn at 1.1 and not 1.5 times the basic size. The 1.1 is a guess.

Cho asked for the owls, the swoop, the eyes, and smaller rabbits, and approved a moving sample of all this on 2027-01-01.
The poses and times were set by eye.

## How it works

The drawings are in a new file, `src/ui/animal-looks.js`, which Clowder City will use too. What an animal is seen to do is
read from the colony's state. What the drawing itself has to remember, such as how far a leg has stepped, is kept outside
that state, and nothing is drawn from `SR`. Everything stops while the colony is paused.

A swoop lasts 45 ticks, and the simulation takes the prey at the first of them. The strike is seen at the 22nd.
Until then the map still shows the prey, or the kitten, where it was taken. So for up to 22 ticks the map shows an
animal that the lists no longer count.

A skunk that only stamps its feet as a warning is not drawn, because the simulation has no such moment.

## Time to draw

Time to draw the whole map once, in milliseconds, on Old city with seed 1001 after 1,000 steps, with two steps between
drawings. It had 35 cats, 67 mice, rats, and birds, and two dogs. Each number is the median of 40 drawings, and each version ran twice.
This was headless Chromium without a graphics card. A real computer will give other times.

| Screen | Before | After |
| --- | --- | --- |
| ordinary | 7.0, 7.0 | 8.8, 12.0 |
| sharp | 18.0, 16.5 | 18.8, 18.1 |

"Ordinary" is a window 1,400 px wide, and "sharp" is one 1,920 px wide with two device pixels per pixel. The two
ordinary runs after the change differ by 3 ms, so the cost there is not known closely. Larger maps were not timed.

## Checks

- Replay test (`trace.mjs check`): all 33 golden traces match, with no new recordings. Those runs never draw.
- Smoke test: no errors. Its drawing check ends in the same state with drawing on and off. A new step (14) checks that
  each kind of animal keeps changing as it moves and holds still while the colony is paused, that a dog gallops, a
  raccoon eats, a skunk sprays, and a hawk swoops, and that prey is seen until the strike and not after it.
- Fuzz test: `stalled` eight times. The page from `main` before this change gives the same output.
- Pictures of events in Clowder City on two streets, looked at by Claude: a hawk and an owl catching something, a dog
  chasing and resting, a raccoon eating, a skunk spraying, a fox hunting, a coyote walking, a rabbit hopping, and a bird flying
  off. On this simulator's own page, Claude looked at eight swoops.
