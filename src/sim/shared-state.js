//# The shared variables that several files reassign: the selected cat
//# (SEL), the colony state (S), the flood background, and the run, speed
//# and busy flags.
//#
//# Still a legacy piece in the shared scope (see src/README.md): a module
//# cannot assign another module's variable, so each of these moves into
//# the module that sets it once that file becomes a module.

export let SEL = null,
  S,
  floodBg = null,
  run = true,
  spdIx = 1,
  busy = null;
// setters for SEL, S, floodBg, run, spdIx, busy,
// which other files change (a module cannot assign another module's variable)
export function setSEL(value) {
  SEL = value;
}
export function setS(value) {
  S = value;
}
export function setFloodBg(value) {
  floodBg = value;
}
export function setRun(value) {
  run = value;
}
export function setSpdIx(value) {
  spdIx = value;
}
export function setBusyFlag(value) {
  busy = value;
}
