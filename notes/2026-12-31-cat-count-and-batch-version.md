# The fuzz test checks that the cats add up, and batches name their version

Tickets #155 and #154. Made with AI help and under review. Only `tools/` changed: the simulator page is the same
file as before, so nothing about how cats behave has moved.

## The cats must add up (`tools/fuzz.mjs`)

**What it checks.** After every simulated day, the living cats, on the map or away at the vet or for neutering, must
equal the cats at the start, plus those born, arrived, and abandoned here, minus every death and exit in the tallies
by cause (`S.adD` and `S.kD`). If they do not, the test reports `cats-do-not-add-up` with the day and the numbers.

**Does it find real errors?** It was run on older versions with a known counting error, on the maps where each was
first seen, with the default settings:

| Version | Map | Days | What the check reported |
|---|---|---|---|
| Before `bcdf043` (a death counted twice) | Suburban edge 1041 | 260 | day 253: 40 cats expected, 41 found |
| `bcdf043` (that error fixed) | Suburban edge 1041 | 260 | nothing |
| `3f06f86` (a dog kills a cat away at the vet) | Old city 1035 | 160 | day 150: 114 cats expected, 113 found |
| Now (that error fixed) | Old city 1035 | 160 | nothing |

It also reported each of four errors put into copies of the page on purpose (Suburban edge 1001, 40 days): abandoned
pets not counted, one kitten per litter not counted, arrivals counted twice, and cats that leave not counted.

**The simulator now:** no counting error in the 16 fuzz runs of 20 days, nor in Suburban edge 1001 (40 days),
Farmstead 1001 and Industrial lot 1001 (80 days each), and Old city 1035 (160 days).

**What limits it.** Both known errors were rare: each showed on 1 map of 200 over 10 years. The fuzz test covers 16
maps for 20 days, so it can easily miss an error that rare. It will catch common ones soon after they are made. The
results page still checks the same sum at the end of every map of a large batch. Two opposite errors on the same day
cancel out and are missed.

## Each batch line names the version (`tools/batch.mjs`)

**What changed.** Every line has a new field, `version`: the start of the SHA-256 hash of the simulator page, and the
oldest commit git finds with exactly that page, for the reader. `run` stops before running anything if the output file
has a line from another version, or one without a version. `compare` prints the version of each batch, and stops if
one file holds several.

**What this means in practice.**

- A batch made before today cannot be extended, because its lines do not say which version made them. It can still be
  compared.
- Any change to the page counts as another version, even one that changes only its text. That is stricter than needed,
  but the script cannot tell which changes are harmless.

**What it does not cover.** `run` still skips a finished map without checking that its settings and number of years
are the same. `tools/steady-neutering.mjs` has its own output file, and does not record the version.

**Checks.** On short runs (1 day per map): resuming on the same version runs only the missing map. Another
version, a file without versions, and a file with only some versions are each refused, and the refused `run` leaves
the file as it was. Comparing two older batches from `results/` works as before. The fuzz test reports only `stalled`, the known
kind, 8 times (8 before). The replay check and the smoke test were not run, because the page did not change.
