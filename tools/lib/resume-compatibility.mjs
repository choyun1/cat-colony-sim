function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function assertVersion(rows, version, path) {
  if (rows.some((row) => !row.version || row.version.page !== version.page))
    throw new Error(`${path} has maps from another version of the simulator. Write to a new file, or run the version the file was made with.`);
}

export function assertBatchResumeCompatible(rows, { version, settings, years }, path) {
  assertVersion(rows, version, path);
  if (rows.some((row) => row.years_run !== years || canonical(row.settings ?? {}) !== canonical(settings)))
    throw new Error(`${path} has maps from different settings or a different number of years. Write to a new file, or use matching options.`);
}

export function assertNeuteringResumeCompatible(rows, { version, warmup, years, keepRank, rehoming, settingsForCondition }, path) {
  assertVersion(rows, version, path);
  if (rows.some((row) => row.warmup !== warmup || row.years_after !== years || row.keepRank !== keepRank || row.rehoming !== rehoming
    || canonical(row.settings ?? {}) !== canonical(settingsForCondition(row.condition))))
    throw new Error(`${path} has maps from different settings or a different number of years. Write to a new file, or use matching options.`);
}
