const currency = new Intl.NumberFormat('en-NG', {style:'currency', currency:'NGN'});
const quantity = new Intl.NumberFormat('en-NG', {maximumFractionDigits:3});
const calendar = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
export const money = kobo => currency.format(kobo / 100);
export const kwh = wattHours => quantity.format(wattHours / 1000) + ' kWh';
const blank = value => value == null || String(value).trim() === '';

function decimal(value, places, label, maximum = 1e12) {
  if (blank(value)) return null;
  const text = String(value).trim();
  const valid = new RegExp('^(?:\\d+(?:\\.\\d{0,' + places + '})?|\\.\\d{1,' + places + '})$');
  if (!valid.test(text)) throw Error(label + ' needs a non-negative number with up to ' + places + ' decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const units = Number(whole || '0') * 10 ** places + Number(fraction.padEnd(places, '0'));
  if (!Number.isSafeInteger(units) || units > maximum) throw Error('Check the amount entered for ' + label + '.');
  return units;
}

function dateOf(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('Enter the ' + label + ' date for this period.');
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw Error('Check the ' + label + ' date.');
  return date;
}

// Assign whole kobo by largest remainder. Ties follow the displayed household order.
function apportion(amount, weights) {
  const total = BigInt(weights.reduce((sum, weight) => sum + weight, 0));
  const portions = weights.map((weight, index) => {
    const value = BigInt(amount) * BigInt(weight);
    return {index, kobo:Number(value / total), remainder:value % total};
  });
  const leftover = amount - portions.reduce((sum, part) => sum + part.kobo, 0);
  const ranked = portions.slice().sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  for (let i = 0; i < leftover; i++) ranked[i].kobo++;
  return portions.map(part => part.kobo);
}

function labelOf(raw, index) {
  const clean = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 40) : '';
  return clean || ('Household ' + (index + 1));
}

function usageOf(raw, index) {
  const name = labelOf(raw, index);
  const from = decimal(raw.opening, 3, name + ' opening reading');
  const to = decimal(raw.closing, 3, name + ' closing reading');
  if (from === null && to === null) return null;
  if (from === null || to === null) throw Error(name + ' needs both readings. Leave both blank if its use is unknown.');
  if (to < from) throw Error(name + ' closes below its opening reading. Check the dates and meter, or leave both readings blank.');
  return to - from;
}

export function splitBill(raw) {
  const from = dateOf(raw.from, 'start'), until = dateOf(raw.until, 'end');
  if (until < from) throw Error('The end date must be on or after the start date.');
  if (!['readings','agreement'].includes(raw.mode) || !['none','equal','percent'].includes(raw.rule)) throw Error('Choose a calculation method and sharing rule.');
  if (!Array.isArray(raw.households) || raw.households.length < 2 || raw.households.length > 12) throw Error('Choose between 2 and 12 households.');
  const paid = decimal(raw.paid, 2, 'Total paid');
  if (paid === null) throw Error('Enter the total paid for this period.');
  const energy = raw.allEnergy === true ? paid : decimal(raw.energy, 2, 'Electricity amount');
  if (energy !== null && energy > paid) throw Error('The electricity amount being divided cannot exceed the total paid.');
  const weights = raw.households.map((row, index) => {
    if (raw.rule !== 'percent') return 1;
    const value = decimal(row.percent, 2, labelOf(row, index) + ' agreed percentage', 10000);
    if (value === null) throw Error('Enter each household’s agreed percentage, including any zero share.');
    return value;
  });
  if (raw.rule === 'percent' && weights.reduce((sum, val) => sum + val, 0) !== 10000) throw Error('The agreed percentages must total 100%.');
  const readings = raw.mode === 'readings';
  const households = raw.households.map((row, index) => ({
    label:labelOf(row, index), use:readings ? usageOf(row,index) : null,
    share:raw.rule === 'equal' ? '1 of ' + weights.length + ' equal shares' :
      raw.rule === 'percent' ? quantity.format(weights[index] / 100) + '%' : 'No split agreed',
    privateCost:null, sharedCost:null, agreedCost:null, assigned:0
  }));
  const pending = [];
  let main = null, shared = null, unmatched = null, rate = null;
  if (energy === null) pending.push({label:'Awaiting the electricity amount for this period', amount:paid});
  else if (paid > energy) pending.push({label:'Payment outside the electricity amount entered', amount:paid - energy});

  if (readings) {
    main = decimal(raw.mainKwh, 3, 'Main-meter consumption');
    if (main === null) throw Error('Enter the kWh used on the main meter over these dates, or choose a household agreement.');
    shared = decimal(raw.sharedKwh, 3, 'Shared lighting or pump consumption');
    const measured = households.map(row => row.use ?? 0);
    unmatched = main - measured.reduce((sum, val) => sum + val, 0) - (shared ?? 0);
    if (unmatched < 0) throw Error('The household readings and shared use exceed the main-meter total. Check that each load appears once and all readings cover the same dates.');
    if (energy !== null && main === 0) {
      if (energy > 0) pending.push({label:'Electricity amount with zero recorded main-meter use', amount:energy});
      households.forEach(row => { if (row.use === 0) row.privateCost = 0; });
    } else if (energy !== null) {
      rate = (energy / 100) / (main / 1000);
      const costs = apportion(energy, [...measured, shared ?? 0, unmatched]);
      const commonCost = costs[households.length];
      const commonShares = raw.rule === 'none' ? null : apportion(commonCost, weights);
      households.forEach((row, i) => {
        row.privateCost = row.use === null ? null : costs[i];
        row.sharedCost = shared !== null && commonShares ? commonShares[i] : null;
        row.assigned = (row.privateCost ?? 0) + (row.sharedCost ?? 0);
      });
      if (raw.rule === 'none' && shared > 0) pending.push({label:'Measured shared use awaiting an agreed split', amount:commonCost});
      if (unmatched > 0) pending.push({label:'Main-meter use without matching readings', amount:costs.at(-1)});
    }
  } else if (energy !== null) {
    if (raw.rule === 'none') pending.push({label:'Electricity amount awaiting a household agreement', amount:energy});
    else {
      const shares = apportion(energy, weights);
      households.forEach((row, i) => { row.agreedCost = shares[i]; row.assigned = shares[i]; });
    }
  }
  const assigned = households.reduce((sum, row) => sum + row.assigned, 0);
  return {period:calendar.format(from) + ' to ' + calendar.format(until), mode:raw.mode, rule:raw.rule,
    paid, energy, main, shared, unmatched, rate, households, pending, assigned, unassigned:paid - assigned};
}

