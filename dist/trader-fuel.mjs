import {tariffReference, verifiedCoverageEnd} from './receipt-check-model.mjs';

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
const referenceOrder = tariffReference(verifiedCoverageEnd);
export const tariffSource = referenceOrder.source;
export const referenceMonth = verifiedCoverageEnd.slice(0,7);
export const periodLabel = new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})
  .format(new Date(referenceMonth + '-01T00:00:00Z'));
const commitmentHours = {A:20,B:16,C:12,D:8,E:4};
export const supplyBands = Object.freeze(Object.fromEntries(
  Object.entries(commitmentHours).map(([band,duration])=>[band,{tariff:referenceOrder.rates[band],duration}])
));
export function dateWarning(month, now = Date.now()) {
  const [yy,mm] = month.split('-').map(Number);
  return now - Date.UTC(yy,mm-1,1) > 90*864e5;
}
export function referenceNote() {
  return 'AEDC non-maximum-demand bands, FCT and Nasarawa · ' + periodLabel + ' · NERC signed order, Table 3. ' +
    (dateWarning(referenceMonth) ? 'This reference is over 90 days old. Enter the rate on your latest bill.' : 'Check against your latest bill.') +
    ' Hours are a band commitment. Set the start and actual hours observed for your location.';
}
export function setBandControls(select, rate, hours, refresh) {
  select.addEventListener('change', () => {
    const match = supplyBands[select.value];
    if (!match) return;
    rate.value = String(match.tariff);
    hours.value = String(match.duration);
    refresh();
  });
  for (const input of [rate,hours]) input.addEventListener('input', () => {select.value='custom';});
}
