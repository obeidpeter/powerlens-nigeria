// Approved prices for every distributor. The tables come from NERC's tariff orders by way of
// research/tariff-orders.json and atlas/tariffs.py. Nothing here adds a price of its own.
import data from './data/tariffs.mjs';
import stateData from './data/state-tariffs.mjs';
import directory from './data/complaint-routes.mjs';

export const tariffsReviewed = data.reviewed;
export const stateTariffsReviewed = stateData.reviewed;
export const tariffBands = Object.freeze(['A','B','C','D','E']);

// One entry per distributor with a table, in the order of the directory. `label` is the name readers pick it by.
export function tariffDistributors() {
  return Object.entries(data.distributors).map(([key,row]) => ({
    key, name:row.name, code:row.code, company:row.company, states:[...row.states], label:directory.suppliers[key].label + ' (' + row.code + ')'
  }));
}

// True where the distributor's newest order names the state among the areas it prices.
export function orderNames(state, supplier) {
  return Boolean(Object.hasOwn(data.distributors, supplier) && data.distributors[supplier].states.includes(state));
}

function describe(supplier, row, run) {
  const order = row.orders[run.order];
  return {
    from:run.from, until:run.until, label:order.label + (run.historical ? ', historical Table 3' : ', Table 3'), source:order.source,
    rates:run.rates, gaps:run.gaps, supplier, code:row.code, company:row.company, month:order.month,
    verified:data.reviewed, reviewer:'PowerLens AI source review'
  };
}

// The table that settles a purchase date. A band the tables leave open has a null rate and a reason in `gaps`.
export function tariffPeriod(supplier, date) {
  if (!Object.hasOwn(data.distributors, supplier) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const row = data.distributors[supplier];
  const run = row.periods.find(item => date >= item.from && date <= item.until);
  return run ? describe(supplier, row, run) : null;
}

// The newest order's own prices, for calculators that start from a band price.
export function currentTariff(supplier) {
  if (!Object.hasOwn(data.distributors, supplier)) return null;
  const row = data.distributors[supplier];
  return {...describe(supplier, row, row.periods.at(-1)), name:row.name, states:[...row.states]};
}

// Where the newest order's prices apply among the states the company serves, as state names:
// the states the order names, those it leaves out, and named states that now have their own regulator.
export function orderCoverage(supplier) {
  if (!Object.hasOwn(data.distributors, supplier)) return null;
  const named = data.distributors[supplier].states;
  const served = Object.keys(directory.states).filter(key => directory.states[key].suppliers.includes(supplier));
  const names = keys => keys.map(key => directory.states[key].name);
  return {
    named:names(served.filter(key => named.includes(key))),
    leftOut:names(served.filter(key => !named.includes(key))),
    ownRegulator:names(served.filter(key => named.includes(key) && directory.states[key].scope === 'state'))
  };
}

// What the newest order says about service levels: pages to cite and what NERC ordered. Null without an order.
export function serviceTerms(supplier) {
  if (!Object.hasOwn(data.distributors, supplier) || !data.distributors[supplier].service) return null;
  const row = data.distributors[supplier];
  return {...row.service, code:row.code, company:row.company, name:row.name};
}

export function gapReason(reference, band) {
  const code = reference.code || 'this supplier';
  if (reference.gaps?.[band] === 'absent') return 'NERC’s table for ' + code + ' prints no Band ' + band + ' price';
  return 'The NERC tables read for ' + code + ' do not settle the Band ' + band + ' price for this month';
}

const longDate = value => new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));

// When the state regulator took over, as far as NERC's records date it.
export function regulatedSince(place) {
  const value = place?.transferred || '';
  if (value.startsWith('by ')) return 'since ' + longDate(value.slice(3)) + ' or earlier';
  return value ? 'since ' + longDate(value) : '';
}

// An order can name a state that NERC's own records place under a state regulator.
// Returns the opening sentences that say so, without the advice that follows them.
export function regulatorOverlap(state, supplier) {
  if (!orderNames(state, supplier)) return '';
  const place = directory.states[state];
  if (place.scope === 'state') {
    const since = regulatedSince(place);
    return 'NERC’s tariff order names ' + place.name + '. NERC’s records also show ' + place.regulator + ' has regulated electricity there'
      + (since ? ' ' + since : '') + '.';
  }
  if (place.scope === 'transition') {
    return 'NERC’s tariff order names ' + place.name + '. NERC has ordered the transfer of oversight there to ' + place.regulator + '.';
  }
  return '';
}

// The caution shown beside a price taken from such an order.
export function regulatorCaution(state, supplier) {
  const overlap = regulatorOverlap(state, supplier);
  if (!overlap) return '';
  const code = data.distributors[supplier].code;
  return overlap + (directory.states[state].scope === 'state' ? ' A state regulator can approve a different price.' : '')
    + ' Ask ' + code + ' which tariff order it applied.';
}

// Verified state-regulator tariff order for a state (e.g. Enugu EERC), or null where none is verified here.
export function stateTariffOrder(state) {
  return Object.hasOwn(stateData.orders, state) ? stateData.orders[state] : null;
}

export function stateTariffCoverage(state) {
  return Object.hasOwn(stateData.coverage, state) ? stateData.coverage[state] : null;
}

export function allStateTariffOrders() {
  return Object.entries(stateData.orders).map(([state, order]) => ({state, ...order}));
}

// Compare a state regulator's verified rate against the parent distributor's newest NERC order rate for a band.
export function federalVsStateComparison(state, band = 'A') {
  const order = stateTariffOrder(state);
  if (!order || !Object.hasOwn(order.rates, band)) return null;
  const parent = order.parentDistributor;
  const nerc = currentTariff(parent);
  const federalRate = nerc?.rates?.[band] ?? order.federalBenchmarkBandA ?? null;
  const stateRate = order.rates[band];
  return {
    state,
    band,
    regulator: order.regulator,
    utility: order.utility,
    orderNumber: order.orderNumber,
    effective: order.effective,
    stateRate,
    federalRate,
    difference: federalRate !== null ? Number((stateRate - federalRate).toFixed(2)) : null,
    url: order.url,
    nercNoticeUrl: order.nercNoticeUrl,
    notes: order.notes,
    complianceContact: order.complianceContact,
  };
}
