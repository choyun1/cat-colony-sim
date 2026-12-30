// Independent check of the table in docs/design/gradual-stress.md: works the
// numbers out from the words of the note alone, without the simulator's code.
const line = (x, x0, y0, x1, y1) => x <= x0 ? y0 : x >= x1 ? y1 : y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
for (const s of [20, 34, 50, 70, 80])
  console.log(s, 'strength', line(s, 20, 0, 70, 100).toFixed(0) + '%', 'food below', line(s, 20, 88, 70, 50).toFixed(1), 'quiet', line(s, 20, 72, 70, 50).toFixed(1), 'cover px', line(s, 20, 300, 70, 400).toFixed(0));
