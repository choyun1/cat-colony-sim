// The fixed set of runs behind the golden traces (tools/trace.mjs).
//
// Each case starts from the simulator's default settings, changes the
// ones listed, resets the map, and runs `days` simulated days (a year is
// 40 days at the default season length of 10). Together they touch every
// landscape and climate, the starting mixes, the TNR modes, the caretaker
// experiments, Noki and Meko, small and large colonies, a 2 x 2 map, and
// each group of toggles switched off. Seed 2004 on the suburban edge is
// the map where cats stalled on a stream bank before the v75 route fixes.
//
// Changing this list changes the golden traces: record them again from
// the version they are meant to pin, never from a version under test.

const year = 40;

const allOff = (keys) => Object.fromEntries(keys.map((k) => [k, false]));

export const traceCases = [
  // every landscape, default settings
  { name: 'farm', settings: { land: 'Farmstead', seed: 1001 }, days: year },
  { name: 'suburb', settings: { land: 'Suburban edge', seed: 1001 }, days: year },
  { name: 'industrial', settings: { land: 'Industrial lot', seed: 1001 }, days: year },
  { name: 'city', settings: { land: 'Old city', seed: 1001 }, days: year },
  { name: 'mix', settings: { land: 'Mix', seed: 1001 }, days: year },
  // the page turns random maps off (rmap) when Classic is picked; without that it is not the Classic map
  { name: 'classic', settings: { land: 'Classic', seed: 1001, rmap: false }, days: year },
  { name: 'fixed-map', settings: { land: 'Mix', seed: 1002, rmap: false }, days: year },
  { name: 'suburb-2004', settings: { land: 'Suburban edge', seed: 2004 }, days: year },
  // every named climate
  ...['New England', 'Midwest', 'Mid-Atlantic', 'Mediterranean', 'Pacific Northwest', 'Gulf South', 'Desert Southwest'].map(
    (climate, i) => ({ name: 'climate-' + climate.toLowerCase().replace(/ /g, '-'), settings: { land: 'Mix', seed: 1101 + i, climate }, days: year })
  ),
  // starting mixes, newcomers, people's favorites, starting season
  { name: 'peaceful-start', settings: { land: 'Farmstead', seed: 1201, preset: 'Peaceful + 1 bully' }, days: year },
  { name: 'bully-heavy', settings: { land: 'Suburban edge', seed: 1202, preset: 'Bully-heavy', prior: 'Roaming toms' }, days: year },
  { name: 'shy-favored', settings: { land: 'Industrial lot', seed: 1203, pref: 'Soft spot for shy cats', prior: 'Feral-born' }, days: year },
  { name: 'winter-start', settings: { land: 'Farmstead', seed: 1204, season0: 'Winter' }, days: year },
  // TNR and caretaker experiments
  { name: 'tnr-off', settings: { land: 'Old city', seed: 1301, tnrMode: 'Off' }, days: year },
  { name: 'tnr-campaign', settings: { land: 'Suburban edge', seed: 1302, tnrMode: 'Campaign' }, days: year },
  { name: 'caretaker-quits', settings: { land: 'Farmstead', seed: 1303, crQuit: 0.25 }, days: year },
  { name: 'unreliable-caretaker', settings: { land: 'Industrial lot', seed: 1304, crRel: 0.55 }, days: year },
  { name: 'lean-food', settings: { land: 'Mix', seed: 1305, food: 0.5, st: 1, share: 0.3 }, days: year },
  // Noki and Meko, colony size, map size
  { name: 'noki-meko', settings: { land: 'Farmstead', seed: 1401, mc: true }, days: year },
  { name: 'noki-meko-no-armor', settings: { land: 'Suburban edge', seed: 1402, mc: true, armor: false }, days: year },
  { name: 'small-colony', settings: { land: 'Farmstead', seed: 1403, n0: 6 }, days: year },
  { name: 'large-colony', settings: { land: 'Old city', seed: 1404, n0: 90 }, days: year / 2 },
  { name: 'grid-2x2', settings: { land: 'Mix', seed: 1405, k: 2 }, days: year / 4 },
  // groups of toggles off
  { name: 'world-off', settings: { land: 'Mix', seed: 1501, ...allOff(['wx', 'raid', 'pred', 'seasons', 'road', 'coyote', 'heat', 'rats', 'rabbits', 'birds']) }, days: year },
  { name: 'cats-off', settings: { land: 'Mix', seed: 1502, ...allOff(['hier', 'ally', 'gens', 'dis', 'scraps']) }, days: year },
  { name: 'people-off', settings: { land: 'Mix', seed: 1503, ...allOff(['care', 'life', 'adopt', 'ac', 'kitadopt']) }, days: year },
  // no one feeds the cats: caretakers off and the bowls stay empty, so they live on hunting and scraps
  { name: 'no-feeding', settings: { land: 'Mix', seed: 1504, ...allOff(['care', 'autoBowls']) }, days: year },
];
