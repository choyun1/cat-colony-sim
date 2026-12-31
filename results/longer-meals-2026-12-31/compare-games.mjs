// Compares the games in games.jsonl with the game as it is now, street by street.
//   node results/longer-meals-2026-12-31/compare-games.mjs
import { readFileSync } from 'node:fs';
const games = readFileSync(new URL('games.jsonl', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map(line => JSON.parse(line)),
  of = version => new Map(games.filter(game => game.version === version).map(game => [game.seed, game])),
  mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;
const now = of('now');
for (const version of ['as-today', 'until-full']) {
  console.log(`\n${version} (${now.size} streets): now, trial, and the difference ± its standard error`);
  const trial = of(version);
  for (const measure of [
    'cats',
    'births',
    'starved',
    'confidence',
    'money',
    'complaints',
    'plays',
    'factsPerCat',
    'pounds',
    'poundsStolen',
  ]) {
    const pairs = [...now].map(([seed, game]) => [game[measure], trial.get(seed)[measure]]),
      differences = pairs.map(([a, b]) => b - a),
      middle = mean(differences),
      error = Math.sqrt(mean(differences.map(d => (d - middle) ** 2)) / (differences.length - 1));
    console.log(
      `${measure.padEnd(14)} ${mean(pairs.map(([a]) => a)).toFixed(1)} ${mean(pairs.map(([, b]) => b)).toFixed(1)} ${middle.toFixed(1)} ± ${error.toFixed(1)}`,
    );
  }
}
