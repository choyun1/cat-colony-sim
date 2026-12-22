//# Hooks through which the simulation tells the page about things it shows
//# but that do not change the colony.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
// The simulation calls these when a cat calls out (a speech bubble), when a
// fight breaks out (a dust cloud), after reset() builds a new map (the
// canvas must be resized) and when the ground changes look (after the
// harvest). They do nothing until the page fills them in (ui/draw.js and
// ui/paint.js), so the simulation can also run without a page. None of them
// draws a random number from SR or changes the colony state, except that
// say() marks when a cat last called (c.vocT), a field kept out of the
// golden traces for that reason.
/**
 * @type {{
 *   say: (cat: Cat, call: string) => void,
 *   scuffle: (cats: Cat[]) => void,
 *   resize: () => void,
 *   paintBg: () => void,
 * }}
 */
export const view = { say() {}, scuffle() {}, resize() {}, paintBg() {} };