export function householdDetail(result, row) {
  if (result.mode === 'agreement') {
    return row.agreedCost === null ? row.share + ' · no amount assigned yet' : 'Agreed share · ' + row.share + ' of ' + money(result.energy);
  }
  const use = row.use === null ? 'Private use unrecorded' : 'Private use ' + kwh(row.use);
  const privatePart = use + (row.privateCost === null ? '' : ' · ' + money(row.privateCost));
  if (result.shared === null) return privatePart + '. Shared use unrecorded.';
  if (result.shared === 0) return privatePart + '. Recorded shared use is zero.';
  return privatePart + '. Shared use · ' + row.share + (row.sharedCost === null ? '' : ' · ' + money(row.sharedCost)) + '.';
}

export function summaryText(result, edition = '') {
  const lines = ['PowerLens Nigeria · Shared-meter split', result.period];
  if (edition) lines.push(edition);
  lines.push('Total paid ' + money(result.paid) + ' · assigned ' + money(result.assigned) + ' · unassigned ' + money(result.unassigned),
    'Electricity amount for this period · ' + (result.energy === null ? 'unconfirmed' : money(result.energy)));
  if (result.mode === 'readings') {
    lines.push('Main meter ' + kwh(result.main) + ' · shared use ' + (result.shared === null ? 'unrecorded' : kwh(result.shared)) + ' · unmatched ' + kwh(result.unmatched));
    if (result.rate !== null) lines.push('Average cost from this payment · ₦' + quantity.format(result.rate) + '/kWh');
  } else lines.push('Method · household agreement');
  for (const row of result.households) lines.push(row.label + ' · ' + money(row.assigned) + ' assigned. ' + householdDetail(result, row));
  for (const item of result.pending) lines.push(item.label + ' · ' + money(item.amount));
  return lines.join('\n');
}

export const example = {
  from:'2026-11-01', until:'2026-11-30', paid:'32000', energy:'30000', allEnergy:false,
  mode:'readings', mainKwh:'150', sharedKwh:'30', rule:'equal',
  households:[{opening:'120', closing:'180'}, {opening:'270', closing:'320'}]
};

export const sharedMeterKey = 'powerlens-shared-meter-v1';

export function saveSharedMeter(storage, raw) {
  if (!storage || !raw) return null;
  const count = Math.max(2, Math.min(12, Number(raw.count ?? raw.households?.length) || 2));
  const clean = {
    version: 1,
    mode: raw.mode === 'agreement' ? 'agreement' : 'readings',
    rule: ['none', 'equal', 'percent'].includes(raw.rule) ? raw.rule : 'none',
    count,
    from: String(raw.from || '').slice(0, 10),
    until: String(raw.until || '').slice(0, 10),
    paid: String(raw.paid ?? '').slice(0, 20),
    energy: String(raw.energy ?? '').slice(0, 20),
    allEnergy: Boolean(raw.allEnergy),
    mainKwh: String(raw.mainKwh ?? '').slice(0, 20),
    sharedKwh: String(raw.sharedKwh ?? '').slice(0, 20),
    households: Array.from({length: count}, (_, i) => {
      const h = raw.households?.[i] || {};
      return {
        name: String(h.name || '').trim().slice(0, 40),
        opening: String(h.opening ?? '').slice(0, 20),
        closing: String(h.closing ?? '').slice(0, 20),
        percent: String(h.percent ?? '').slice(0, 12),
      };
    }),
  };
  storage.setItem(sharedMeterKey, JSON.stringify(clean));
  return clean;
}

export function loadSharedMeter(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(sharedMeterKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.households)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function rolloverToNextMonth(raw) {
  const count = Math.max(2, Math.min(12, Number(raw?.count ?? raw?.households?.length) || 2));
  const nextFrom = typeof raw?.until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.until) ? raw.until : '';
  return {
    version: 1,
    mode: raw?.mode === 'agreement' ? 'agreement' : 'readings',
    rule: ['none', 'equal', 'percent'].includes(raw?.rule) ? raw.rule : 'none',
    count,
    from: nextFrom,
    until: '',
    paid: '',
    energy: '',
    allEnergy: Boolean(raw?.allEnergy),
    mainKwh: '',
    sharedKwh: '',
    households: Array.from({length: count}, (_, i) => {
      const h = raw?.households?.[i] || {};
      const closing = String(h.closing ?? '').trim();
      const opening = String(h.opening ?? '').trim();
      return {
        name: String(h.name || '').trim().slice(0, 40),
        opening: closing || opening,
        closing: '',
        percent: String(h.percent ?? '').slice(0, 12),
      };
    }),
  };
}
