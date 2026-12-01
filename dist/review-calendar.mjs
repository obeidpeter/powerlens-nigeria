// Editorial review intervals follow each published measure or its specific newsroom deadline.
const calendar = new Map();
for (const [months, ids] of [
  [1, ['generation','available','collections','metered','new-meters','bill-eff','collection-eff','gas','generation-month','available-month','collections-month','metering']],
  [3, ['installed','energy','offtake','energy-billed','tloss','incident','hydro','subsidy','upstream','atcc']],
  [12, ['access','urban','rural','pop','generation-annual']]
]) for (const id of ids) calendar.set(id,months);

function isoDay(value) {
  const day = typeof value === 'string' ? value.slice(0,10) : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const d = new Date(day+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === day ? day : '';
}
function addMonths(day, months) {
  const d = new Date(day+'T00:00:00Z'), want = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth()+months);
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0));
  d.setUTCDate(Math.min(want, end.getUTCDate()));
  return d.toISOString().slice(0,10);
}
export function reviewDetails(row, source, checks, today) {
  const reviewed = isoDay(row.reviewedAt) || isoDay(row.updated) || isoDay(source?.accessed);
  const specific = isoDay(row.reviewAfter), cadence = calendar.get(row.id);
  const due = specific || (reviewed && cadence ? addMonths(reviewed,cadence) : '');
  const nativeId = source?.id, failed = checks.some(c => !c.ok && (
    c.source === row.sourceTitle || c.source === source?.title ||
    (nativeId === 'wdi-access' && c.source === 'World Bank electricity access (Nigeria)')
  ));
  const schedule = specific ? 'Record review' : ({1:'Monthly review',3:'Quarterly review',12:'Annual review'}[cadence] || 'Review on new evidence');
  return {schedule, reviewed, due, overdue: Boolean(due && today > due), failed};
}

const monthFormat = new Intl.DateTimeFormat('en-GB', {month:'short', year:'numeric', timeZone:'UTC'});
const dayFormat = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});

export function displayDate(value) {
  if (!value) return '';
  if (/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)) {
    return monthFormat.format(new Date(value + '-01T00:00:00Z'));
  }
  const day = isoDay(value);
  if (!day || (value.length > 10 && value[10] !== ' ')) return value;
  return dayFormat.format(new Date(day + 'T00:00:00Z')) + value.slice(10);
}

export function reviewNote(row, source, checks, today) {
  const {schedule, reviewed, due, overdue, failed} = reviewDetails(row, source, checks, today);
  const pieces = [schedule];
  if (reviewed) pieces.push('last checked '+displayDate(reviewed));
  if (due) pieces.push((overdue ? 'review overdue since ' : 'next check ')+displayDate(due));
  if (failed) pieces.push('latest source check failed; showing last approved evidence');
  return pieces.join(' · ')+'.';
}
