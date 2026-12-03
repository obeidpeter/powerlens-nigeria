import {bandHours} from './service-bands.mjs';
import {currentTariff, orderCoverage, tariffDistributors} from './tariff-model.mjs';

// A fuel-only calculation for an already-owned generator. Rated running output is optional.
export function fuelShift(input, hours) {
  if (!Array.isArray(hours) || !hours.length) throw new RangeError('Choose working hours first.');
  const positive = (raw, label, max) => {
    if (raw == null || String(raw).trim() === '') throw new RangeError('Enter ' + label + '.');
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0 || value > max) throw new RangeError('Check ' + label + '.');
    return value;
  };
  let hourly, working;
  if (input.mode === 'spend') {
    const spend = positive(input.spend, 'fuel spending for one day', 1e8);
    const run = positive(input.run, 'actual generator hours on that day', 24);
    hourly = spend/run;
    working = '₦' + spend.toLocaleString('en-NG') + ' ÷ ' + run + ' h';
  } else if (input.mode === 'volume') {
    const price = positive(input.price, 'the pump price per litre', 1e5);
    const litres = positive(input.litres, 'litres used in one running hour', 1e3);
    hourly = price*litres;
    working = litres + ' L/h × ₦' + price.toLocaleString('en-NG') + '/L';
  } else throw new RangeError('Choose a fuel entry method.');
  const capacity = input.kw == null || String(input.kw).trim() === '' ? null : positive(input.kw, 'continuous generator output in kW', 1e3);
  const active = hours.filter(row => row.demand > 0);
  const full = capacity == null ? null : active.filter(row => row.demand <= capacity + 1e-8).length;
  return {hourly, dailyCost:hourly*active.length, full, active:active.length, capacity, working};
}
// Fuel cost and available output are independent: either can be known without the other.
export function petrolPlan(input, hours) {
  const entered=String(input.kw ?? '').trim();
  const kw=Number(entered);
  const capacity=entered && Number.isFinite(kw) && kw>0 && kw<=1000 ? kw : null;
  const rows=hours.map(({hour,demand})=>{
    const supplied=demand===0 ? 0 : capacity===null ? null : Math.min(demand,capacity);
    const condition=demand===0 ? 'idle' : supplied===null ? 'unknown' : supplied+1e-8>=demand ? 'full' : 'partial';
    return {hour,demand,supplied,condition};
  });
  const active=rows.filter(row=>row.condition!=='idle').length;
  let cost=null, working='', hourly=null, issue='';
  try {
    const estimate=fuelShift({...input,kw:''},hours);
    cost=estimate.dailyCost; working=estimate.working; hourly=estimate.hourly;
  } catch(error) {issue=error.message;}
  return {rows,capacity,hourly,dailyCost:cost,working,issue,active,
    full:capacity===null ? null : rows.filter(row=>row.condition==='full').length,
    partial:capacity===null ? null : rows.filter(row=>row.condition==='partial').length,
    off:capacity===null ? null : 0,
    missing:capacity===null ? null : rows.reduce((sum,row)=>sum+row.demand-row.supplied,0)};
}
// Band prices come from each distribution company's newest NERC tariff order. Abuja is the opening example.
export const referenceSupplier = 'abuja';
const orders = Object.fromEntries(tariffDistributors().map(row => [row.key, {...currentTariff(row.key), choice:row.label}]));
const opening = orders[referenceSupplier];
export const tariffSource = opening.source;
export const referenceMonth = opening.month;
const monthLabel = month => new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month + '-01T00:00:00Z'));
export const periodLabel = monthLabel(referenceMonth);
// The bands a company's table prices, each paired with the hours the band commits.
export function bandsFor(supplier) {
  const order = Object.hasOwn(orders, supplier) ? orders[supplier] : null;
  if (!order) return {};
  return Object.fromEntries(Object.entries(bandHours).filter(([band]) => order.rates[band] !== null)
    .map(([band,duration]) => [band,{tariff:order.rates[band],duration}]));
}
export const supplyBands = Object.freeze(bandsFor(referenceSupplier));
export const supplierChoices = () => Object.entries(orders).map(([key,order]) => ({key, label:order.choice}));
export function dateWarning(month, now = Date.now()) {
  const [yy,mm] = month.split('-').map(Number);
  return now - Date.UTC(yy,mm-1,1) > 90*864e5;
}
const listed = (names, last) => names.length < 2 ? names.join('') : names.slice(0,-1).join(', ') + ' ' + last + ' ' + names.at(-1);
const place = name => name.startsWith('Federal ') ? 'the ' + name : name;
// The company whose table a planner is reading, and the order behind it.
export function referenceOrder(supplier = referenceSupplier) {
  const order = Object.hasOwn(orders, supplier) ? orders[supplier] : opening;
  return {supplier:order.supplier, code:order.code, label:order.label, source:order.source, month:order.month, page:'/distributors/' + order.supplier + '.html#tariffs'};
}
// One short phrase naming the table, for the line that says which price a result used.
export function referencePhrase(supplier = referenceSupplier) {
  const order = referenceOrder(supplier), cover = orderCoverage(order.supplier);
  return monthLabel(order.month) + ' ' + order.code + ' reference for ' + listed(cover.named.map(place), 'and') + '.';
}
// Whose prices a table holds, where they apply and what it leaves out.
export function coverageNote(supplier = referenceSupplier) {
  const order = referenceOrder(supplier), cover = orderCoverage(order.supplier);
  const lines = [order.code + ' prices for non-maximum-demand customers in ' + listed(cover.named.map(place), 'and') + '.'];
  if (cover.leftOut.length) lines.push('The order does not name ' + listed(cover.leftOut, 'or') + '; enter the rate on your bill there.');
  if (cover.ownRegulator.length === 1) lines.push(cover.ownRegulator[0] + ' has its own electricity regulator, which can approve a different price.');
  if (cover.ownRegulator.length > 1) lines.push(listed(cover.ownRegulator, 'and') + ' have their own electricity regulators, which can approve different prices.');
  const missing = Object.keys(bandHours).filter(band => !bandsFor(order.supplier)[band]);
  if (missing.length) lines.push('NERC’s table for ' + order.code + ' prints no Band ' + listed(missing, 'or') + ' price.');
  return lines.join(' ');
}
export function referenceNote(supplier = referenceSupplier, now = Date.now()) {
  return coverageNote(supplier) + ' '
    + (dateWarning(referenceOrder(supplier).month, now) ? 'This reference is over 90 days old. Enter the rate on your latest bill.' : 'Check against your latest bill.')
    + ' Hours are a band commitment. Set the start and actual hours observed for your location.';
}

