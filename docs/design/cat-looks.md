# Give each cat a look of its own

Status: accepted by Cho on 2026-12-31 and built in PR 171. Written with AI help and under review. Ticket: [#166](https://github.com/choyun1/cat-colony-sim/issues/166).

## In short

The map draws one figure for each coat, so two brown mackerel tabbies look the same. On the Suburban
edge map with seed 1001, 11 of the 38 cats at the start are brown mackerel tabbies. The panels
about a cat have no picture of it. Clowder City, the game that uses a copy of this simulator, already
draws each cat with its own head, ears, eyes, markings, and tail, and Cho is happy with how
those cats look.

This note proposes to move that drawing here, for the map and for portraits in the panels, so
that both projects use one version of it. How cats behave does not change. Drawn the way the game
does it, the map takes about twice as long to draw. Keeping a small picture of each cat and reusing
it removes all of that cost on an ordinary screen, and about 70% of it on a sharp screen with one
colony.

![Four rows of the same 12 cats: as the map draws them now, as proposed with the collar, as proposed without it, and their portraits](cat-looks/looks.png)

The top row shows the first 12 cats of that map as they are drawn now. The next two rows show the same
cats in the proposed drawing, with and without the collar. The last three cats in each row are in
the three sleeping poses. The bottom row shows their portraits.

![The same piece of the map, drawn as now, with the new drawing, and with kept pictures](cat-looks/map-size.png)

This is a piece of the map at its normal size.

## Terms

- **Look**: what stays the same about a cat for life and is decided by chance, such as the shape
  of its head and where its white patches are. Colors and pattern come from the coat, which its genes
  decide.
- **Collar**: the colored band that shows a cat's personality type on the map.
- **Kept picture**: a small image of one cat in one pose, drawn once and then only turned and
  moved. A new one is made when something that shows changes: the cat's pose, weight, age group, ear
  tip, or marks, the collar switch, or the map's size on the screen.
- **Golden traces**: recorded fingerprints of whole runs. If one cat moves differently, they no
  longer match.
- **Map size**: the page's setting from 1 to 5. At 3, the map has 3 x 3 colonies.

## What was measured

I put the game's drawing into a trial copy of the simulator (version `32b2765`, with the game at
`73cddb2`). The trial copy and all scripts are in the project files, in
`diagnostics/cat-looks-2026-12-31/`.

**Time to draw the whole map once,** in milliseconds, as the median of 12 to 15 drawings on the Old
city landscape with seed 1001 (`time.mjs`). The page draws 30 times a second, so it has 33 ms for each
drawing and for the simulation steps in between.

| Map size | Cats | Screen | Now | New, as in the game | New, kept pictures |
| --- | --- | --- | --- | --- | --- |
| 1 | 36 | ordinary | 4.0 | 7.6 | 3.4 |
| 2 | 143 | ordinary | 6.9 | 16.9 | 5.5 |
| 3 | 324 | ordinary | 16.3 | 39.6 | 10.5 |
| 3, most cats allowed | 1,077 | ordinary | 40.4 | 97.8 | 22.4 |
| 1 | 36 | sharp | 7.8 | 13.0 | 9.3 |
| 3, most cats allowed | 1,077 | sharp | 57.5 | 147.1 | 53.3 |
| 4 | 575 | ordinary | 3.2 | 3.7 | 3.1 |

- "Ordinary" is a window 1,400 px wide. "Sharp" is one 1,920 px wide with two device pixels per pixel.
- At map size 4 and 5 in these windows, cats are drawn as plain dots, so the
  drawing of cats does not change there. The small differences in that row are noise.
- The kept pictures were already made when the timing began. Making all of them at once, at the start or
  after the window changes size, took 32 ms for 36 cats on a sharp screen, 79 ms for 324 cats on an
  ordinary one, and 290 ms for 1,077 cats on a sharp one. The reviewer measured this once each, with
  pictures 1.5 times as wide and high as proposed here.
- This was headless Chromium without a graphics card. A real computer will give other times, and
  perhaps other ratios. I have not measured one.

**Drawing does not change a colony.** I ran one day on two maps (Farmstead with seed 1001, Old city with
seed 1002) with the drawing off, with the new drawing after every step, and with kept pictures. The
state at the end was identical in all three (`check.mjs`). Three of the golden traces (`farm`,
`city`, and `noki-meko`) also match. Those runs never draw, so they show only that adding the code
changed nothing. The full set still has to run on the finished version.

## Decisions

### 1. How the two projects share the code

