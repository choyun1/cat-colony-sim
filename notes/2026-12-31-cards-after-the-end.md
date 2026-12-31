# The cards for followed cats and other animals no longer say wrong things

Bugs 8 and 9 of the bug hunt of 2026-12-31. Made with AI help and under review.

**A cat that left was said to have died.** The card of a followed cat (Cats tab) said "Died on day N" for every
ending except adoption, also for a cat that left the area or was removed by animal control. The diary under it
had the right reason. The card now uses the same words as the card for other cats that are gone: "Left the area",
"Removed by animal control", or "Died (hit by car)", with the day.

**A card stayed open after a restart.** The small card about a neighbor, animal, or person stayed on the map after
Restart, Generate map, or a batch, and described something from the run before. It now closes.

**Checks.** `tools/smoke.mjs` has a new part 8 that lets two followed cats go and reads their cards, then opens a
neighbor's card and restarts. On the page before this change it reports both bugs. Only the page changes. The
simulation is unchanged, and the replay traces still match.
