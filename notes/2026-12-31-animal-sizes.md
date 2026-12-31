# A page can draw the animals smaller

Only the drawing changes. The colony behaves as before, and the simulator's own page looks as before.
Written with AI help and under review.

## What changed

Clowder City, the game built on this simulator, draws people beside the cats. Cho found the cats almost as
large as a person there and asked for cats at about two thirds of the size then proposed. `catView` in
`src/ui/cat-looks.js`, which holds what another page may replace, has three new numbers:

- `animalSize` is how large the map draws cats, the other animals except mice, bodies, leftovers, nests,
  and the saucers and puddles they drink from, against the usual size. It is 1 here.
- `mouseSize` is the same for mice, and `bowlSize` for food bowls and the water beside them. Both are 1 here.

Hearts, fight clouds, and speech bubbles keep their size, because smaller ones could not be read. Traps,
roads, and houses keep theirs too. When the map is so far out that animals are dots, nothing changes.

Only the size on the map changes. The distances at which animals meet, eat, and hunt stay the same.