- **A. The drawing moves here,** into a new file `src/ui/cat-looks.js`, and the simulator's own `draw()`
  uses it. The game gets it the next time it copies in the simulator, and deletes its own version.
- **B. The file is copied into both projects.** This is less work now, but every later change has to be
  made twice.

*Recommended: A.* The game needs five things of its own, so the file lets a page replace them:

1. how a look is chosen, so that cats in existing games keep theirs;
2. marks of a cat's life, such as a nicked ear, which only the game keeps track of;
3. whether the collar shows;
4. whether open wounds show, since the game hides them;
5. the age at which kittens' eyes change color (decision 7).

With A, the game's cats are drawn in the right order again. Today they cover cars and the dust clouds
of fights. The change in the game itself is separate work in its repository.

### 2. Where a look comes from

- **A. From the map's seed, the batch run's number, and the cat's number,** with random numbers of
  its own. The same map always gives the same cats. The look is worked out when a cat is first drawn and
  is kept outside the colony's state, so no golden trace has to change.
- **B. From the colony's own random numbers.** This would change every later event in every run.
- **C. From genes,** so that kittens resemble their parents in more than their coat. This would need
  new genes in the simulation, new golden traces, and sources for how such traits are inherited.

*Recommended: A.* C could be a ticket of its own.

### 3. How the map stays fast

- **A. Draw every cat anew each time,** as the game does. This is the simplest, at 1.7 to 2.6 times
  the time of today in the table above, leaving out the row with dots.
- **B. Kept pictures.** With an ordinary screen this was faster than today at every size. On a sharp
  screen with 36 cats it was slower than today, 9.3 ms against 7.8.
- **C. Fewer details when the map is small on the screen.** This would help large maps but not a map of
  one colony. I did not build or time it.

*Recommended: B.* It adds about 25 lines and some memory. My estimate is about 45 kB for each adult
cat on a sharp screen with one colony, so under 2 MB for 36 cats. In the picture above, I can see no
difference between A and B.

### 4. The collar

- **A. Keep it, on by default, with a switch on the page** next to the other map buttons, remembered
  between visits.
- **B. Keep it and let only the game turn it off,** with no switch on the page.
- **C. Drop it from the map.** Personality types would then show only in the panels and overlays.

*Recommended: A.* The page's color key explains the collars, and its charts use the same colors. The
new figure hides part of the neck, so the collar sits a little farther back than now. A curled-up cat
has a real collar instead of today's dot.

Hiding the collar is not enough to hide the types. At map sizes 4 and 5, each cat is a dot in its
type's color, and the key under the map explains the colors. So with the switch off, I would draw
the dots in the color of the coat and hide that key.

### 5. Which panels get a portrait

- **A. The three that are about one cat:** the pane that opens when you click a cat, the cards of
  followed cats, and the card of a followed cat that has died or left.
- **B. Those, and the small name buttons in the family tree.** One tree can have dozens of buttons. The
  portraits would be about 26 px wide, and the game's own note says that two black cats still look
  much alike at that size.
- **C. Only the pane.**

*Recommended: A,* at about 64 px, with a border in the color of the cat's personality type. The
portraits show a cut ear tip after neutering, and full cheeks on an unneutered tom. The border belongs to the
simulator's panels, so the game does not get it.

The portrait code needs one fix. It names a hidden part of each picture after the shape of the head.
When the same cat has two portraits on the page and the first is in a closed panel, the second loses its
clipping, and its stripes and patches run outside the head. Each portrait will get a name of its own.

A card for a dead cat needs its coat, and the archive keeps only the coat's name. The coat can be
remembered beside the archive, outside the colony's state, as the generation numbers already are.

### 6. Followed cats, and Noki and Meko

Followed cats keep their own look, their yellow ring and name, and their larger size.

Noki and Meko have fixed coats, but by decision 2 their faces would differ from map to map.

- **A. Give each a fixed look, drawn from photos of the real cats.** Single features can still be changed.
- **B. Let their looks differ by map,** like those of all other cats.

*Recommended: A.* Cho sent photos on 2026-12-31, and the picture below shows looks that I set by hand from
them. The photos are not in this repository. Cho then asked for more triangular heads, chose the milder
of two versions for both cats, and said that the marking on Noki's cheeks made the face look hollow. So
the drawing gets two optional values that only these two looks use: how much the face narrows below the
eyes (both cats), and thin stripes on the cheeks in place of the swirl of a classic tabby (Noki).

- **Both** have tall, wide-set ears, a face that narrows to a small chin, short fur, a pink nose, and a long tail.
- **Noki** has gray-green eyes and a white muzzle and chin. The drawing shows a cat from above, so
  Noki's white chest does not show, and the white legs show only when Noki lies stretched out.
