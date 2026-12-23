# How much food caretakers put out today

16 maps (4 landscapes x seeds 1001 to 1004) for 3 years at the default
settings, main at 456d239. For `docs/design/caretaker-food.md`.

- `measure-food.mjs`: watches the bowls every tick, without changing the sim.
- `summarize-food.py`, `summary.txt`: daily averages by landscape, season
  and colony size. Amounts are energy points. "Left before refill" is what
  was in the bowls when the first fill of the day came; "bowls empty" is the
  share of the time with less than 24 energy in both bowls together.
- The daily records are not kept here; run the script to get them again.
