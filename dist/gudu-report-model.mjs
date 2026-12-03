import {dates} from './gudu-week-model.mjs';

export const codes = ['A', 'B', 'C', 'D', 'E'];
export const fields = ['windowHours', 'gridHours', 'openHours', 'generatorNaira'];
const bases = ['receipt', 'log', 'estimate'];
export const format = 'powerlens-gudu-report-v1';
export const reviewFormat = 'powerlens-gudu-review-v1';

function exact(object, keys) {
  if (!object || typeof object !== 'object' || Array.isArray(object) ||
      Object.keys(object).some(key => !keys.includes(key)) ||
      keys.some(key => !Object.hasOwn(object, key))) throw Error('Unsupported or missing fields in the reporting file.');
}
function number(value, maximum, digits = 2) {
  if (!Number.isFinite(value) || value < 0 || value > maximum ||
      Math.abs(Math.round(value * 10 ** digits) - value * 10 ** digits) > 0.00001)
    throw Error('Enter a non-negative value with up to ' + digits + ' decimal places within the allowed range.');
}
export function emptyCase() { return {enrolled:false, figures:false, words:false, quote:'', days:{}}; }
export function newPilot(start) {
  dates(start);
  return {format, start, cases:Object.fromEntries(codes.map(code => [code, emptyCase()]))};
}
export function checkDay(row) {
  exact(row, [...fields, 'basis']);
  for (const field of fields) if (row[field] !== null) number(row[field], field === 'generatorNaira' ? 100000000 : 24);
  if (row.windowHours !== null && [row.gridHours, row.openHours].some(hours => hours !== null && hours > row.windowHours))
    throw Error('Grid and operating hours must each fit within the observation window.');
  if (fields.every(field => row[field] === null)) throw Error('Enter at least one observation, or mark this day missing.');
  if (row.generatorNaira === null ? row.basis !== '' : !bases.includes(row.basis)) throw Error('Select an evidence basis for recorded generator spending.');
  return row;
}
export function revisedConsent(current, day, row, input) {
  const old = current.days[day];
  const changed = Boolean(old) !== Boolean(row) || (old && row && [...fields,'basis'].some(key => old[key] !== row[key]));
  const figures = Boolean(input.figures && (!changed || !current.figures || input.figuresReconfirmed));
  const quote = input.quote.trim();
  if (input.words && !quote) throw Error('Enter the exact approved words or clear the quotation permission.');
  if (quote && current.quote !== quote && (!input.words || !input.wordsReconfirmed))
    throw Error('Obtain fresh permission for this exact wording and select the quotation box after editing. To omit the account, clear the text.');
  return {figures, words:input.words, quote:input.words ? quote : ''};
}
function checkQuote(quote) {
  if (typeof quote !== 'string' || quote.length > 320 || /[\x00-\x1f]|\S+@\S+|https?:\/\/|(?:\d[ -]?){7}/i.test(quote))
    throw Error('Use a short anonymous account without links, contact details or line breaks.');
}
export function checkPilot(pilot) {
  exact(pilot, ['format','start','cases']);
  if (pilot.format !== format) throw Error('Select a Gudu five-trader workbook.');
  const week = dates(pilot.start);
  exact(pilot.cases, codes);
  for (const c of Object.values(pilot.cases)) {
    exact(c,['enrolled','figures','words','quote','days']);
    if (![c.enrolled,c.figures,c.words].every(flag => typeof flag === 'boolean')) throw Error('Consent choices must be recorded explicitly.');
    if (!c.days || typeof c.days !== 'object' || Array.isArray(c.days)) throw Error('Invalid daily records.');
    checkQuote(c.quote);
    if ((!c.enrolled && (c.figures || c.words || Object.keys(c.days).length)) || (!c.words && c.quote)) throw Error('Entries or accounts lack the required permission.');
    for (const [day, row] of Object.entries(c.days)) {
      if (!week.includes(day)) throw Error('An observation is outside the reporting week.');
      checkDay(row);
    }
  }
  return pilot;
}
export function makeReview(pilot) {
  checkPilot(pilot);
  if (codes.some(code => !pilot.cases[code].enrolled)) throw Error('Recruit all five willing traders and record their permission before preparing a review.');
  const consenting = Object.values(pilot.cases).filter(c => c.figures);
  const rows = consenting.flatMap(c => Object.values(c.days));
  if (!rows.length) throw Error('At least one observation needs permission for anonymous publication.');
  const stat = (key, subset = rows) => {
    const observations = subset.map(row => row[key]).filter(n => n !== null);
    return {days:observations.length, total:Math.round(observations.reduce((sum, n) => sum + n, 0) * 100) / 100};
  };
  return checkReview({
    format:reviewFormat, start:pilot.start, contributors:consenting.length, observed:rows.length,
    complete:rows.filter(row => fields.every(f => row[f] !== null)).length,
    window:stat('windowHours'), grid:stat('gridHours'), open:stat('openHours'),
    receipt:stat('generatorNaira', rows.filter(r => r.basis === 'receipt')),
    log:stat('generatorNaira', rows.filter(r => r.basis === 'log')),
    estimate:stat('generatorNaira', rows.filter(r => r.basis === 'estimate')),
    accounts:Object.values(pilot.cases).filter(c => c.words && c.quote.trim()).map(c => c.quote.trim())
  });
}
export function checkReview(packet) {
  const stats = ['window','grid','open','receipt','log','estimate'];
  exact(packet, ['format','start','contributors','observed','complete',...stats,'accounts']);
  dates(packet.start);
  if (packet.format !== reviewFormat) throw Error('An anonymous owner-review packet is required.');
  number(packet.contributors,5,0);
  number(packet.observed,packet.contributors * 7,0);
  number(packet.complete,packet.observed,0);
  if (!packet.observed) throw Error('No observations to review.');
  for (const key of stats) {
    const stat = packet[key];
    exact(stat,['days','total']);
    number(stat.days,packet.observed,0);
    number(stat.total,stat.days * (['window','grid','open'].includes(key) ? 24 : 100000000));
  }
  const spendDays = packet.receipt.days + packet.log.days + packet.estimate.days;
  if (spendDays > packet.observed || packet.complete > Math.min(packet.window.days,packet.grid.days,packet.open.days,spendDays) ||
      packet.complete < packet.window.days + packet.grid.days + packet.open.days + spendDays - 3 * packet.observed ||
      packet.observed > packet.window.days + packet.grid.days + packet.open.days + spendDays ||
      [packet.grid,packet.open].some(stat => stat.total > packet.window.total + 24 * (packet.observed - packet.window.days) + .000001))
    throw Error('Coverage counts do not match the recorded days.');
  if (!Array.isArray(packet.accounts) || packet.accounts.length > 5) throw Error('Use at most five approved accounts.');
  for (const quote of packet.accounts) { checkQuote(quote); if (!quote.trim()) throw Error('An approved account is empty.'); }
  return packet;
}
export function reportMarkup(packet) {
  checkReview(packet);
  const escaped = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const n = v => new Intl.NumberFormat('en-NG', {maximumFractionDigits:2}).format(v);
  const date = d => new Intl.DateTimeFormat('en-NG', {day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Lagos'}).format(new Date(d+'T12:00:00Z'));
  const expected = packet.contributors * 7;
  const rows = [
    ['window','Observation window','h'],['grid','Grid electricity available in that window','h'],['open','Actual operating time in that window','h'],
    ['receipt','Generator payments evidenced by receipts','₦'],['log','Generator payments evidenced by a trader’s log','₦'],['estimate','Generator payments estimated by the trader','₦']
  ].map(([key,label,unit]) => {
    const {days,total} = packet[key];
    const display = days === 0 ? 'No observations' : unit === '₦' ? unit + n(total) : n(total) + ' h';
    return '<tr><th scope="row">'+label+'</th><td>'+display+'</td><td>'+days+' / '+expected+'</td></tr>';
  }).join('');
  return '<h2>Reported week</h2><p class="g-status">Field report · reviewed for publication</p><p>'+date(packet.start)+' to '+date(dates(packet.start)[6])+
    '. Five traders enrolled. '+packet.contributors+' approved anonymous figures. Across their '+expected+' possible trader-days, '+
    packet.complete+' have all four measures, '+(packet.observed-packet.complete)+' have partial figures and '+(expected-packet.observed)+' have no recorded figures.</p>'+
    '<table><caption>Totals for the consenting traders over the field week</caption><thead><tr><th scope="col">Measure</th><th scope="col">Total</th><th scope="col">Recorded trader-days</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p>Each trader-day represents one business on one date. These totals describe the participants. A fuel purchase can cover several days. The evidence categories show how each day’s payment total was established.</p>'+
    (packet.accounts.length ? '<h3>In the traders’ words</h3>'+packet.accounts.map(q=>'<blockquote>'+escaped(q)+'</blockquote>').join('') : '');
}
