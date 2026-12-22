//# The shared variables that several files reassign: the selected cat
//# (SEL), the colony state (S), the flood background, and the run, speed
//# and busy flags.
//#
//# Still a legacy piece in the shared scope (see src/README.md): a module
//# cannot assign another module's variable, so each of these moves into
//# the module that sets it once that file becomes a module.

// @ts-check
export let /** @type {Cat | null} */ SEL = null,
  /** @type {State} */ S,
  /** @type {HTMLCanvasElement | null} */ floodBg = null,
  run = true,
  spdIx = 1,
  /** @type {boolean | null} */ busy = null;
// setters for SEL, S, floodBg, run, spdIx, busy,
// which other files change (a module cannot assign another module's variable)
/** @param {Cat | null} value */
export function setSEL(value) {
  SEL = value;
}
/** @param {State} value */
export function setS(value) {
  S = value;
}
/** @param {HTMLCanvasElement | null} value */
export function setFloodBg(value) {
  floodBg = value;
}
/** @param {boolean} value */
export function setRun(value) {
  run = value;
}
/** @param {number} value */
export function setSpdIx(value) {
  spdIx = value;
}
/** @param {boolean | null} value */
export function setBusyFlag(value) {
  busy = value;
}
