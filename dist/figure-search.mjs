import {displayDate} from './review-calendar.mjs';

const numberFormat = new Intl.NumberFormat('en-NG', {maximumFractionDigits: 2});
const seriesForIndicator = {
  generation: 'generation-month', available: 'available-month', metered: 'metering',
  access: 'access', urban: 'urban', rural: 'rural', collections: 'collections-month'
};
const readerQuestions = {
  metered: ['How many customers have meters?', 'How many electricity accounts are metered?', 'meter coverage'],
  access: ['How many Nigerians have electricity?', 'What percentage of people have electricity?', 'electricity access in Nigeria'],
  collections: ['How much money did distribution companies collect?', 'DisCo revenue collected'],
  generation: ['How much power does Nigeria generate?', 'How much electricity does the grid produce?'],
  'new-meters': ['How many new meters were installed?']
};

function formatFigure(value, unit) {
  const formatted = numberFormat.format(value);
  if (unit === '%') return formatted + '%';
  if (unit.startsWith('₦ ')) return '₦' + formatted + ' ' + unit.slice(2);
  if (unit.startsWith('US$ ')) return 'US$' + formatted + ' ' + unit.slice(4);
  return formatted + ' ' + unit;
}

const fullMonth = new Intl.DateTimeFormat('en-GB', {month: 'long', year: 'numeric', timeZone: 'UTC'});
function periodLabel(period) {
  return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(period) ? fullMonth.format(new Date(period + '-01T00:00:00Z')) : period;
}

export function figureRecords(index) {
  if (!index) return [];
  const result = [];
  const chartIds = new Set(index.series.map(row=>row.id));
  const seen = new Set();
  function add(row, period, value, sourceId, series, aliases) {
    const source = index.sources[sourceId];
    if (!source || !Number.isFinite(value)) return;
    const reportingPeriod = periodLabel(period);
    const formatted = formatFigure(value, row.unit);
    const key = JSON.stringify([series || row.id, reportingPeriod, formatted, sourceId]);
    if (seen.has(key)) return;
    seen.add(key);
    const additional = row.unit === '₦ billion' ? [formatted.replace('billion','bn')] : [];
    const url = chartIds.has(series) ? '/chart.html?' + new URLSearchParams({series, range:'all', edition:index.edition}) : source.url;
    result.push({
      title: formatted + ' · ' + row.label, description: row.definition,
      type: 'Figure', topic: 'Sector evidence', collection: 'Electricity evidence',
      organisation: source.organisation, geography: row.geography || source.geography,
      period: reportingPeriod, date: source.date, url,
      aliases: [String(value), formatted, ...additional, ...aliases],
      reference: [source.title, source.url], classification: row.status || ''
    });
  }
  // Prefer an indicator's full definition (including numerator and denominator) when a chart repeats it.
  for (const row of index.indicators) {
    add(row, row.period, row.value, row.sourceId, seriesForIndicator[row.id], readerQuestions[row.id] || []);
  }
  for (const row of index.series) {
    for (const [period, value, sourceId] of [...row.points].reverse()) {
      add(row, period, value, sourceId, row.id, []);
    }
  }
  return result;
}

export function citationText(record, siteOrigin) {
  if (record.type === 'Figure') {
    return [record.organisation + '. ' + record.reference[0] + '.',
      record.title + ' (' + record.period + ').', record.description,
      'Published ' + displayDate(record.date) + '.', record.reference[1]].join(' ');
  }
  return [
    record.organisation + '. ' + record.title + '.', 'Edition ' + displayDate(record.date) + '.',
    new URL(record.url, siteOrigin).href, 'Source: ' + record.reference[0] + '. ' + record.reference[1]
  ].join(' ');
}