- **Meko** has amber eyes with wide pupils, thin stripes on the forehead, and closely spaced stripes on the body.
  The rings on Meko's tail and legs are missing, since the drawing gives every cat a plain tail and
  plain legs.

![Noki and Meko, each as a portrait and in four poses on the map](cat-looks/noki-meko.png)

### 7. Kittens' eyes

The game gives kittens blue eyes until they count as grown, at 0.45 of a year (18 days here), so that
their eyes do not give away when a mother can be trapped. The simulator hides nothing.

- **A. Blue until weaning,** at 0.16 of a year (6.4 days here, or about 8 weeks of a real year). The game's
  note cites [Catster](https://www.catster.com/kittens/when-do-kittens-eyes-change-color) for eyes
  that start to change at about 7 weeks. I have not read that page myself.
- **B. Blue until grown,** as in the game.

*Recommended: A.* It is closer to that source, and the pane also says "kitten" only until weaning. The
game can keep B. Only the eye color changes at weaning. The head and body stay small until 0.45 of a
year, as the body does now.

### 8. Rings on tabbies' tails and legs (added 2026-12-31)

Setting Noki's and Meko's looks from photos showed that the drawing gives every tabby a plain tail and
plain legs. The photos show rings on Meko's tail and legs.

- **A. Rings for every tabby,** in the color of its stripes: on the tail, and on the legs when the cat
  lies stretched out. Cats with white have white legs, so they get rings on the tail only.
- **B. Rings for Meko only.**

*Recommended: A.*

## What came of it (2026-12-31)

Cho accepted all of the recommendations, and all are built in PR 171. The note
`notes/2026-12-31-cat-looks.md` has the checks and the new times. They differ from the trial's in one
way: on a sharp screen, the new drawing is slower than the old one at the top speed, because more pictures
are remade.

![Twelve cats without and with collars, their portraits, and Noki and Meko in four poses, as built](cat-looks/built.png)

- **1, sharing:** `src/ui/cat-looks.js`, with the five replaceable things in one object, `catView`. Clowder
  City does not use it yet.
- **2, 3, and 6:** as recommended.
- **4, the collar:** the button is named Collars and sits under the map, beside Low power.
- **5, portraits:** as recommended. The border keeps the color of the type when the collars are off,
  since the panel names the type anyway.
- **7, eyes:** blue until weaning. I still could not open the Catster page.
- **8, rings:** on all tabbies. A kitten or a cat seen from far away has them too, though they are hard to see.

## What stays as it is

- How cats behave, and every number the simulator reports.
- The sizes of cats on the map, and how grass and trees fade them.
- People, dogs, and wild animals.
- Marks from old wounds. The simulator keeps no record of a healed wound, so they stay in the game.

## How it would be checked

1. All golden traces match without new recordings.
2. The smoke test's drawing check gives the same state with drawing on and off.
3. A new smoke test step checks that the same map gives the same looks twice, that the three panels
   show a portrait, that a followed cat's card is still right after its pane was opened and closed,
   and that the collar switch works on figures and dots.
4. The time to draw is measured again on the finished version, also at high speed, when more pictures
   are remade for each drawing. Cho tries it on a real computer.
5. Type checks and formatting pass. `cat-looks.js` is type checked, as it is in the game.

The help text on coats and collars, and `src/README.md`, change in the same pull request.

## What came of it

**2026-12-31, later:** awake cats step with their paws, sway their tails, and turn smoothly. Their kept picture now holds
only the body and head (`notes/2026-12-31-cats-walk.md`).

## What a review found

A second Claude, given only this note, its sources, the code, and the trial copy, tried to break it on
2026-12-31. This is still Claude checking Claude and does not replace Cho's own review. It
found nine points. All are fixed above, and none is disputed:

1. The same cat's portrait breaks when it is on the page twice (decision 5).
2. The kept pictures had 1.5 times the width and height they needed, which made them slower on a sharp
   screen. The trial copy now uses the screen's own resolution, and the table and the picture of the map
   were made again.
3. "In short" said that kept pictures remove "most or all" of the cost, without saying on which screen.
4. The range of slowdowns did not match the table.
5. Turning the collar off left dots in the types' colors on large maps (decision 4).
6. The game also needs its own age for the change of eye color (decision 1).
7. The time to make the pictures was not mentioned.
8. The list of what makes a new picture necessary was not complete.
9. The golden traces never draw, so they say little about drawing.

It could not check the times on a real computer or the page on kittens' eyes.
