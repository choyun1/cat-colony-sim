# Redesign of the simulator page

2026-12-22. Written with AI help. Cho approved the mockup and said to build
it the same day.

## In short

On a 1400 x 900 screen the page is 14,408 px tall, about 16 screens. On a
390 px wide phone it is 34,049 px. Three blocks cause most of the desktop
length: the help text (6,400 px), the ledger of numbers (3,280 px) and the
rules panel (1,960 px).

In the mockup the map and its options fill the first screen and everything
else sits in tabs below. The page is then 1,280 to 2,150 px tall on desktop,
depending on the tab. On a phone it is 2,060 to 2,760 px, except the full
list of numbers, which is about 5,080 px.

Only the page changes. The simulation must stay identical, checked with the
golden traces.

## Terms

- **Map options:** settings that need a new map: landscape, seed, size,
  climate, season, starting mix and number of cats.
- **Sim options:** settings that act on the running colony right away.
- **Ledger:** the current two-column list of counts.

## Decisions

1. **Where the tabs go.** (a) Under the map, so the map and options stay in
   place. (b) Whole-page tabs, where the dashboard replaces the map.
   *Recommended: a.* You can change a setting and watch the charts.
2. **Tabs.** Dashboard, Cats and caretakers, Families, Reality check,
   Experiments (batch runs and downloads), How it works.
3. **Options panel.** (a) Two colored tabs in one panel, green for map
   options and yellow for sim options. (b) Both panels open at once, which
   is longer. *Recommended: a.* Sim options are split into World, Food, Cats
   and mice, People, TNR and Newcomers. On/off settings look like switches.
4. **Dashboard.** Overview, Life and death, Food and prey, Behavior and
   People, as charts. *Recommended:* keep the ledger as a last view, "All
   numbers", since many of its counts have no chart.
5. **Reality check.** Each measure is a dot on a line with the real-world
   range as a green bar. Sources stay beside it.
6. **How it works.** Same text, split into six chapters of topics that open
   on a click. Rewriting the text would be separate work.

## Limits of the mockup

- It rearranges the finished page with an extra script. The real version
  would change `src/index.template.html`, `src/styles.css` and `src/ui/`.
- The colony is the real simulator, run 60 days ahead when it opens.
- The six collar colors are not all easy to tell apart for every viewer
  (Gremlin orange and Bold yellow are closest). The charts keep them so they
  match the map, separate those two, and name each type in a legend.
- The scales of the reality check lines are my choice, not from a source.

## Checks for the build

Golden traces must match, and the smoke test must report no errors after it
is updated for tabs. New: a test that no tab scrolls sideways on a phone.

## Changes Cho asked for (2026-12-22)

- How it works: "Types" is now "Personality types", and "Toms, queens, and
  female lines" has its second comma.
- Every cat right now: "Doing fine" is a clearer green.
- Charts over time: the hover box no longer has an "All" line, the count
  axis fits the largest value in the period shown, and days are marked along
  the bottom.
- The dashboard has a "Last 10 days" button beside "Last 30 days".
- The card "Every cat right now" is now "Every cat's condition right now".

## What came of it (2026-12-22)

Built in PR 70, as in the mockup, with every recommended option. Differences found
while building:

- The mockup never counted nursing mothers as nursing, because it compared a
  cat with a number. The page does.
- FIV now counts as "Sick or hurt", like FeLV.
- Cats away at the vet are not on the map, so the sum under "Where cats come
  from and where they go" takes them off in a separate step.
- "Adopted" is one bar. The count already holds the kittens adopted through
  TNR and the homes caretakers found, which the mockup also showed apart.
- The dashboard redraws about once a second, and waits while the pointer is
  on a chart.
- The live site moved from v74 to this version (commit 3cb5189) at Cho's word.

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
page heights, the color claim, and the described behavior came out the same. The text above is left
as it was written, so read it with these corrections. Scripts:
`results/design-note-reviews-2026-12-30/webpage-redesign/`.

1. **"You can change a setting and watch the charts" is only partly true.** At 1400 x 900 the
   dashboard starts at 898 px, below the first screen. The map and the number tiles can be seen with
   the settings, but most sliders and the first charts cannot. The note did not compare the other
   layout on this point.
2. **"The real-world range as a green bar" is true only of the bird and mammal rows.** The other
   limits are our own judgment. The page says so since 2026-12-30.

**Not verified:** the page heights before the redesign, and the mockup, which is not in the
repository.
