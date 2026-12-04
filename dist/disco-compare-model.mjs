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

const escXml = text => String(text ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

// Compute unmetered customer backlog, trailing 4-quarter metering pace (implied years to 100%),
// latest complaints volume and NERC Forum appeal resolution share across all DisCos.
export function meteringPaceRows(trends) {
  if (!trends?.discos) return [];
  return Object.entries(trends.discos).map(([slug, d]) => {
    const active = Number.isFinite(d.active) ? Math.round(d.active) : null;
    const metered = Number.isFinite(d.metered) ? Math.round(d.metered) : null;
    const unmetered = active !== null && metered !== null ? Math.max(0, active - metered) : null;
    const meteredInQ = (d.series?.meteredInQ || []).filter(v => Number.isFinite(v));
    const trailing4q = meteredInQ.slice(-4);
    const annualPace = trailing4q.length ? Math.round(trailing4q.reduce((s, v) => s + v, 0)) : null;
    const yearsToFull = unmetered !== null && annualPace > 0 ? Number((unmetered / annualPace).toFixed(1)) : null;

    const complaints = d.series?.complaints || [];
    const latestComplaints = complaints.length && Number.isFinite(complaints.at(-1)) ? Math.round(complaints.at(-1)) : null;
    const totalComplaints6q = complaints.filter(Number.isFinite).reduce((s, v) => s + Math.round(v), 0);

    const recList = d.series?.appealsReceived || [];
    const resList = d.series?.appealsResolved || [];
    const penList = d.series?.appealsPending || [];
    const latestAppealsReceived = recList.length && Number.isFinite(recList.at(-1)) ? Math.round(recList.at(-1)) : null;
    const latestAppealsResolved = resList.length && Number.isFinite(resList.at(-1)) ? Math.round(resList.at(-1)) : null;
    const latestAppealsPending = penList.length && Number.isFinite(penList.at(-1)) ? Math.round(penList.at(-1)) : null;
    const appealResolutionPct = latestAppealsReceived > 0 && latestAppealsResolved !== null
      ? Number(((latestAppealsResolved / latestAppealsReceived) * 100).toFixed(1))
      : null;

    return {
      slug,
      company: d.label || slug,
      active,
      metered,
      unmetered,
      annualPace,
      yearsToFull,
      latestComplaints,
      totalComplaints6q,
      latestAppealsReceived,
      latestAppealsResolved,
      latestAppealsPending,
      appealResolutionPct,
    };
  });
}

// Render an accessible, zero-NaN 6-quarter dual-line SVG overlay comparing two DisCos.
export function buildDualTrendSvg(quarters = [], seriesA = [], seriesB = [], {
  labelA = 'DisCo A', labelB = 'DisCo B', metricLabel = 'Metric', unit = '%',
} = {}) {
  const vals = [...seriesA, ...seriesB].filter(v => Number.isFinite(v));
  const w = 360;
  const h = 128;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const n = Math.max(2, quarters.length);
  const minRaw = vals.length ? Math.min(...vals) : 0;
  const maxRaw = vals.length ? Math.max(...vals) : 100;
  const span = Math.max(8, maxRaw - minRaw);
  const yMin = Math.max(0, Math.floor((minRaw - span * 0.12) / 5) * 5);
  const yMax = Math.min(100, Math.ceil((maxRaw + span * 0.12) / 5) * 5) || 100;
  const yRange = Math.max(1, yMax - yMin);

  const xAt = idx => padL + (plotW * idx) / (n - 1);
  const yAt = val => padT + plotH * (1 - (val - yMin) / yRange);

  const toPath = arr => {
    let d = '';
    arr.forEach((v, i) => {
      if (!Number.isFinite(v)) return;
      d += (d ? ' L' : 'M') + xAt(i).toFixed(1) + ' ' + yAt(v).toFixed(1);
    });
    return d;
  };
  const dots = (arr, cls) => arr.map((v, i) => Number.isFinite(v)
    ? '<circle class="' + cls + '" cx="' + xAt(i).toFixed(1) + '" cy="' + yAt(v).toFixed(1) + '" r="3.2"><title>'
      + escXml(quarters[i] + ': ' + v.toFixed(1) + unit) + '</title></circle>'
    : '').join('');

  const lastA = [...seriesA].reverse().find(Number.isFinite);
  const lastB = [...seriesB].reverse().find(Number.isFinite);
  const aria = metricLabel + ' (' + quarters[0] + ' to ' + quarters.at(-1) + '). '
    + labelA + ': ' + (lastA !== undefined ? lastA.toFixed(1) + unit : 'n/a') + '. '
    + labelB + ': ' + (lastB !== undefined ? lastB.toFixed(1) + unit : 'n/a') + '.';

  return '<svg class="disco-trend-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + escXml(aria) + '">'
    + '<line class="disco-trend-grid" x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '"/>'
    + '<line class="disco-trend-grid" x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '"/>'
    + '<text class="disco-trend-axis" x="' + (padL - 5) + '" y="' + (padT + 4) + '" text-anchor="end">' + yMax + unit + '</text>'
    + '<text class="disco-trend-axis" x="' + (padL - 5) + '" y="' + (padT + plotH + 4) + '" text-anchor="end">' + yMin + unit + '</text>'
    + '<text class="disco-trend-axis" x="' + padL + '" y="' + (h - 8) + '">' + escXml(quarters[0] || '') + '</text>'
    + '<text class="disco-trend-axis" x="' + (w - padR) + '" y="' + (h - 8) + '" text-anchor="end">' + escXml(quarters.at(-1) || '') + '</text>'
    + '<path class="disco-trend-line-a" d="' + toPath(seriesA) + '"/>'
    + '<path class="disco-trend-line-b" d="' + toPath(seriesB) + '"/>'
    + dots(seriesA, 'disco-trend-dot-a')
    + dots(seriesB, 'disco-trend-dot-b')
    + '</svg>';
}
