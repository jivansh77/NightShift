export function rankImpact(rows) {
  const groups = Map.groupBy(rows, (row) => row.id);
  return [...groups.values()]
    .map((sample) => {
      const { id, name, mobile, family } = sample[0];
      const failed = sample.filter((r) => !r.ok);
      const over = failed.map((row) => Math.max(0, row.extraDollars));
      const under = failed.map((row) => Math.max(0, -row.extraDollars));
      const sum = (values) => values.reduce((a, b) => a + b, 0);
      return {
        id,
        name,
        mobile,
        family,
        outcomes: [...new Set(failed.map((row) => row.status))],
        failed: failed.length,
        trials: sample.length,
        over: Math.max(0, ...over),
        under: Math.max(0, ...under),
        meanAbsolute: (sum(over) + sum(under)) / sample.length,
      };
    })
    .sort(
      (a, b) =>
        b.meanAbsolute - a.meanAbsolute ||
        b.failed / b.trials - a.failed / a.trials ||
        a.id.localeCompare(b.id, 'en'),
    );
}
