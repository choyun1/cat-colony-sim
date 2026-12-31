# Trees stand up, and the land has more detail

**What changed.** Trees were circles seen from straight above, next to houses
that show their front walls. Streams and roads were bands with sharp corners,
and grass was one color with oval spots. Cho asked for a better look for the
woods, fields, river, and roads, compared pictures of three looks, and chose
this one (thread in the Clowder City project, 2026-12-31).

- Trees show their trunks and are seen from the same direction as the buildings.
  They have clumps of leaves in summer and autumn and branches in winter. Trees
  that keep their leaves are firs, except in the Mediterranean, Gulf South, and
  Desert Southwest climates, where they are leafy trees.
- The trees of the woods keep clear of water, roads, footbridges, and buildings.
  Before, the stream was painted over them. The simulation knows only the
  outline of the woods, which has not changed.
- Open ground has tufts of grass and small flowers. Lawns have softer edges, and
  lawns that overlap are mowed as one. Overgrown lots and hay meadows have tall
  grass, and the grain field has grain that comes up in spring and is cut to
  stubble at the harvest.
- Streams, ditches, and ponds have muddy banks, ripples, stones, and reeds.
- Roads bend smoothly and have curbs, edge lines, and cracks. Farm lanes are dirt
  tracks with ruts, and the streets of the old city are cobbled.
- No shadow falls on the crown of a single tree. Since the change to buildings
  earlier the same day, a tree's own shadow had darkened part of its crown.

**What this means for reading the map.** Streams and roads are drawn with their
corners rounded off, so at a corner the picture can be a few px from the line
that the simulation uses. The top of a standing tree is drawn over the ground
behind it, but cats are drawn after trees, so no tree hides a cat.

All sizes and colors are choices by eye. The code is in `src/ui/trees.js` and
`src/ui/land.js`.

**The simulation is unchanged.** No file in `src/sim/` was edited. The checks
are in the pull request.
