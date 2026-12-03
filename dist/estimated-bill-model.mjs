// Compares the energy charged on an unmetered customer's bill with the monthly cap NERC set for the feeder.
// The caps come from NERC's published files by way of research/energy-caps.json and atlas/energy_caps.py.
// Nothing here adds a cap of its own.
import caps from './data/energy-caps.mjs';
import directory from './data/complaint-routes.mjs';
import {regulatedSince, tariffDistributors} from './tariff-model.mjs';

const monthName = month => new Intl.DateTimeFormat('en-GB',{month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(month + '-01T00:00:00Z'));
export const capMonth = monthName(caps.month);
export const consumedMonth = monthName(caps.consumed);
export const capsIndex = caps.index;
export const capsReviewed = caps.reviewed;
export const regulations = 'https://nerc.gov.ng/wp-content/uploads/2023/04/Customer%20Protection%20Regulations%202023_web.pdf';

const codes = Object.fromEntries(tariffDistributors().map(row => [row.key, row.code]));
const listed = (names, last = 'and') => names.length < 2 ? names.join('') : names.slice(0,-1).join(', ') + ' ' + last + ' ' + names.at(-1);
const printedState = value => value === 'FCT' ? 'FCT' : value.toLowerCase().replace(/(^|[\s-])[a-z]/g, letter => letter.toUpperCase());
const shortName = (key, place) => key === 'fct' ? 'the FCT' : place.name;
export const naira = value => '₦' + value.toLocaleString('en-NG',{minimumFractionDigits:2, maximumFractionDigits:2});
export const energy = value => value.toLocaleString('en-NG',{maximumFractionDigits:2}) + ' kWh';
const file = supplier => Object.hasOwn(caps.files, supplier) ? caps.files[supplier] : null;
const longDate = value => new Intl.DateTimeFormat('en-GB',{day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));

// NERC's file for a supplier, or null where it published none.
export function capFile(supplier) {
  const found = file(supplier);
  if (!found) return null;
  return {supplier, label:directory.suppliers[supplier].label, code:codes[supplier], url:found.url, heading:found.heading, rows:found.rows,
    states:found.states.map(key => shortName(key, directory.states[key]))};
}

// The business units a file lists, in the order printed, each with the state NERC prints beside it.
export function businessUnits(supplier) {
  const found = file(supplier);
  return found ? found.groups.map(([state, unit, feeders], index) => ({id:String(index), unit, state:printedState(state), feeders:feeders.length})) : [];
}

function entry(supplier, group, index) {
  const [state, unit, feeders] = caps.files[supplier].groups[group];
  const [feeder, page, ...values] = feeders[index];
  return {id:group + ':' + index, supplier, feeder, unit, state:printedState(state), page, caps:[...new Set(values)].sort((a,b) => a-b), listings:values.length};
}

export function feederById(supplier, id) {
  const found = file(supplier), [group, index] = String(id).split(':').map(Number);
  if (!found || !Number.isInteger(group) || !Number.isInteger(index) || !found.groups[group]?.[2][index]) return null;
  return entry(supplier, group, index);
}

const squash = text => text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
// Feeders whose name or business unit holds every word typed. Spacing and punctuation are ignored.
export function findFeeders(supplier, {unit = '', query = ''} = {}, limit = 40) {
  const found = file(supplier);
  if (!found) return {total:0, rows:[]};
  const words = squash(query).split(' ').filter(Boolean), matches = [];
  found.groups.forEach(([, name, feeders], group) => {
    if (unit !== '' && String(group) !== unit) return;
    feeders.forEach(([feeder], index) => {
      const spaced = squash(feeder + ' ' + name), joined = spaced.replaceAll(' ','');
      if (words.every(word => spaced.includes(word) || joined.includes(word))) matches.push([group,index]);
    });
  });
  return {total:matches.length, rows:matches.slice(0,limit).map(([group,index]) => entry(supplier,group,index))};
}

// The supplier whose file applies: the one chosen, or the state's only supplier.
export function appliedSupplier(state, supplier) {
  const place = directory.states[state];
  if (!place) return '';
  return supplier || (place.suppliers.length === 1 ? place.suppliers[0] : '');
}

// Where NERC's files stand for a reader's state and supplier. `search` is true where there is a file to look through.
export function capCoverage(state, supplier) {
  const place = directory.states[state];
  if (!place) return {status:'choose', search:false, lines:['Choose your state and the supplier on your bill.'], links:[]};
  const chosen = appliedSupplier(state, supplier);
  if (!chosen) {
    return {status:'choose', search:false, links:[],
      lines:['Choose the supplier on your bill. More than one company supplies ' + place.name + ', and NERC publishes a separate file for each.']};
  }
  const links = [['Regulator and complaint route for ' + place.name, '/regulators.html#' + state]];
  const found = capFile(chosen), where = shortName(state, place);
  if (!found) {
    const lines = ['NERC published ' + capMonth + ' cap files for eleven distribution companies. None is for this supplier.'];
    lines.push(place.scope === 'federal' ? 'Ask the supplier for the cap that applies to your feeder.'
      : place.regulator + ' regulates electricity in ' + place.name + '. Ask it or the supplier for the cap that applies to your feeder.');
    return {status:'none', search:false, supplier:chosen, lines, links};
  }
  if (caps.files[chosen].states.includes(state)) {
    const lines = [];
    if (place.scope === 'state') {
      const since = regulatedSince(place);
      lines.push('NERC’s file lists feeders under ' + where + '. NERC’s records also show ' + place.regulator + ' has regulated electricity there'
        + (since ? ' ' + since : '') + '. A state regulator can set its own caps. Ask ' + found.code + ' or the regulator which cap applies to your bill.');
    } else if (place.scope === 'transition') {
      lines.push('NERC’s file lists feeders under ' + where + '. NERC has ordered the transfer of oversight there to ' + place.regulator
        + '. Ask ' + found.code + ' which cap applies to your bill.');
    }
    return {status:'listed', search:true, supplier:chosen, lines, links};
  }
  const lines = ['NERC’s ' + capMonth + ' file for ' + found.label + ' lists feeders under ' + listed(found.states) + ' only. It lists none under ' + where + '.'];
  lines.push(place.scope === 'federal' ? 'Ask ' + found.code + ' for the cap that applies to your feeder.'
    : place.regulator + ' regulates electricity in ' + place.name + ' and can set its own caps. Ask it or ' + found.code + ' for the cap that applies to your feeder.');
  lines.push('You can still search the file in case NERC lists your business unit under another state.');
  return {status:'unlisted', search:true, supplier:chosen, lines, links};
}

function typed(raw, label, max, required) {
  const text = String(raw ?? '').replaceAll(',','').trim();
  if (!text) {
    if (required) throw new RangeError('Enter ' + label + '.');
    return null;
  }
  const value = Number(text);
  if (!/^\d+(\.\d+)?$/.test(text) || !(value > 0) || value > max) throw new RangeError('Check ' + label + '.');
  return value;
}

// `feeder` is an entry from findFeeders or feederById. A feeder NERC lists with two caps is judged against both.
export function checkBill({feeder, kwh, rate}) {
  if (!feeder || !Array.isArray(feeder.caps) || !feeder.caps.length) throw new RangeError('Choose your feeder first.');
  const billed = typed(kwh, 'the energy charged on the bill in kWh', 100000, true);
  const price = typed(rate, 'the rate per kWh on the bill', 2000, false);
  const low = feeder.caps[0], high = feeder.caps.at(-1);
  const status = billed <= low ? 'within' : billed > high ? 'above' : 'between';
  // Above the higher cap is the least the bill can be over. Above the lower cap is the most.
  const least = Math.max(0, billed - high), most = Math.max(0, billed - low);
  const value = units => price === null || !units ? null : Math.round(units * price * 100) / 100;
  return {status, billed, rate:price, low, high, double:low !== high, least, most, leastValue:value(least), mostValue:value(most)};
}

const capsText = feeder => feeder.caps.length === 1 ? energy(feeder.caps[0]) : listed(feeder.caps.map(energy));
const twice = feeder => 'NERC’s file lists this feeder ' + (feeder.caps.length === 2 ? 'twice' : feeder.caps.length + ' times') + ', with caps of '
  + capsText(feeder) + ', and does not say what separates them.';

// The result in words: a headline and the sentences under it.
export function verdict(result, feeder) {
  const code = codes[feeder.supplier] || 'the supplier', lines = [];
  const charged = 'Your bill charges ' + energy(result.billed) + '.';
  let headline;
  if (!result.double) {
    lines.push(charged + ' NERC’s cap for this feeder is ' + energy(result.low) + ' for electricity used in ' + consumedMonth + '.');
    headline = result.status === 'within' ? 'Within the cap' : energy(result.least) + ' above the cap';
    if (result.leastValue !== null) lines.push('At ' + naira(result.rate) + ' per kWh, ' + energy(result.least) + ' comes to ' + naira(result.leastValue) + ' before tax and any other charges.');
  } else {
    lines.push(charged + ' ' + twice(feeder));
    if (result.status === 'within') {
      headline = 'Within every cap NERC lists';
    } else if (result.status === 'above') {
      headline = 'At least ' + energy(result.least) + ' above the cap';
      lines.push('The bill is ' + energy(result.least) + ' above the highest cap and ' + energy(result.most) + ' above the lowest.');
      if (result.leastValue !== null) lines.push('At ' + naira(result.rate) + ' per kWh, that is between ' + naira(result.leastValue) + ' and ' + naira(result.mostValue) + ' before tax and any other charges.');
    } else {
      headline = 'Above one cap NERC lists, within another';
      lines.push('The bill is ' + energy(result.most) + ' above the lowest cap and within the highest.');
      if (result.mostValue !== null) lines.push('At ' + naira(result.rate) + ' per kWh, ' + energy(result.most) + ' comes to ' + naira(result.mostValue) + ' before tax and any other charges.');
    }
    if (result.status !== 'within') lines.push('Ask ' + code + ' in writing which cap applies to your account.');
  }
  lines.push(result.status === 'within'
    ? 'The cap limits the energy that can be billed. It does not confirm the rate, arrears or other charges on the bill.'
    : 'The cap limits the energy that can be billed for the month. Check that the kWh you entered is for ' + consumedMonth + ' alone, without arrears.');
  return {headline, lines};
}

export function sourceLine(feeder) {
  const found = capFile(feeder.supplier);
  return {label:'NERC, “' + found.heading + '”, page ' + feeder.page, url:found.url + '#page=' + feeder.page};
}

const feederText = feeder => 'feeder ' + feeder.feeder + ' (business unit ' + feeder.unit + ', listed under ' + feeder.state + ')';

// A question for the supplier, ready for the complaint record. Empty where the bill is within every cap.
export function complaintQuestion(result, feeder, state) {
  if (result.status === 'within') return '';
  const source = sourceLine(feeder), place = directory.states[state];
  const parts = ['I have no meter. My bill for electricity used in ' + consumedMonth + ' charges ' + energy(result.billed) + '.'];
  if (!result.double) {
    parts.push('NERC’s ' + capMonth + ' monthly energy cap for ' + feederText(feeder) + ' is ' + energy(result.low) + '.');
    parts.push('The bill is ' + energy(result.least) + ' above the cap' + (result.leastValue === null ? '.' : ', which is ' + naira(result.leastValue) + ' at the ' + naira(result.rate) + ' per kWh on the bill.'));
    parts.push('Please review the bill and credit the excess.');
  } else {
    parts.push('NERC’s ' + capMonth + ' monthly energy cap file lists ' + feederText(feeder) + ' with caps of ' + capsText(feeder) + '.');
    parts.push(result.status === 'above'
      ? 'The bill is ' + energy(result.least) + ' above the highest of these caps and ' + energy(result.most) + ' above the lowest.'
      : 'The bill is ' + energy(result.most) + ' above the lowest of these caps.');
    parts.push('Please tell me in writing which cap applies to my account, review the bill and credit any excess.');
  }
  if (place?.scope === 'federal') {
    parts.push('Section 42 of NERC’s Customer Protection Regulations 2023 says that where a distributor has not followed the approved method for billing unmetered customers, it must refund the excess charges at the next billing cycle.');
  }
  parts.push('Source: ' + source.label + '. ' + source.url);
  return parts.join(' ');
}

// The whole check as plain text, for copying or sending.
export function summaryText(result, feeder, state) {
  const found = capFile(feeder.supplier), outcome = verdict(result, feeder), source = sourceLine(feeder);
  const place = directory.states[state];
  return ['Estimated-bill check · PowerLens Nigeria', '',
    'Supplier: ' + found.label + (place ? ' · ' + place.name : ''),
    'Feeder: ' + feeder.feeder + ' · Business unit: ' + feeder.unit + ' · NERC lists it under ' + feeder.state,
    'Cap for electricity used in ' + consumedMonth + ': ' + capsText(feeder),
    'Energy charged on the bill: ' + energy(result.billed) + (result.rate === null ? '' : ' at ' + naira(result.rate) + ' per kWh'), '',
    outcome.headline + '.', ...outcome.lines, '',
    'Source: ' + source.label, source.url,
    'Caps read from NERC’s files on ' + longDate(capsReviewed) + '.'].join('\n');
}
