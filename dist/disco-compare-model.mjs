// Pure helpers for sorting NERC DisCo scorecards, computing ATC&C actual-vs-target
// loss gaps (percentage points), and building side-by-side 2-DisCo comparisons.

export function lossGap(actualPct, targetPct) {
  const a = Number(actualPct);
  const t = Number(targetPct);
  if (!Number.isFinite(a) || !Number.isFinite(t)) return null;
  return Math.round((a - t) * 100) / 100;
}

export function sortDiscoRows(rows, key, direction = 'desc') {
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === 'company') return factor * a.company.localeCompare(b.company, 'en');
    const av = a[key];
    const bv = b[key];
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    return factor * (av - bv) || a.company.localeCompare(b.company, 'en');
  });
}

export function compareTwoDiscos(left, right) {
  if (!left || !right) return null;
  const metrics = [
    {key: 'metering', label: 'Customers with a meter (%)', higherIsBetter: true},
    {key: 'collection', label: 'Bills collected (%)', higherIsBetter: true},
    {key: 'billed', label: 'Energy billed (%)', higherIsBetter: true},
    {key: 'remittance', label: 'Market invoices paid (%)', higherIsBetter: true},
    {key: 'loss', label: 'ATC&C loss (%)', higherIsBetter: false},
    {key: 'target', label: 'NERC allowed loss target (%)', higherIsBetter: false},
    {key: 'gap', label: 'Loss gap above target (pp)', higherIsBetter: false},
  ];
  return {
    left,
    right,
    rows: metrics.map(m => {
      const a = left[m.key];
      const b = right[m.key];
      const diff = Number.isFinite(a) && Number.isFinite(b) ? Math.round((a - b) * 100) / 100 : null;
      let leader = 'tie';
      if (diff !== null && diff !== 0) {
        if (m.higherIsBetter) leader = diff > 0 ? left.slug : right.slug;
        else leader = diff < 0 ? left.slug : right.slug;
      }
      return {...m, leftValue: a, rightValue: b, diff, leader};
    }),
  };
}
