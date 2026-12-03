const currency = new Intl.NumberFormat('en-NG', {style:'currency', currency:'NGN', minimumFractionDigits:0, maximumFractionDigits:2});
const count = new Intl.NumberFormat('en-NG');
export const money = value => currency.format(value);
export const supplies = {petrol:'Owned petrol generator (fuel only)', grid:'Improved grid', diesel:'Diesel generator', solar:'Solar and storage'};
export const trades = {
  barber:{business:'Barber', single:'haircut', plural:'haircuts', output:'Paid haircuts completed'},
  ice:{business:'Ice seller', single:'bag', plural:'bags', output:'Bags of ice produced'},
  custom:{business:'Other product', single:'unit', plural:'units', output:'Units produced'}
};
export const examples = {
  barber:{cost:3000, output:12, lost:0, sold:null, missed:2, price:2000},
  ice:{cost:6000, output:100, lost:20, sold:65, missed:5, price:250},
  custom:{cost:1800, output:50, lost:5, sold:35, missed:null, price:null}
};
const basisNames = {recorded:'Recorded spending', estimated:'Estimated spending', example:'Illustrative spending', planner:'Modelled shift cost'};

function nonnegative(raw, label, whole = false) {
  const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
  if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER ||
      (whole && !Number.isSafeInteger(value))) {
    throw new RangeError('Enter a non-negative ' + (whole ? 'whole number' : 'amount') + ' for ' + label + '.');
  }
  return value;
}
const empty = value => value == null || value === '' || (typeof value === 'string' && !value.trim());

export function calculate({trade, basis, cost, output, lost, sold, missed, price}) {
  if (!Object.hasOwn(trades,trade) || !Object.hasOwn(basisNames,basis)) throw new RangeError('Select a business and a spending basis.');
  cost = nonnegative(cost, 'power cost');
  output = nonnegative(output, 'completed output', true);
  lost = trade === 'barber' ? 0 : nonnegative(lost, 'units lost before sale', true);
  if (lost > output) throw new RangeError('Units lost cannot exceed units produced.');
  const sellable = output - lost;
  sold = trade === 'barber' ? output : empty(sold) ? null : nonnegative(sold, 'units sold', true);
  if (sold !== null && sold > sellable) throw new RangeError('Units sold cannot exceed the sellable units in this batch.');
  missed = empty(missed) ? null : nonnegative(missed, 'additional sales missed', true);
  price = empty(price) ? null : nonnegative(price, 'selling price');
  if (price !== null && missed === null) throw new RangeError('Enter the number of missed sales or clear the selling price.');
  const missedRevenue = price !== null && missed !== null ? price * missed : null;
  if (missedRevenue !== null && missedRevenue > Number.MAX_SAFE_INTEGER) throw new RangeError('The missed-sales total is too large. Check the quantity and price.');
  return {trade, basis, cost, output, lost, sellable, sold, unsold:sold === null ? null : sellable - sold,
    perSellable:sellable ? cost / sellable : null, perSold:sold ? cost / sold : null,
    missed, price, missedRevenue};
}

export function plannerLink(supply, result, target) {
  const trade = target.equipment.includes('ice') && !target.equipment.includes('barber') ? 'ice' :
    target.equipment.includes('barber') && !target.equipment.includes('ice') ? 'barber' : 'custom';
  const params = new URLSearchParams({supply, cost:result.dailyCost.toFixed(2), from:String(target.from), until:String(target.until),
    full:result.full === null && supply === 'petrol' ? 'unknown' : String(result.full), trade});
  if(result.active != null && result.active !== ((target.until-target.from+24)%24 || 24)) params.set('active',String(result.active));
  return '/cost-per-sale.html#' + params.toString();
}

export function readPlanner(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const values = ['cost','from','until','full'].map(key => p.get(key));
  if (!Object.hasOwn(supplies,p.get('supply')) || !Object.hasOwn(trades,p.get('trade')) || values.some(empty)) return null;
  const [cost,from,until,full] = values.map(Number);
  const unknownOutput = values[3] === 'unknown' && p.get('supply') === 'petrol';
  const hours = (until-from+24)%24 || 24;
  const active=p.has('active') ? Number(p.get('active')) : hours;
  if(!Number.isInteger(active) || active<1 || active>hours) return null;
  if (!Number.isFinite(cost) || cost < 0 || cost > Number.MAX_SAFE_INTEGER ||
      ![from,until].every(n => Number.isInteger(n) && n >= 0 && n <= 23) || (!unknownOutput && (!Number.isInteger(full) || full < 0 || full > active))) return null;
  const clock = h => String(h).padStart(2,'0') + ':00';
  return {trade:p.get('trade'), cost, note:supplies[p.get('supply')] + ' from ' + clock(from) + ' to ' + clock(until) +
    (until <= from ? ' next day' : '') + ' · ' + (unknownOutput ? 'equipment coverage unverified.' : full + ' of ' + active + (active===hours ? ' hours fully supplied.' : ' active hours fully supplied during the '+hours+'-hour shift.'))};
}

export function resultLines(r, plannerNote = '') {
  const {single, plural} = trades[r.trade];
  const lines = [{label:basisNames[r.basis], value:money(r.cost)}];
  if (r.basis === 'planner' && plannerNote) lines.push({label:'Planner scenario',value:plannerNote});
  if (r.trade === 'barber') lines.push({label:'Paid haircuts completed',value:count.format(r.output)});
  else {
    lines.push({label:'Output produced',value:count.format(r.output) + ' ' + plural},
      {label:'Lost before sale',value:count.format(r.lost) + ' ' + plural},
      {label:'Sellable output',value:count.format(r.sellable) + ' ' + plural});
  }
  lines.push({label:'Power cost per ' + (r.trade === 'barber' ? 'completed ' : 'sellable ') + single,
    value:r.perSellable === null ? 'Unavailable · no sellable output' : money(r.perSellable)});
  if (r.trade !== 'barber') {
    lines.push({label:'Units sold from this batch',value:r.sold === null ? 'Unrecorded' : count.format(r.sold)},
      {label:'Sellable units still unsold',value:r.unsold === null ? 'Unrecorded' : count.format(r.unsold)});
    if (r.sold !== null) lines.push({label:'Power spending per ' + single + ' sold so far',value:r.perSold === null ? 'Unavailable · no units sold' : money(r.perSold)});
  }
  lines.push({label:'Additional sales missed',value:r.missed === null ? 'Unrecorded' : count.format(r.missed) + ' ' + plural});
  if (r.price !== null) lines.push({label:'Price per missed sale',value:money(r.price)},
    {label:'Estimated missed turnover',value:money(r.missedRevenue)});
  return lines;
}
