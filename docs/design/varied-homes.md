# Homes of different shapes and sizes

Status: built on 2027-01-01 and waiting for Cho's review. Cho asked for "more variation in building shapes and sizes",
"notably homes", and that the caretaker's house, which is the office in Clowder City, be "about the same size, but
maybe visually stand out in some other way". Claude chose among the other options below; Cho had not answered them
when this was written. Written with AI help and under review.

## In short

Every neighbor's house on a Suburban edge map looks the same: a box with a four-sloped roof, a door in the middle, and
a window on either side. They are all 80 to 96 px along the road and 54 to 62 px the other way.

This note gives homes ten shapes, more colors, and a wider range of sizes: 60 to 106 px by 48 to 70 px. On farms and
suburban edges the caretaker's house shrinks from 140 x 86 px to 96 x 66 px, and stands out by a bright blue roof,
white walls, and a sign with a paw print. To the simulation a home is still one rectangle. The shapes are made by
dividing that rectangle into parts when it is drawn, so nothing about where cats rest or where people walk has to
change. The sizes do change the map, so they can move the results.

## Terms

- **px**: the map's unit of length. A patch is 1000 x 650 px.
- **Home**: a neighbor's house (`sheds` of kind `house` in a patch's layout), found only on Suburban edge patches.
- **Ground rectangle**: the rectangle that a building covers. A cat can rest anywhere inside it.
- **Part**: a piece of a home with a wall and roof of its own, such as a garage, or a patio.

## Decisions

### 1. How a home gets corners

- **A. Divide the rectangle into parts when drawing it (built).** An L-shaped house is a main house, a wing that comes
  forward, and a patio in the corner between them. Parts do not overlap. A cat that rests on a part with a roof is
  drawn on that roof. One that rests on a patio or a porch is drawn on its floor.
- **B. Two rectangles in the simulation.** A wing would be a second entry in `sheds`, of a kind of its own so that it
  brings no second neighbor. The patio would then be open ground. Cats would get more places to choose from, because
  each rectangle counts as one, and every rule that lists kinds of building would have to be checked.
- **C. Real outlines in the simulation.** Every rule that asks whether a place is in a building would have to change.
- **Why A:** it looks the same as the others on the map and leaves the rules alone. B is the one to take if the limit
  below turns out to matter.

The limit of A is that the patio of a neighbor's home counts as indoors, as that corner did when the house was a plain
box. A cat there is in plain view, yet it is sheltered from rain, safe from hawks and owls, and out of sight for
stress, and a mother can have her litter there. In a short trial 7% of the times that cats rested in a home, they were
on a patio (608 of 8,755 samples, seeds 1001 to 1004, measured by the reviewer of this note). People in Clowder City
walk around the patio. A home with a garage or a side wing also leaves a strip of lawn behind it, about a fifth of the
home's depth, that counts as indoors. The caretaker's house gives no shelter in the simulation, before or after this
change, and neither does its patio.

### 2. Sizes

- **A. Keep today's sizes.** The simulation would not change at all.
- **B. Vary them (built).** Along the road a home is 60 to 106 px, and 48 to 70 px the other way, drawn evenly. Where
  that would bring it within 12 px of the caretaker's house or another home, it is made narrower or less deep, but
  never under 44 px. That is not always enough: on seeds 1 to 600, 6 pairs of a home and another building are still
  closer than 12 px, where 176 were before.
- **Why B:** Cho asked for sizes. 106 px leaves room for the side fences, which run 62 px from the middle of the
  house. The sizes are choices by eye.

Each home still takes two random numbers for its size and one for its color, as before, so most maps keep their homes
in the same places.

### 3. Taller homes

Homes with two floors have a front wall 25 px high instead of 15, and the roof gets that much less. They hide nothing
behind them. Cho turned down buildings that rise over the ground behind them on 2026-12-31, because cats would be
hidden under the roofs.

### 4. The caretaker's house

- **A. Keep it the largest building.** Cho turned this down on 2027-01-01.
- **B. The size of a home, with its own colors and a sign (built).** At 96 x 66 px it is within the range of the
  homes. Its roof is a brighter blue than any home's, and the gable of its wing carries a round yellow sign with a paw
  print.
- In the old city and on industrial lots it keeps its size and its look. It is an apartment building or one of several
  large buildings there, and nobody asked to change those.

Only the picture and the room that homes leave around it follow the new size. Rules that use distances from the middle
of the house are as they were: nothing else is built within 80 px of it, rats and the caretaker start at the same
places in front of it, and mice that shelter along its wall in winter stop about 22 px short of it.

### 5. Which home gets which shape

The shape follows from the home's size and its place along the road. Small homes are cottages or have two floors, and
only homes of 90 px or more can have a garage at the side. A home never repeats the shape of the one before it along
the road. The choice uses no random numbers of the simulation.

## What was measured

`tools/home-sizes.mjs` built the same 60 Suburban edge maps (seeds 1001 to 1060) with the version before (commit
8544c59) and with this one, and compared their homes.

| | Before | After |
|---|---|---|
| Homes, all 60 maps together | 484 | 486 |
| Mean ground rectangle of a home | 5,105 px² | 4,908 px² |
| Smallest gap between a home and another building | 2.8 px | 12 px |
| Homes that reach onto a road | 0 | 0 |

On 42 of the 60 maps every home kept its place, and on 41 of those the trees, bowls, and sheds did too. On the other
18 a home of another size fit where one had not, or the other way round, and what was placed after it moved as well.

In the 32-map test, the 24 maps without neighbors' homes came out identical. On the 8 Suburban edge maps no measure
clearly changed, but 8 maps can only rule out large changes (`notes/2027-01-01-varied-homes.md`).

## The review

A fresh agent reviewed this note and the code, before the caretaker's house was made smaller. That is still Claude
checking Claude.

- **Fixed:** cats on wings and garages were drawn across the front wall; the claim that neighbors differ more often
  than chance was false, so a home now never repeats the shape before it; the gap of 12 px and the smallest size were
  stated as certain; the cost of the patio was understated; and two rectangles were missing among the options.
- **Noted:** `tools/copy-simulator.mjs` in Clowder City lists the drawing files by name, so it needs `home-shapes.js`.
  Three quarters of the maps in the 32-map test have no neighbors' homes, so the Suburban edge maps are reported by
  themselves.
- **Still disputed:** nothing.

## What is left out

- Garden sheds, barns, warehouses, and the buildings of the old city keep their looks.
- The door that is drawn is not always in the middle, but neighbors in the simulation still come and go at the middle
  of the front edge.