// Every planner on a page shares one chosen company, so two forms cannot disagree.
let chosen = referenceSupplier;
const linked = new Set();
export const chosenSupplier = () => chosen;
// The band of the chosen company that a tariff and a supply window match, or 'custom'.
export function matchingBand(tariff, duration) {
  const bands = bandsFor(chosen);
  return Object.keys(bands).find(key => bands[key].tariff === tariff && bands[key].duration === duration) || 'custom';
}
// A scenario opened from a link names no company. Adopt the first whose table holds its price and hours.
export function adoptSupplier(tariff, duration) {
  const fits = key => Object.values(bandsFor(key)).some(band => band.tariff === tariff && band.duration === duration);
  const match = [chosen, ...Object.keys(orders)].find(fits);
  if (match && match !== chosen) {
    chosen = match;
    for (const show of linked) show();
  }
  return chosen;
}
function showNote(node, supplier) {
  const order = referenceOrder(supplier);
  const link = (label, href) => Object.assign(document.createElement('a'), {textContent:label, href});
  node.replaceChildren(referenceNote(supplier) + ' ', link(order.label, order.source), ' · ', link('All ' + order.code + ' prices and where they apply', order.page));
}
// Wires a company select and a band select to a tariff input and an hours input.
// `onSupplier` is told the company whenever it changes, and once at the start.
export function setBandControls({supplier, band, rate, hours, note, refresh = () => {}, onSupplier = () => {}}) {
  supplier.replaceChildren(...supplierChoices().map(({key,label}) => Object.assign(document.createElement('option'), {value:key, textContent:label})));
  const show = () => {
    const bands = bandsFor(chosen);
    supplier.value = chosen;
    for (const option of band.options ?? []) if (option.value !== 'custom') option.disabled = !bands[option.value];
    showNote(note, chosen);
    onSupplier(chosen);
  };
  // After the company changes, a band stays selected only where its price and hours are the ones shown.
  const settle = () => {
    const match = bandsFor(chosen)[band.value];
    if (band.value !== 'custom' && !(match && Number(rate.value) === match.tariff && Number(hours.value) === match.duration)) band.value = 'custom';
  };
  const apply = () => {
    const match = bandsFor(chosen)[band.value];
    if (!match) return;
    rate.value = String(match.tariff);
    hours.value = String(match.duration);
    refresh();
  };
  const entry = () => {show(); settle();};
  supplier.addEventListener('change', () => {
    chosen = supplier.value;
    apply();
    for (const sync of linked) sync();
  });
  band.addEventListener('change', apply);
  for (const input of [rate,hours]) input.addEventListener('input', () => {band.value='custom';});
  linked.add(entry);
  show();
}
