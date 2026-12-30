# Public text reviewed against the working rules

**Why.** Cho chose to review everything against his working rules, in stages. This is stage 1: the
README files, the glossary, `docs/SOURCES.md` (commas only), the simulator's page, and the results
page. Only text changes; the colonies play out as before.

**Style.** Lists of three or more have a comma before the last "and" or "or". Chart captions and
info cards are full sentences instead of fragments such as "Line: the middle map". A help topic no
longer repeats its title as its first words.

**Statements that were wrong or out of date.** The new figures come from the 200 maps in
`results/default-200-maps-2026-12-30` (default settings, ten years), as shown on the results page,
unless another source is named.

| Where | It said | It says now |
|---|---|---|
| Help, old city | the fewest cats starve there | the most do: 6.4 per 100 adult-years, against 2.4 to 4.2 on the others |
| Help, hazards | illness kills a little over half of kittens | about 35% (disease 20.9%, cat flu 12.6%, FeLV 1.7%); 37% grow up |
| Help, landscapes | industrial and suburban patches feed far fewer cats from hunting than farms | removed: cats on industrial lots kill more mice each (270 a year) than on farms (234) |
| Help, rabbits | a cat catches 2 to 5 a year | 2 to 2.5 (2.1 farm, 2.4 suburb, 2.5 industrial) |
| Help, bigger worlds | a 5x5 map holds about a thousand cats | it starts with 900 (25 patches x 36 cats); how many it ends with was not measured |
| Help, stress | the average cat is at 34 and feels 28% of the effects | 31 and 22% (`notes/2026-12-30-coyote-sighting-points.md`) |
| Dashboard and help, neutering | field studies, or models, suggest three quarters must be neutered | one model suggests it, and later authors dispute it |
| README | about 50 of the 123 listed rates are guesses | about 60 (58 rows marked uncited or a guess, 29 with only a direction, 36 others, counted by a script) |
| README | the pictures show the current code | they were taken on 2026-12-22 |

Not every number in the help text was checked against the code in this pass.

**Tests.** A page with every change except one comma in a neighbor's complaint ("spraying, digging,
and drawing raccoons") matches the old recorded traces in all 33 cases. That sentence is stored in
caretakers' diaries, which the traces include, so the traces were recorded again. Smoke
test: `errors []`. Fuzz test: only the known `stalled` kind, 4 times, as before.

Made with AI help and under review.
