# Buildings have front walls, sloped roofs, and moving shadows

**What changed.** The map was flat: a building was a rectangle of roof with
the same small shadow all day. Cho asked for a way to show that structures
are three-dimensional, compared pictures of three styles, and chose this one
(thread in the Clowder City project, 2026-12-31).

- Every building shows a front wall, with a door and windows where it has
  them. The wall takes its space from the lower edge of the rectangle that the
  building already covered, so nothing behind a building is hidden.
- Houses have roofs with four slopes, barns, sheds, and cat houses two, and
  warehouses flat ones. The map is drawn as if seen from above and a little
  from the front, so a ridge moves up the picture by its height: the back
  slope looks short and the front slope long.
- Buildings, single trees, fences, and walls cast shadows that point left in
  the morning and right in the evening and are longest when the sun is low.
  They are weaker in rain and gone at night. They always fall a little toward
  the viewer, which is a drawing choice and not where the sun would put them.
- As it gets dark, windows light up. This replaces the round glow on the
  caretaker's house. About 7 in 10 windows are lit, always the same ones.
- A cat resting where the front wall is drawn is shown up on the roof. Only
  the picture moves, by at most the height of the wall (7 to 19 px); the cat's
  place in the simulation, and where a click finds it, stay as they were.
- Food bowls have a rim, a front side, and a shadow, and food heaps up above
  the rim as they fill. Cho asked for this after seeing the buildings. The water
  beside a bowl, which was a flat blue spot, is a small dish drawn the same way.

All sizes and colors are choices by eye. The code is in `src/ui/buildings.js`.

**The simulation is unchanged.** No file in `src/sim/` was edited. The trace
check and the smoke test's drawing check are in the pull request.
